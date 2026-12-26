//! Downloads one public file, trying again when the server or the connection fails.

use anyhow::{anyhow, Context, Result};
use std::io::{Read, Write};
use std::path::Path;
use std::time::Duration;

/// The wait before each further attempt, so there is one more attempt than there are waits.
/// A longer `Retry-After` is honoured up to `cap`.
pub struct Retry<'a> {
    pub waits: &'a [Duration],
    pub cap: Duration,
}

const fn secs(n: u64) -> Duration {
    Duration::from_secs(n)
}

/// Six attempts. `pipeline/scripts/fetch_retry.py` keeps the same rule.
pub const RETRY: Retry = Retry { waits: &[secs(5), secs(10), secs(20), secs(40), secs(60)], cap: secs(60) };

struct Failure {
    error: anyhow::Error,
    again: bool,
    retry_after: Option<Duration>,
}

impl Failure {
    fn new(error: impl Into<anyhow::Error>, again: bool) -> Self {
        Failure { error: error.into(), again, retry_after: None }
    }
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout(secs(600))
        .user_agent("railprep/0.1 (open-data rail map)")
        .build()
}

fn attempt(url: &str, query: &[(&str, &str)], part: &Path) -> Result<(), Failure> {
    let mut req = agent().get(url);
    for (k, v) in query {
        req = req.query(k, v);
    }
    let resp = req.call().map_err(|e| match e {
        ureq::Error::Status(code, resp) => Failure {
            error: anyhow!("HTTP {code} {}", resp.status_text()),
            again: code == 429 || code >= 500,
            retry_after: resp.header("retry-after").and_then(|v| v.trim().parse().ok()).map(secs),
        },
        ureq::Error::Transport(t) => {
            use ureq::ErrorKind::{ConnectionFailed, Dns, Io};
            let again = matches!(t.kind(), Dns | ConnectionFailed | Io);
            Failure::new(t, again)
        }
    })?;
    let expected: Option<u64> = resp.header("content-length").and_then(|v| v.parse().ok());
    let mut body = resp.into_reader();
    let mut file = std::fs::File::create(part).map_err(|e| Failure::new(e, false))?;
    let (mut buf, mut got) = ([0; 1 << 16], 0);
    loop {
        // Only the network side is worth another attempt. A full disk is not.
        let n = match body.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => n,
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(Failure::new(anyhow!(e).context(format!("the body broke off after {got} bytes")), true)),
        };
        file.write_all(&buf[..n]).map_err(|e| Failure::new(e, false))?;
        got += n as u64;
    }
    match expected {
        Some(n) if n != got => Err(Failure::new(anyhow!("the body has {got} of {n} bytes"), true)),
        _ => Ok(()),
    }
}

/// Writes `dest` only after a complete read. Fails with the URL and the last error otherwise.
pub fn download(url: &str, query: &[(&str, &str)], dest: &Path, retry: &Retry) -> Result<()> {
    let part = dest.with_extension("part");
    let mut waits = retry.waits.iter();
    let mut tries = 1;
    loop {
        let Err(failure) = attempt(url, query, &part) else { break };
        let _ = std::fs::remove_file(&part);
        let wait = if failure.again { waits.next() } else { None };
        let Some(wait) = wait else {
            return Err(failure.error.context(format!("GET {url} failed (attempts: {tries})")));
        };
        let wait = (*wait).max(failure.retry_after.unwrap_or_default().min(retry.cap));
        eprintln!("  retrying {url} in {} s: {:#}", wait.as_secs(), failure.error);
        std::thread::sleep(wait);
        tries += 1;
    }
    std::fs::rename(&part, dest).with_context(|| format!("saving {}", dest.display()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpListener;
    use std::path::PathBuf;
    use std::sync::{Arc, Mutex};
    use std::time::Instant;

    const NOW: Retry = Retry { waits: &[Duration::ZERO; 5], cap: Duration::ZERO };
    const UNAVAILABLE: &str = "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 0\r\n\r\n";
    const OK: &str = "HTTP/1.1 200 OK\r\nContent-Length: 8\r\n\r\ncomplete";
    const CUT: &str = "HTTP/1.1 200 OK\r\nContent-Length: 8\r\n\r\ncomp";

    /// Answers each connection with the next reply and then the last one for good.
    /// Returns its address and the time of every request.
    fn serve(replies: &'static [&'static str]) -> (String, Arc<Mutex<Vec<Instant>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/file", listener.local_addr().unwrap());
        let seen = Arc::new(Mutex::new(Vec::new()));
        let log = seen.clone();
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let mut stream = stream.unwrap();
                let mut request = Vec::new();
                let mut byte = [0];
                while !request.ends_with(b"\r\n\r\n") && stream.read(&mut byte).unwrap_or(0) == 1 {
                    request.push(byte[0]);
                }
                let n = log.lock().unwrap().len();
                log.lock().unwrap().push(Instant::now());
                let _ = stream.write_all(replies[n.min(replies.len() - 1)].as_bytes());
            }
        });
        (url, seen)
    }

    /// An empty folder of the test's own, so a leftover file of any name shows.
    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("railprep-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn files(dir: &Path) -> usize {
        std::fs::read_dir(dir).unwrap().count()
    }

    #[test]
    fn a_503_then_a_200_succeeds() {
        let (url, seen) = serve(&[UNAVAILABLE, OK]);
        let dir = folder("recovers");
        download(&url, &[], &dir.join("a.json"), &NOW).unwrap();
        assert_eq!(std::fs::read_to_string(dir.join("a.json")).unwrap(), "complete");
        assert_eq!((seen.lock().unwrap().len(), files(&dir)), (2, 1));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_404_is_tried_once() {
        let (url, seen) = serve(&["HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n", OK]);
        let dir = folder("missing");
        let error = format!("{:#}", download(&url, &[], &dir.join("a.json"), &NOW).unwrap_err());
        assert!(error.contains(&url) && error.contains("404"), "{error}");
        assert_eq!((seen.lock().unwrap().len(), files(&dir)), (1, 0));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_endless_503_fails_with_the_url_and_status_after_six_attempts() {
        assert_eq!(RETRY.waits.len(), NOW.waits.len());
        let (url, seen) = serve(&[UNAVAILABLE]);
        let dir = folder("down");
        let error = format!("{:#}", download(&url, &[], &dir.join("a.json"), &NOW).unwrap_err());
        assert!(error.contains(&url) && error.contains("503"), "{error}");
        assert_eq!((seen.lock().unwrap().len(), files(&dir)), (6, 0));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_body_that_breaks_off_is_retried_and_never_saved() {
        let (url, seen) = serve(&[CUT, OK]);
        let dir = folder("cut-once");
        download(&url, &[], &dir.join("a.json"), &NOW).unwrap();
        assert_eq!(std::fs::read_to_string(dir.join("a.json")).unwrap(), "complete");
        assert_eq!(seen.lock().unwrap().len(), 2);
        std::fs::remove_dir_all(dir).unwrap();

        let (url, seen) = serve(&[CUT]);
        let dir = folder("cut-always");
        download(&url, &[], &dir.join("a.json"), &NOW).unwrap_err();
        assert_eq!((seen.lock().unwrap().len(), files(&dir)), (6, 0));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_429_waits_for_retry_after_up_to_the_cap() {
        let (url, seen) = serve(&["HTTP/1.1 429 Too Many Requests\r\nRetry-After: 30\r\nContent-Length: 0\r\n\r\n", OK]);
        let dir = folder("busy");
        let cap = Duration::from_millis(200);
        download(&url, &[], &dir.join("a.json"), &Retry { waits: NOW.waits, cap }).unwrap();
        let seen = seen.lock().unwrap();
        let waited = seen[1] - seen[0];
        assert!(waited >= cap && waited < secs(10), "waited {waited:?}");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_refused_connection_is_retried() {
        let closed = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap();
        let dir = folder("refused");
        let error = format!("{:#}", download(&format!("http://{closed}/file"), &[], &dir.join("a.json"), &NOW).unwrap_err());
        assert!(error.contains("attempts: 6"), "{error}");
        std::fs::remove_dir_all(dir).unwrap();
    }
}

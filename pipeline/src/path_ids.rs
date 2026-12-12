//! Keeps path ids stable across feed releases. MARTA renumbers every `shape_id` when it
//! publishes, while City, the preview pages and the pipeline scripts name paths by id. A shape
//! whose thinned geometry matches an entry of `pipeline/path-ids.json` takes a name listed there.

use anyhow::{anyhow, Result};
use std::cmp::Reverse;
use std::collections::{BTreeMap, HashMap, VecDeque};

/// Feed -> geometry fingerprint -> stable path names, the most-used shape's name first.
pub type Pinned = BTreeMap<String, Vec<String>>;
type Table = BTreeMap<String, Pinned>;

/// The committed names for one feed; empty for a feed that pins none.
pub fn pinned(feed: &str) -> Result<Pinned> {
    let mut table: Table = serde_json::from_str(include_str!("../path-ids.json"))?;
    Ok(table.remove(feed).unwrap_or_default())
}

/// FNV-1a over the coordinates in 1e-5 degrees. Written out so the value never depends on a
/// compiler or crate release.
pub fn fingerprint(coords: &[(f64, f64)]) -> String {
    let mut h = 0xcbf2_9ce4_8422_2325_u64;
    for v in coords.iter().flat_map(|c| [c.0, c.1]) {
        for b in ((v * 1e5).round() as i64).to_le_bytes() {
            h = (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3);
        }
    }
    format!("{h:016x}")
}

/// The stable name of every shape, keyed by its feed shape id. Among shapes with identical
/// geometry the one with the most trips takes the first name (ties go by feed id), so a name
/// stays on the everyday shape. A shape the table lacks keeps its feed id. Fails if a pinned
/// name finds no shape, or if a feed id would reuse a pinned name.
pub fn assign<'a>(
    feed: &str,
    pinned: &Pinned,
    shapes: impl IntoIterator<Item = (&'a str, &'a [(f64, f64)], usize)>,
) -> Result<HashMap<String, String>> {
    let mut shapes: Vec<(Reverse<usize>, &str, String)> =
        shapes.into_iter().map(|(sid, coords, trips)| (Reverse(trips), sid, fingerprint(coords))).collect();
    shapes.sort();
    let mut free: BTreeMap<&str, VecDeque<&str>> =
        pinned.iter().map(|(print, names)| (print.as_str(), names.iter().map(String::as_str).collect())).collect();
    let mut out = HashMap::new();
    for (_, sid, print) in &shapes {
        let name = match free.get_mut(print.as_str()).and_then(VecDeque::pop_front) {
            Some(name) => name,
            None => {
                if pinned.values().flatten().any(|n| n == sid) {
                    return Err(anyhow!("{feed}: new shape {sid} reuses a pinned path name (pipeline/path-ids.json)"));
                }
                if !pinned.is_empty() {
                    println!("  {feed}: shape {sid} is not in path-ids.json (fingerprint {print}); keeping its feed id");
                }
                sid
            }
        };
        out.insert((*sid).to_string(), name.to_string());
    }
    let mut missing: Vec<&str> = free.into_values().flatten().collect();
    if !missing.is_empty() {
        missing.sort_unstable();
        return Err(anyhow!(
            "{feed}: no shape matches pinned path(s) {}; the track geometry changed, so review pipeline/path-ids.json",
            missing.join(", ")
        ));
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    const A: &[(f64, f64)] = &[(-84.39, 33.75), (-84.38, 33.76)];
    const B: &[(f64, f64)] = &[(-84.38, 33.76), (-84.39, 33.75)];

    fn table(rows: &[(&[(f64, f64)], &[&str])]) -> Pinned {
        rows.iter().map(|(c, names)| (fingerprint(c), names.iter().map(|n| n.to_string()).collect())).collect()
    }

    #[test]
    fn a_renumbered_shape_keeps_its_name_and_the_busiest_twin_takes_the_first() {
        let pins = table(&[(A, &["102", "101"]), (B, &["103"])]);
        let shapes = [("901", A, 2), ("903", A, 500), ("902", B, 9), ("904", &B[..1], 1)];
        let got = assign("marta", &pins, shapes).unwrap();
        assert_eq!(got["903"], "102");
        assert_eq!(got["901"], "101");
        assert_eq!(got["902"], "103");
        assert_eq!(got["904"], "904"); // unlisted: keeps its feed id
        // A holiday-only twin does not take the name from the everyday shape.
        let one = assign("marta", &table(&[(A, &["155242"])]), [("001", A, 74), ("002", A, 636)]).unwrap();
        assert_eq!((one["002"].as_str(), one["001"].as_str()), ("155242", "001"));
    }

    #[test]
    fn a_missing_pinned_path_fails() {
        let err = assign("marta", &table(&[(A, &["101"]), (B, &["102"])]), [("901", A, 1)]).unwrap_err();
        assert!(err.to_string().contains("102"), "{err}");
    }

    #[test]
    fn a_feed_id_that_reuses_a_pinned_name_fails() {
        assert!(assign("marta", &table(&[(A, &["101"])]), [("001", A, 2), ("101", B, 1)]).is_err());
    }

    #[test]
    fn the_committed_table_parses_and_amtrak_pins_nothing() {
        assert!(pinned("marta").unwrap().values().flatten().any(|n| n == "155177"));
        assert!(pinned("amtrak").unwrap().is_empty());
    }
}

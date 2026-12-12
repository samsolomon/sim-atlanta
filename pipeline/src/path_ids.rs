//! Keeps path ids stable across feed releases. MARTA renumbers every `shape_id` when it
//! publishes, while City, the preview pages and the pipeline scripts name paths by id. A shape
//! whose thinned geometry matches an entry of `pipeline/path-ids.json` takes that entry's name.

use anyhow::{anyhow, Result};
use std::collections::{BTreeMap, HashMap};

/// Feed -> stable path name -> geometry fingerprint.
type Table = BTreeMap<String, BTreeMap<String, String>>;

/// The committed names for one feed; empty for a feed that pins none.
pub fn pinned(feed: &str) -> Result<BTreeMap<String, String>> {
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

/// The stable name of every shape, keyed by its feed shape id. Shapes with identical geometry
/// take their names in sorted order on both sides. A shape the table lacks keeps its feed id.
/// Fails if a pinned name finds no shape, or if a feed id would reuse a pinned name.
pub fn assign<'a>(
    feed: &str,
    pinned: &BTreeMap<String, String>,
    shapes: impl IntoIterator<Item = (&'a str, &'a [(f64, f64)])>,
) -> Result<HashMap<String, String>> {
    let mut shapes: Vec<(&str, String)> =
        shapes.into_iter().map(|(sid, coords)| (sid, fingerprint(coords))).collect();
    shapes.sort();
    let mut free: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for (name, print) in pinned.iter().rev() {
        free.entry(print).or_default().push(name);
    }
    let mut out = HashMap::new();
    for (sid, print) in &shapes {
        let name = match free.get_mut(print.as_str()).and_then(Vec::pop) {
            Some(name) => name,
            None => {
                if pinned.contains_key(*sid) {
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

    fn table(rows: &[(&str, &[(f64, f64)])]) -> BTreeMap<String, String> {
        rows.iter().map(|(name, c)| (name.to_string(), fingerprint(c))).collect()
    }

    #[test]
    fn a_renumbered_shape_keeps_its_name_and_twins_pair_in_sorted_order() {
        let pins = table(&[("101", A), ("102", A), ("103", B)]);
        let got = assign("marta", &pins, [("903", A), ("901", A), ("902", B), ("904", &B[..1])]).unwrap();
        assert_eq!(got["901"], "101");
        assert_eq!(got["903"], "102");
        assert_eq!(got["902"], "103");
        assert_eq!(got["904"], "904"); // unlisted: keeps its feed id
    }

    #[test]
    fn a_missing_pinned_path_fails() {
        let err = assign("marta", &table(&[("101", A), ("102", B)]), [("901", A)]).unwrap_err();
        assert!(err.to_string().contains("102"), "{err}");
    }

    #[test]
    fn a_feed_id_that_reuses_a_pinned_name_fails() {
        assert!(assign("marta", &table(&[("101", A)]), [("001", A), ("101", B)]).is_err());
    }

    #[test]
    fn the_committed_table_parses_and_amtrak_pins_nothing() {
        assert!(pinned("marta").unwrap().contains_key("155177"));
        assert!(pinned("amtrak").unwrap().is_empty());
    }
}

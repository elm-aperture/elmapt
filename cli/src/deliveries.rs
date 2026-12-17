//! Finding deliveries on the drive: ROOT/yyyy/yymmdd_name.

use std::fs;
use std::path::{Path, PathBuf};

/// Years past this are treated as junk folders.
const LAST_YEAR: u32 = 2050;

pub struct Delivery {
    pub path: PathBuf,
    /// The year folder it sits in, e.g. "2026".
    pub year: String,
    /// The folder's own name, e.g. "261216_Client_Description".
    pub name: String,
}

/// The delivery with the highest name across every year folder.
pub fn latest(root: &Path) -> Result<Delivery, String> {
    if !root.is_dir() {
        return Err(format!("{} isn't there. Is the drive plugged in?", root.display()));
    }
    let mut best: Option<Delivery> = None;
    for (year, year_path) in subfolders(root)? {
        if !is_year(&year) {
            continue;
        }
        for (name, path) in subfolders(&year_path)? {
            if !is_delivery(&name) {
                continue;
            }
            if best.as_ref().is_none_or(|b| name > b.name) {
                best = Some(Delivery {
                    path,
                    year: year.clone(),
                    name,
                });
            }
        }
    }
    best.ok_or_else(|| format!("No yyyy/yymmdd_* folders in {}", root.display()))
}

fn subfolders(dir: &Path) -> Result<Vec<(String, PathBuf)>, String> {
    let entries = fs::read_dir(dir).map_err(|e| format!("Can't read {}: {e}", dir.display()))?;
    let mut found = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') {
            continue;
        }
        let path = entry.path();
        if path.is_dir() {
            found.push((name, path));
        }
    }
    Ok(found)
}

fn is_year(name: &str) -> bool {
    name.len() == 4
        && name
            .parse::<u32>()
            .is_ok_and(|y| (2000..=LAST_YEAR).contains(&y))
}

/// yymmdd_ followed by anything, with a real-looking date no later than the
/// last year.
pub fn is_delivery(name: &str) -> bool {
    let bytes = name.as_bytes();
    if bytes.len() < 8 || bytes[6] != b'_' || !bytes[..6].iter().all(u8::is_ascii_digit) {
        return false;
    }
    let part = |i: usize| (bytes[i] - b'0') as u32 * 10 + (bytes[i + 1] - b'0') as u32;
    let (yy, mm, dd) = (part(0), part(2), part(4));
    yy <= LAST_YEAR % 100 && (1..=12).contains(&mm) && (1..=31).contains(&dd)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn delivery_names() {
        assert!(is_delivery("261216_Client_Desc"));
        assert!(is_delivery("500101_x"));
        assert!(!is_delivery("993847"));
        assert!(!is_delivery("993847_trash"));
        assert!(!is_delivery("261316_bad_month"));
        assert!(!is_delivery("261200_bad_day"));
        assert!(!is_delivery("261216"));
        assert!(!is_delivery("261216-dash"));
        assert!(!is_delivery("2612a6_x"));
    }

    #[test]
    fn picks_the_highest() {
        let root = std::env::temp_dir().join(format!("elmapt-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        for dir in [
            "2025/251231_Old",
            "2026/261205_XROSZ",
            "2026/261216_Client_Desc",
            "2026/993847",
            "2026/993847_trash",
            "2026/.hidden_991231",
            "9999/991231_far",
            "misc/261231_not_a_year",
        ] {
            fs::create_dir_all(root.join(dir)).unwrap();
        }
        fs::write(root.join("2026/261220_a_file"), "").unwrap();
        let found = latest(&root).unwrap();
        assert_eq!(found.name, "261216_Client_Desc");
        assert_eq!(found.year, "2026");
        fs::remove_dir_all(&root).unwrap();
    }
}

//! Uploading through MEGAcmd (brew install --cask megacmd, then mega-login
//! once) and turning the export into a get.elmapt.com link.

use std::env;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use crate::deliveries::Delivery;
use crate::previews;

/// Where the MEGAcmd app keeps its commands when they aren't on PATH.
const APP_BIN: &str = "/Applications/MEGAcmd.app/Contents/MacOS";

/// Uploads the delivery to /yyyy/name on MEGA (unless it's already there),
/// exports a folder link and returns the get.elmapt.com link.
pub fn deliver(delivery: &Delivery) -> Result<String, String> {
    let whoami = run("mega-whoami", &[])?;
    if !whoami.ok || whoami.out.to_lowercase().contains("not logged in") {
        return Err("Not logged in to MEGA. Run: mega-login you@example.com".into());
    }

    let parent = format!("/{}", delivery.year);
    let remote = format!("{parent}/{}", delivery.name);
    let local = delivery.path.to_string_lossy().into_owned();
    let local_previews = delivery.path.join(previews::DIR);

    if exists(&remote)? {
        println!("Already on MEGA: {remote}");
        if local_previews.is_dir() && !exists(&format!("{remote}/{}", previews::DIR))? {
            println!("Uploading {} to it.", previews::DIR);
            put(&local_previews, &format!("{remote}/"))?;
        }
    } else {
        println!("Uploading to {remote}");
        put(Path::new(&local), &format!("{parent}/"))?;
        // In case the upload skipped the dot folder.
        if local_previews.is_dir() && !exists(&format!("{remote}/{}", previews::DIR))? {
            put(&local_previews, &format!("{remote}/"))?;
        }
    }

    let mut export = run("mega-export", &["-a", "-f", &remote])?;
    if find_link(&export.out).is_none() {
        // Already exported: listing it shows the existing link.
        export = run("mega-export", &[&remote])?;
    }
    let mega = find_link(&export.out)
        .ok_or_else(|| format!("No link in mega-export's answer:\n{}", export.out.trim()))?;
    let (handle, key) =
        parse_folder_link(&mega).ok_or_else(|| format!("Not a folder link: {mega}"))?;
    Ok(get_link(&delivery.name, &handle, &key))
}

pub fn get_link(name: &str, handle: &str, key: &str) -> String {
    format!("https://get.elmapt.com/{}/{handle}{key}", encode_segment(name))
}

/// Percent-encodes everything but unreserved characters, like
/// encodeURIComponent.
fn encode_segment(text: &str) -> String {
    let mut out = String::new();
    for byte in text.bytes() {
        if byte.is_ascii_alphanumeric() || b"-_.~".contains(&byte) {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// The first mega.nz link in some output.
pub fn find_link(text: &str) -> Option<String> {
    let start = text.find("https://mega.nz/")?;
    let link: String = text[start..]
        .chars()
        .take_while(|c| !c.is_whitespace() && *c != ')')
        .collect();
    Some(link)
}

/// (handle, key) from mega.nz/folder/HANDLE#KEY or the old #F!HANDLE!KEY.
pub fn parse_folder_link(link: &str) -> Option<(String, String)> {
    let valid = |h: &str, k: &str| {
        let ok = |s: &str| s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');
        h.len() == 8 && k.len() == 22 && ok(h) && ok(k)
    };
    let pair = if let Some(rest) = link.split("/folder/").nth(1) {
        let (h, k) = rest.split_once('#')?;
        (h.to_string(), k.split('/').next()?.to_string())
    } else {
        let rest = link.split("#F!").nth(1)?;
        let (h, k) = rest.split_once('!')?;
        (h.to_string(), k.to_string())
    };
    valid(&pair.0, &pair.1).then_some(pair)
}

pub fn copy_to_clipboard(text: &str) -> bool {
    use std::io::Write;
    let Ok(mut child) = Command::new("pbcopy").stdin(Stdio::piped()).spawn() else {
        return false;
    };
    let wrote = child
        .stdin
        .take()
        .is_some_and(|mut stdin| stdin.write_all(text.as_bytes()).is_ok());
    wrote && child.wait().is_ok_and(|s| s.success())
}

fn exists(remote: &str) -> Result<bool, String> {
    Ok(run("mega-ls", &[remote])?.ok)
}

/// Uploads with MEGAcmd's own progress shown.
fn put(local: &Path, remote_dir: &str) -> Result<(), String> {
    let status = Command::new(bin("mega-put")?)
        .arg("-c")
        .arg(local)
        .arg(remote_dir)
        .status()
        .map_err(|e| format!("couldn't run mega-put: {e}"))?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("mega-put {} {remote_dir} failed ({status})", local.display()))
    }
}

struct Output {
    ok: bool,
    out: String,
}

fn run(name: &str, args: &[&str]) -> Result<Output, String> {
    let output = Command::new(bin(name)?)
        .args(args)
        .output()
        .map_err(|e| format!("couldn't run {name}: {e}"))?;
    let mut out = String::from_utf8_lossy(&output.stdout).into_owned();
    out.push_str(&String::from_utf8_lossy(&output.stderr));
    Ok(Output {
        ok: output.status.success(),
        out,
    })
}

/// A MEGAcmd command from PATH, else from the app bundle.
fn bin(name: &str) -> Result<PathBuf, String> {
    let on_path = env::var_os("PATH")
        .into_iter()
        .flat_map(|p| env::split_paths(&p).collect::<Vec<_>>())
        .map(|dir| dir.join(name))
        .find(|p| p.is_file());
    on_path
        .or_else(|| Some(Path::new(APP_BIN).join(name)).filter(|p| p.is_file()))
        .ok_or_else(|| {
            "MEGAcmd not found. Install it (brew install --cask megacmd), then run mega-login once.".into()
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn links() {
        let new = "Exported /2026/261216_x: https://mega.nz/folder/4nIXQKjY#deJ00Wx0GhsQK9eoE0kh-Q\n";
        let link = find_link(new).unwrap();
        assert_eq!(
            parse_folder_link(&link),
            Some(("4nIXQKjY".into(), "deJ00Wx0GhsQK9eoE0kh-Q".into()))
        );
        let listed = "261216_x (folder, shared as exported permanent folder link: https://mega.nz/#F!4nIXQKjY!deJ00Wx0GhsQK9eoE0kh-Q)";
        let link = find_link(listed).unwrap();
        assert_eq!(link, "https://mega.nz/#F!4nIXQKjY!deJ00Wx0GhsQK9eoE0kh-Q");
        assert!(parse_folder_link(&link).is_some());
        assert_eq!(parse_folder_link("https://mega.nz/file/abc#def"), None);
        assert_eq!(
            get_link("261216_Test Client", "4nIXQKjY", "deJ00Wx0GhsQK9eoE0kh-Q"),
            "https://get.elmapt.com/261216_Test%20Client/4nIXQKjYdeJ00Wx0GhsQK9eoE0kh-Q"
        );
    }
}

//! Preview copies for get.elmapt.com: for every video under the delivery's
//! Export and Video folders, .preview/{same path}/{file name}.mp4 – H.264,
//! 720p on the short side (never upscaled), about 2 Mbps. AVCHD (PRIVATE)
//! and DVD (VIDEO_TS) folders are skipped, and so are previews already made.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

pub const DIR: &str = ".preview";
const ROLES: [&str; 4] = ["export", "exports", "video", "videos"];
const VIDEO: [&str; 7] = ["mp4", "m4v", "mov", "mkv", "avi", "webm", "mxf"];
const SKIP: [&str; 2] = ["private", "video_ts"];

pub fn make(delivery: &Path) -> Result<(), String> {
    let sources = sources(delivery);
    if sources.is_empty() {
        println!("No videos in Export or Video.");
        return Ok(());
    }
    let ok = Command::new("ffmpeg").arg("-version").output().is_ok_and(|o| o.status.success());
    if !ok {
        return Err("ffmpeg not found. Install it: brew install ffmpeg".into());
    }

    let (mut made, mut skipped, mut failed) = (0, 0, 0);
    for src in sources {
        let rel = src.strip_prefix(delivery).expect("under the delivery");
        let out = output_for(delivery, rel);
        if is_current(&src, &out) {
            skipped += 1;
            continue;
        }
        println!("→ {}", rel.display());
        match encode(&src, &out) {
            Ok(()) => made += 1,
            Err(message) => {
                eprintln!("  failed: {message}");
                failed += 1;
            }
        }
    }
    println!("Previews: {made} made, {skipped} already there, {failed} failed");
    if failed > 0 {
        return Err(format!("{failed} preview(s) failed"));
    }
    Ok(())
}

/// .preview/{rel}.mp4, keeping the original extension in the name so
/// clip.mov and clip.mp4 don't collide.
pub fn output_for(delivery: &Path, rel: &Path) -> PathBuf {
    let mut name = rel.as_os_str().to_owned();
    name.push(".mp4");
    delivery.join(DIR).join(name)
}

fn sources(delivery: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    let Ok(entries) = fs::read_dir(delivery) else {
        return found;
    };
    let mut roles: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_dir() && name_in(p, &ROLES))
        .collect();
    roles.sort();
    for dir in roles {
        walk(&dir, &mut found);
    }
    found
}

fn walk(dir: &Path, found: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    paths.sort();
    for path in paths {
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        // Dotfiles include the ._ copies macOS leaves on external drives.
        if name.starts_with('.') {
            continue;
        }
        if path.is_dir() {
            if !name_in(&path, &SKIP) {
                walk(&path, found);
            }
        } else if path
            .extension()
            .is_some_and(|e| VIDEO.contains(&e.to_string_lossy().to_lowercase().as_str()))
        {
            found.push(path);
        }
    }
}

fn name_in(path: &Path, names: &[&str]) -> bool {
    path.file_name()
        .is_some_and(|n| names.contains(&n.to_string_lossy().to_lowercase().as_str()))
}

fn is_current(src: &Path, out: &Path) -> bool {
    let (Ok(s), Ok(o)) = (fs::metadata(src), fs::metadata(out)) else {
        return false;
    };
    o.len() > 0
        && match (s.modified(), o.modified()) {
            (Ok(s), Ok(o)) => o >= s,
            _ => false,
        }
}

fn encode(src: &Path, out: &Path) -> Result<(), String> {
    let parent = out.parent().expect("has a parent");
    fs::create_dir_all(parent).map_err(|e| format!("can't create {}: {e}", parent.display()))?;
    let mut part = out.as_os_str().to_owned();
    part.push(".part");
    let part = PathBuf::from(part);
    let status = Command::new("ffmpeg")
        .args(["-nostdin", "-hide_banner", "-loglevel", "error", "-stats", "-y", "-i"])
        .arg(src)
        .args([
            "-map", "0:v:0", "-map", "0:a:0?",
            "-vf", "scale='if(gte(iw,ih),-2,min(720,iw))':'if(gte(iw,ih),min(720,ih),-2)',format=yuv420p",
            "-c:v", "libx264", "-preset", "medium", "-crf", "26",
            "-maxrate", "2M", "-bufsize", "4M", "-profile:v", "high",
            "-c:a", "aac", "-b:a", "96k", "-ac", "2",
            "-movflags", "+faststart", "-f", "mp4",
        ])
        .arg(&part)
        .status()
        .map_err(|e| format!("couldn't run ffmpeg: {e}"))?;
    if !status.success() {
        return Err(format!("ffmpeg exited with {status}"));
    }
    fs::rename(&part, out).map_err(|e| format!("can't move {}: {e}", part.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_right_videos() {
        let root = std::env::temp_dir().join(format!("elmapt-prev-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        for file in [
            "Export/Final Cut.mov",
            "video/a6400/C0001.MP4",
            "video/a6400/._C0001.MP4",
            "video/fs100/PRIVATE/AVCHD/BDMV/STREAM/00000.MTS",
            "video/fs100/PRIVATE/x.mp4",
            "video/notes.txt",
            "edits/clip.mp4",
            ".preview/Export/Final Cut.mov.mp4",
        ] {
            let path = root.join(file);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, "x").unwrap();
        }
        let rels: Vec<String> = sources(&root)
            .iter()
            .map(|p| p.strip_prefix(&root).unwrap().to_string_lossy().into_owned())
            .collect();
        assert_eq!(rels, ["Export/Final Cut.mov", "video/a6400/C0001.MP4"]);
        assert_eq!(
            output_for(&root, Path::new("video/a6400/C0001.MP4")),
            root.join(".preview/video/a6400/C0001.MP4.mp4")
        );
        fs::remove_dir_all(&root).unwrap();
    }
}

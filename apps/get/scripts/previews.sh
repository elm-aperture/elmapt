#!/usr/bin/env zsh
# Makes the small copies get.elmapt.com plays in the browser.
#
#   apps/get/scripts/previews.sh ~/path/to/261216_Client_Description
#
# For every video under the delivery's Export and Video folders, writes
# .preview/{same path}/{file name}.mp4 inside the delivery: H.264, 720p on the
# short side (never upscaled), about 2 Mbps. Upload the delivery with its
# .preview folder; the site streams these and downloads the originals.
# Already-made previews are skipped. AVCHD (PRIVATE) and DVD (VIDEO_TS)
# folders are skipped.

set -euo pipefail
setopt null_glob extended_glob

root=${1:?usage: previews.sh <delivery folder>}
root=${root:A}
[[ -d $root ]] || { print -u2 "Not a folder: $root"; exit 1 }
command -v ffmpeg >/dev/null || { print -u2 "ffmpeg not found (brew install ffmpeg)"; exit 1 }

made=0 skipped=0 failed=0
for dir in $root/(#i)(export|exports|video|videos)(/); do
  for src in $dir/**/*.(#i)(mp4|m4v|mov|mkv|avi|webm|mxf)(.); do
    rel=${src#$root/}
    [[ $rel == (#i)*/(PRIVATE|VIDEO_TS)/* ]] && continue
    out=$root/.preview/$rel.mp4
    if [[ -s $out && $out -nt $src ]]; then
      (( skipped += 1 )); continue
    fi
    mkdir -p ${out:h}
    print "→ $rel"
    if ffmpeg -nostdin -hide_banner -loglevel error -stats -y -i $src \
        -map 0:v:0 -map '0:a:0?' \
        -vf "scale='if(gte(iw,ih),-2,min(720,iw))':'if(gte(iw,ih),min(720,ih),-2)',format=yuv420p" \
        -c:v libx264 -preset medium -crf 26 -maxrate 2M -bufsize 4M -profile:v high \
        -c:a aac -b:a 96k -ac 2 \
        -movflags +faststart -f mp4 $out.part; then
      mv $out.part $out
      (( made += 1 ))
    else
      mv $out.part $out.failed 2>/dev/null || true
      print -u2 "  failed: $rel"
      (( failed += 1 ))
    fi
  done
done

print "$made made, $skipped already there, $failed failed → $root/.preview"

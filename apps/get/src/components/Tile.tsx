import { memo, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Share } from "../link";
import { focusFor, shapeFor } from "../framing";
import { extension } from "../mega";
import type { AttributeLoader, Item } from "../mega";
import { DownloadButton } from "./DownloadButton";

const KIND_LABEL = {
  image: "Photo",
  video: "Video",
  audio: "Audio",
  raw: "Raw photo",
  other: "File",
} as const;

/** One file in the grid. Loads MEGA's small thumbnail when it nears the
 * viewport, then swaps in the larger preview. Files without either show
 * their type instead. */
export const Tile = memo(function Tile({
  item,
  share,
  thumbs,
  previews,
  onOpen,
}: {
  item: Item;
  share: Share;
  thumbs: AttributeLoader;
  previews: AttributeLoader;
  onOpen: (item: Item) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  /* Shape and crop come from the preview; the square thumbnail shows
     first as a 1:1 tile. */
  const [shape, setShape] = useState(1);
  const [focus, setFocus] = useState("50% 50%");
  const [preview, setPreview] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(!item.thumb && !item.preview);

  useEffect(() => {
    const node = ref.current;
    if (!node || near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || missing) return;
    let live = true;
    const thumb = thumbs.get(item).then((url) => {
      if (live && url) setSrc((current) => current ?? url);
      return url;
    });
    const large = previews.get(item).then((url) => {
      if (live && url) {
        setSrc(url);
        setPreview(url);
      }
      return url;
    });
    // Neither image came back: show the file-type tile instead of a
    // skeleton that never resolves.
    Promise.all([thumb, large]).then(([a, b]) => {
      if (live && !a && !b) setMissing(true);
    });
    return () => {
      live = false;
    };
  }, [near, missing, item, thumbs, previews]);

  const onImage = (img: HTMLImageElement) => {
    setLoaded(true);
    if (img.src !== preview) return;
    const next = shapeFor(img.naturalWidth, img.naturalHeight);
    setShape(next);
    focusFor(img, next).then(setFocus);
  };

  const ext = extension(item.name).toUpperCase();

  return (
    <div
      ref={ref}
      className={`get-tile${loaded || missing ? "" : " elm-skeleton"}`}
      style={{ "--shape": shape } as CSSProperties}
    >
      <button
        type="button"
        className="get-tile__open"
        onClick={() => onOpen(item)}
        aria-label={`Open ${item.name}`}
      >
        {src ? (
          <img
            className={`get-tile__img${loaded ? " is-loaded" : ""}`}
            src={src}
            alt=""
            draggable={false}
            style={{ objectPosition: focus }}
            onLoad={(event) => onImage(event.currentTarget)}
          />
        ) : null}
        {missing && item.kind === "audio" ? <Waveform seed={item.id} /> : null}
        {missing ? (
          <span className="get-tile__type">
            <span className="get-tile__ext">{ext || "FILE"}</span>
            <span className="get-tile__kind">{KIND_LABEL[item.kind]}</span>
          </span>
        ) : null}
        {item.kind === "video" && !missing ? (
          <span className="get-tile__badge">Video</span>
        ) : null}
      </button>
      <DownloadButton
        item={item}
        share={share}
        compact
        className="get-tile__save"
      />
    </div>
  );
});

/** A stand-in waveform for audio files: decorative bars, varied per file
 * so a folder of tracks doesn't look like one image repeated. */
function Waveform({ seed }: { seed: string }) {
  const bars = waveBars(seed);
  return (
    <svg
      className="get-tile__wave"
      viewBox="0 0 56 20"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {bars.map((v, i) => (
        <rect key={i} x={i * 2 + 0.4} y={10 - v * 9} width="1.2" height={v * 18} rx="0.6" />
      ))}
    </svg>
  );
}

function waveBars(seed: string): number[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bars: number[] = [];
  for (let i = 0; i < 28; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const noise = (h % 1000) / 1000;
    const envelope = Math.sin((Math.PI * (i + 0.5)) / 28);
    bars.push(0.15 + 0.85 * envelope * (0.35 + 0.65 * noise));
  }
  return bars;
}

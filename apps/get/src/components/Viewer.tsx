import { useEffect, useRef, useState } from "react";
import type { Share } from "../link";
import { megaFileUrl } from "../link";
import { extension } from "../mega";
import type { AttributeLoader, Item } from "../mega";
import { playable, streamUrl } from "../stream";
import { DownloadButton } from "./DownloadButton";

/** Full-screen view of one file, with previous / next across every file in
 * the delivery. Shows MEGA's preview image, or plays the video straight from
 * MEGA; the original is what downloads. */
export function Viewer({
  items,
  index,
  share,
  thumbs,
  previews,
  onMove,
  onClose,
}: {
  items: readonly Item[];
  index: number;
  share: Share;
  thumbs: AttributeLoader;
  previews: AttributeLoader;
  onMove: (index: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const item = items[index];
  const [src, setSrc] = useState<{ id: string; url: string | null }>({
    id: "",
    url: null,
  });
  const [shown, setShown] = useState(false);
  // The stream URL once worked out for an item; null when it can't stream.
  const [video, setVideo] = useState<{ id: string; url: string | null }>({
    id: "",
    url: null,
  });
  const [failed, setFailed] = useState("");

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    const frame = requestAnimationFrame(() => setShown(true));
    return () => {
      cancelAnimationFrame(frame);
      node.close();
    };
  }, []);

  useEffect(() => {
    let live = true;
    thumbs.get(item).then((url) => {
      if (live && url) setSrc((s) => (s.id === item.id && s.url ? s : { id: item.id, url }));
    });
    previews.get(item).then((url) => {
      if (live && url) setSrc({ id: item.id, url });
    });
    // Warm the neighbours so stepping through feels instant.
    for (const n of [items[index + 1], items[index - 1]]) if (n) previews.get(n);
    return () => {
      live = false;
    };
  }, [item, index, items, thumbs, previews]);

  useEffect(() => {
    if (!playable(item)) return;
    let live = true;
    streamUrl(item).then((url) => {
      if (live) setVideo({ id: item.id, url });
    });
    return () => {
      live = false;
    };
  }, [item]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The player uses the arrow keys to seek.
      if (event.target instanceof HTMLVideoElement) return;
      if (event.key === "ArrowRight" && index < items.length - 1) onMove(index + 1);
      if (event.key === "ArrowLeft" && index > 0) onMove(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onMove]);

  const url = src.id === item.id ? src.url : null;
  const resolved = playable(item) && video.id === item.id;
  const stream = resolved && failed !== item.id ? video.url : null;
  // Playable but not here: no service worker, or the browser refused the codec.
  const elsewhere = resolved && !stream;

  return (
    <dialog
      ref={dialog}
      className={`elm-lightbox get-viewer${shown ? " is-in" : ""}`}
      aria-label={item.name}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <figure className="get-viewer__figure">
        {stream ? (
          <div className="get-viewer__player">
            <video
              key={item.id}
              className="get-viewer__video"
              src={stream}
              poster={url ?? undefined}
              controls
              autoPlay
              playsInline
              onError={() => setFailed(item.id)}
            />
            {item.stream ? (
              <span className="get-viewer__mark" aria-hidden="true">
                LOW QUALITY (720p) WEB PREVIEW – DOWNLOAD IS FULL QUALITY
              </span>
            ) : null}
          </div>
        ) : url ? (
          <img className="get-viewer__img" src={url} alt={item.name} />
        ) : (
          <div className="get-viewer__empty">
            <span className="get-tile__ext">
              {extension(item.name).toUpperCase() || "FILE"}
            </span>
            {elsewhere ? null : <span>No preview for this file. It downloads in full.</span>}
          </div>
        )}
        {elsewhere ? (
          <p className="get-viewer__note">
            This video can't play here.{" "}
            <a href={megaFileUrl(share, item.id)} target="_blank" rel="noreferrer">
              Watch it on MEGA
            </a>{" "}
            or download it.
          </p>
        ) : null}
        <figcaption className="get-viewer__bar">
          <span className="get-viewer__name">{item.name}</span>
          <span className="get-viewer__count">
            {index + 1} / {items.length}
          </span>
          <DownloadButton item={item} share={share} className="elm-btn get-viewer__save" />
        </figcaption>
      </figure>

      <div className="elm-lightbox__controls">
        <button
          type="button"
          className="elm-lightbox__control elm-lightbox__control--close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
        {index > 0 ? (
          <button
            type="button"
            className="elm-lightbox__control elm-lightbox__control--prev"
            onClick={() => onMove(index - 1)}
            aria-label="Previous"
          >
            ‹
          </button>
        ) : null}
        {index < items.length - 1 ? (
          <button
            type="button"
            className="elm-lightbox__control elm-lightbox__control--next"
            onClick={() => onMove(index + 1)}
            aria-label="Next"
          >
            ›
          </button>
        ) : null}
      </div>
    </dialog>
  );
}

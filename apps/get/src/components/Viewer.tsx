import { useEffect, useRef, useState } from "react";
import type { Share } from "../link";
import { extension } from "../mega";
import type { AttributeLoader, Item } from "../mega";
import { DownloadButton } from "./DownloadButton";

/** Full-screen view of one file, with previous / next across every file in
 * the delivery. Shows MEGA's preview image; the original is what downloads. */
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
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" && index < items.length - 1) onMove(index + 1);
      if (event.key === "ArrowLeft" && index > 0) onMove(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onMove]);

  const url = src.id === item.id ? src.url : null;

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
        {url ? (
          <img className="get-viewer__img" src={url} alt={item.name} />
        ) : (
          <div className="get-viewer__empty">
            <span className="get-tile__ext">
              {extension(item.name).toUpperCase() || "FILE"}
            </span>
            <span>No preview for this file. It downloads in full.</span>
          </div>
        )}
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

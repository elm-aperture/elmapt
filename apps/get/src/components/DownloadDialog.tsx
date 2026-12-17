import { useEffect, useMemo, useRef, useState } from "react";
import type { File as MegaFile } from "megajs";
import {
  busy,
  canSaveToPhotos,
  collectForShare,
  downloadFolder,
  shareable,
} from "../downloads";
import { avchdSeconds, clock } from "../avchd";
import { plural, size } from "../format";

export type Target = {
  /** Shown in the heading and used for the .zip name. */
  readonly title: string;
  /** Heading, when it should differ from "Download {title}". */
  readonly heading?: string;
  readonly node: MegaFile;
  readonly files: number;
  readonly bytes: number;
  readonly megaUrl: string;
  /** The folder's real name inside the .zip, when the title differs. */
  readonly inside?: string;
  /** Camera footage for editing software (AVCHD): its own wording, with
   * MEGA first. */
  readonly broadcast?: boolean;
};

/** Above this, MEGA's downloader is the recommended choice. */
const BIG = 10 * 1024 ** 3;

type Share =
  | { phase: "idle" }
  | { phase: "collecting"; loaded: number }
  | { phase: "ready"; files: File[] }
  | { phase: "failed" };

/** The choice between downloading here and downloading with MEGA, said
 * plainly, with emphasis set by the kind of delivery and its size. Phones
 * also get "Save to Photos". */
export function DownloadDialog({
  target,
  pro,
  recommendMega,
  onClose,
}: {
  target: Target;
  pro: boolean;
  /** The link asked for MEGA to be the emphasized choice (?mega). */
  recommendMega: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const photos = useMemo(() => shareable(target.node), [target.node]);
  const phone = useMemo(() => canSaveToPhotos(photos), [photos]);
  const [share, setShare] = useState<Share>({ phase: "idle" });
  const abort = useRef<AbortController | null>(null);
  const big = target.bytes > BIG;
  const megaFirst = recommendMega || big;
  const photoBytes = photos.reduce((n, e) => n + e.size, 0);

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => {
      abort.current?.abort();
      node?.close();
    };
  }, []);

  const downloadHere = () => {
    downloadFolder(target.node, target.title, target.megaUrl, target.inside);
    onClose();
  };

  if (target.broadcast) {
    return (
      <BroadcastDialog target={target} onDownloadHere={downloadHere} onClose={onClose} />
    );
  }

  const collect = () => {
    abort.current = new AbortController();
    setShare({ phase: "collecting", loaded: 0 });
    collectForShare(
      photos,
      (loaded) => setShare({ phase: "collecting", loaded }),
      abort.current.signal,
    )
      .then((files) => setShare({ phase: "ready", files }))
      .catch((error: unknown) => {
        console.warn(error);
        setShare({ phase: "failed" });
      });
  };

  const saveToPhotos = async (files: File[]) => {
    try {
      await navigator.share({ files });
      onClose();
    } catch {
      // Closing the share sheet isn't an error worth showing.
    }
  };

  const mega = (
    <a
      className={`elm-btn${pro || megaFirst ? "" : " elm-btn--ghost"} get-dl__mega`}
      href={target.megaUrl}
      target="_blank"
      rel="noreferrer"
      onClick={onClose}
    >
      Download with MEGA
    </a>
  );

  return (
    <dialog
      ref={dialog}
      className="get-dl"
      aria-label={`Download ${target.title}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="get-dl__head">
        <h2 className="get-dl__title">
          {target.heading ?? `Download ${target.title}`}
        </h2>
        <p className="get-dl__facts">
          {plural(target.files, "file")} · {size(target.bytes)}
        </p>
        <button
          type="button"
          className="get-dl__close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </header>

      {phone ? (
        <section className="get-dl__option">
          <div className="get-dl__copy">
            <h3>Save to Photos</h3>
            <p>
              Puts the {plural(photos.length, "photo or video", "photos and videos")}{" "}
              ({size(photoBytes)}) straight into your camera roll.
            </p>
          </div>
          {share.phase === "ready" ? (
            <button
              type="button"
              className="elm-btn"
              onClick={() => saveToPhotos(share.files)}
            >
              Save {share.files.length} to Photos
            </button>
          ) : share.phase === "collecting" ? (
            <p className="get-dl__status">
              Getting them ready… {Math.round((share.loaded / photoBytes) * 100)}%
            </p>
          ) : (
            <button type="button" className="elm-btn" onClick={collect}>
              {share.phase === "failed" ? "Try again" : "Get ready to save"}
            </button>
          )}
        </section>
      ) : null}

      <section className="get-dl__option">
        <div className="get-dl__copy">
          <h3>Download here</h3>
          <p>
            One tap, saves through your browser as a .zip. Keep this tab open
            until it's done; big deliveries can take a while.
          </p>
        </div>
        <button
          type="button"
          className={`elm-btn${phone || recommendMega ? " elm-btn--ghost" : ""}`}
          onClick={downloadHere}
          disabled={busy()}
        >
          {busy() ? "Another download is running" : "Download here"}
        </button>
      </section>

      <section className="get-dl__option">
        <div className="get-dl__copy">
          <h3>
            Download with MEGA <span className="get-dl__aside">our storage provider</span>
          </h3>
          <p>
            Our full-strength download partner: get your files direct from our
            cloud storage. Downloads are faster &amp; can resume dropped
            connections. We highly recommend this option; it's the exact service
            we use professionally.
          </p>
          {recommendMega ? (
            <p className="get-dl__recommend">Recommended for this delivery.</p>
          ) : big ? (
            <p className="get-dl__recommend">Recommended for a delivery this size.</p>
          ) : null}
        </div>
        {mega}
      </section>
    </dialog>
  );
}

/** Download choices for AVCHD camera footage. Its folder structure only
 * makes sense to editing software, so it's explained, and MEGA comes first. */
function BroadcastDialog({
  target,
  onDownloadHere,
  onClose,
}: {
  target: Target;
  onDownloadHere: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [seconds, setSeconds] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  useEffect(() => {
    let live = true;
    avchdSeconds(target.node).then((s) => {
      if (live) setSeconds(s);
    });
    return () => {
      live = false;
    };
  }, [target.node]);

  return (
    <dialog
      ref={dialog}
      className="get-dl"
      aria-label={target.title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="get-dl__head">
        <h2 className="get-dl__title">{target.title}</h2>
        <p className="get-dl__facts">
          {seconds === undefined ? "--:--" : seconds === null ? null : clock(seconds)}
          {seconds === null ? null : " · "}
          {size(target.bytes)}
        </p>
        <button
          type="button"
          className="get-dl__close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </header>

      <p className="get-dl__about">
        This is AVCHD formatted video, intended for use in a professional
        workflow. If you know what that means, awesome, here's the download. If
        not, please reach out and I can walk you through how to use it, or
        convert it to another format.
      </p>

      <section className="get-dl__option">
        <div className="get-dl__copy">
          <h3>
            Download with MEGA <span className="get-dl__aside">our storage provider</span>
          </h3>
          <p className="get-dl__recommend">(Recommended)</p>
        </div>
        <a
          className="elm-btn get-dl__mega"
          href={target.megaUrl}
          target="_blank"
          rel="noreferrer"
          onClick={onClose}
        >
          Download with MEGA
        </a>
      </section>

      <section className="get-dl__option">
        <div className="get-dl__copy">
          <h3>Download here</h3>
          <p>(not recommended, but you can if you want)</p>
        </div>
        <button
          type="button"
          className="elm-btn elm-btn--ghost"
          onClick={onDownloadHere}
          disabled={busy()}
        >
          {busy() ? "Another download is running" : "Download here"}
        </button>
      </section>
    </dialog>
  );
}

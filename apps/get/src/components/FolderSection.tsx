import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { plural, size } from "../format";
import type { Share } from "../link";
import { megaFolderUrl } from "../link";
import { countBytes, countFiles } from "../mega";
import type { AttributeLoader, Bundle, Folder, Item } from "../mega";
import { Tile } from "./Tile";
import type { Target } from "./DownloadDialog";

type Shared = {
  share: Share;
  /** Opens the download choice for a folder or bundle. */
  onDownload: (target: Target) => void;
  thumbs: AttributeLoader;
  previews: AttributeLoader;
  onOpen: (item: Item) => void;
};

/** One folder: its bundles and files as a grid, then each subfolder below
 * it, nested as deep as the share goes. The top level has no heading of its
 * own, and its loose files go last, after the folders that hold the real
 * deliverables. Small folders (raw photos, clips, audio) get small tiles in
 * a box that scrolls, so they're seen at a glance rather than studied. */
export function FolderSection({
  folder,
  path,
  ...shared
}: Shared & { folder: Folder; path: readonly string[] }) {
  const top = path.length === 0;
  const grid = <Grid folder={folder} {...shared} />;
  const loose = folder.files.length + folder.bundles.length > 0;

  return (
    <section className={top ? "get-folder get-folder--top" : "get-folder"}>
      {top ? null : (
        <Head
          path={path}
          folder={folder}
          onDownload={() =>
            shared.onDownload({
              title: folder.label,
              node: folder.node,
              files: countFiles(folder),
              bytes: countBytes(folder),
              megaUrl: megaFolderUrl(shared.share, folder.id),
            })
          }
        />
      )}
      {top ? null : grid}
      {folder.folders.map((child) => (
        <FolderSection
          key={child.id}
          folder={child}
          path={[...path, child.label]}
          {...shared}
        />
      ))}
      {top && loose ? (
        folder.folders.length ? (
          <section className="get-folder">
            <Head path={["Other files"]} folder={folder} />
            {grid}
          </section>
        ) : (
          grid
        )
      ) : null}
    </section>
  );
}

function Head({
  path,
  folder,
  onDownload,
}: {
  path: readonly string[];
  folder: Folder;
  onDownload?: () => void;
}) {
  const parts = [
    folder.files.length ? plural(folder.files.length, "file") : null,
    folder.bundles.length ? plural(folder.bundles.length, "folder") : null,
  ].filter(Boolean);
  return (
    <header className="get-folder__head">
      <h2 className="get-folder__name">
        {path.map((part, i) => (
          <span
            key={i}
            className={i < path.length - 1 ? "get-folder__parent" : undefined}
          >
            {part}
          </span>
        ))}
      </h2>
      {parts.length ? (
        <span className="get-folder__count">{parts.join(" · ")}</span>
      ) : null}
      {onDownload ? (
        <button
          type="button"
          className="get-folder__mega"
          onClick={onDownload}
          aria-label={`Download ${path[path.length - 1]}`}
          title="Download folder"
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
            <path d="M12 10.5v6M9.5 14l2.5 2.5 2.5-2.5" />
          </svg>
        </button>
      ) : null}
      {folder.note && path.length ? (
        <p className="get-folder__note">{folder.note}</p>
      ) : null}
    </header>
  );
}

function Grid({ folder, ...shared }: Shared & { folder: Folder }) {
  if (!folder.files.length && !folder.bundles.length) return null;
  const grid = (
    <div
      className={`get-grid${folder.small ? " get-grid--small" : ""}${folder.strip ? " get-grid--strip" : ""}`}
    >
      {folder.bundles.map((bundle) => (
        <BundleTile
          key={bundle.id}
          bundle={bundle}
          onOpen={() =>
            shared.onDownload({
              title: bundle.name,
              node: bundle.node,
              files: bundle.files,
              bytes: bundle.bytes,
              megaUrl: megaFolderUrl(shared.share, bundle.id),
            })
          }
        />
      ))}
      {folder.files.map((item) => (
        <Tile
          key={item.id}
          item={item}
          share={shared.share}
          thumbs={shared.thumbs}
          previews={shared.previews}
          onOpen={shared.onOpen}
        />
      ))}
    </div>
  );
  if (folder.strip) return <div className="get-strip">{grid}</div>;
  if (folder.small) return <div className="get-scroll">{grid}</div>;
  return <Fold count={folder.files.length + folder.bundles.length}>{grid}</Fold>;
}

/** Full-size galleries start about two rows tall, fading out, with a button
 * to show the rest. Galleries that already fit show no button. Tiles below
 * the fold don't load until it opens. */
function Fold({ count, children }: { count: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const node = box.current;
    if (!node || open) return;
    const measure = () => setOverflows(node.scrollHeight > node.clientHeight + 4);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, [open]);

  const close = () => {
    setOpen(false);
    box.current?.closest(".get-folder")?.scrollIntoView({ block: "start" });
  };

  return (
    <div
      className="get-fold"
      data-open={open ? "true" : "false"}
      data-fits={overflows ? "false" : "true"}
    >
      <div ref={box} className="get-fold__box">
        {children}
      </div>
      {overflows || open ? (
        <button
          type="button"
          className="get-fold__toggle"
          onClick={open ? close : () => setOpen(true)}
          aria-expanded={open}
        >
          {open ? "Show less" : `See all ${count}`}
        </button>
      ) : null}
    </div>
  );
}

function BundleTile({ bundle, onOpen }: { bundle: Bundle; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="get-tile get-tile--bundle"
      onClick={onOpen}
      aria-label={`Download ${bundle.name}`}
    >
      <span className="get-tile__type">
        <svg
          className="get-tile__icon"
          viewBox="0 0 32 32"
          width="36"
          height="36"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9a2 2 0 0 1 2-2h7l3 3h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9z" />
        </svg>
        <span className="get-tile__ext">{bundle.name}</span>
        <span className="get-tile__kind">
          {bundle.format} · {size(bundle.bytes)}
        </span>
      </span>
    </button>
  );
}

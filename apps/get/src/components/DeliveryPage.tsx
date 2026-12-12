import { useCallback, useEffect, useMemo, useState } from "react";
import type { Share } from "../link";
import { plural, size } from "../format";
import { describe, megaFolderUrl, pathFor } from "../link";
import { AttributeLoader, count, countBytes, countFiles, openDelivery } from "../mega";
import type { Delivery, Folder, Item } from "../mega";
import { streamingWorker } from "../save";
import { site } from "../site";
import { DownloadDialog } from "./DownloadDialog";
import type { Target } from "./DownloadDialog";
import { DownloadTray } from "./DownloadTray";
import { FolderSection } from "./FolderSection";
import { Help } from "./Help";
import { Nav } from "./Nav";
import { Viewer } from "./Viewer";

type State =
  | { phase: "loading" }
  | { phase: "ready"; delivery: Delivery }
  | { phase: "failed" };

/** Every file in page order: a folder's own files, then its subfolders.
 * At the top, loose files come last, as they do on the page. */
function flatten(folder: Folder, top = false): Item[] {
  const nested = folder.folders.flatMap((f) => flatten(f));
  return top ? [...nested, ...folder.files] : [...folder.files, ...nested];
}

export function DeliveryPage({ share, slug }: { share: Share; slug: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    // Get the streaming-download worker ready before anyone presses a
    // download button.
    streamingWorker();
    let live = true;
    openDelivery(share)
      .then((delivery) => {
        if (!live) return;
        setState({ phase: "ready", delivery });
        // Put the real folder name in the address bar if the link's differs.
        const canonical = pathFor(share, delivery.root.name);
        if (decodeURIComponent(slug) !== delivery.root.name) {
          history.replaceState(null, "", canonical + location.search);
        }
        document.title = `${delivery.root.name} – ${site.name}`;
      })
      .catch((error: unknown) => {
        console.warn("Could not open delivery", error);
        if (live) setState({ phase: "failed" });
      });
    return () => {
      live = false;
    };
  }, [share, slug]);

  if (state.phase === "failed")
    return (
      <>
        <Nav />
        <Broken />
      </>
    );
  if (state.phase === "loading") return <Loading />;
  return <Ready delivery={state.delivery} />;
}

function Ready({ delivery }: { delivery: Delivery }) {
  const { root, share } = delivery;
  const thumbs = useMemo(() => new AttributeLoader(delivery, 0), [delivery]);
  const previews = useMemo(() => new AttributeLoader(delivery, 1), [delivery]);
  const items = useMemo(() => flatten(root, true), [root]);
  const [open, setOpen] = useState<number | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  // "?mega" on a link makes MEGA the emphasized download for that recipient.
  const recommendMega = useMemo(
    () => new URLSearchParams(location.search).has("mega"),
    [],
  );
  const everything: Target = useMemo(
    () => ({
      title: root.name,
      heading: "Download all",
      node: root.node,
      files: countFiles(root),
      bytes: countBytes(root),
      megaUrl: megaFolderUrl(share),
    }),
    [root, share],
  );
  const onOpen = useCallback(
    (item: Item) => setOpen(items.indexOf(item)),
    [items],
  );

  const { date, title } = describe(root.name);
  const totals = count(root);
  const photos = totals.byKind.image + totals.byKind.raw;
  const meta = [
    date?.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }),
    photos ? plural(photos, "photo") : null,
    totals.byKind.video ? plural(totals.byKind.video, "video") : null,
    size(totals.bytes),
  ].filter(Boolean);

  return (
    <>
      <Nav>
        <div className="get-nav__delivery">
          <h1 className="get-nav__title">{title}</h1>
          <p className="get-nav__meta">{meta.join(" · ")}</p>
        </div>
        <a
          className="get-nav__mega"
          href={megaFolderUrl(share)}
          target="_blank"
          rel="noreferrer"
        >
          View on MEGA
        </a>
        <button
          type="button"
          className="elm-btn get-nav__all"
          onClick={() => setTarget(everything)}
        >
          Download all
        </button>
      </Nav>

      <main className="get-body elm-container">
        {/* Phones: no room in the bar, so it sits above the photos. */}
        <p className="get-quiet get-quiet--phone">
          <a href={megaFolderUrl(share)} target="_blank" rel="noreferrer">
            View on MEGA
          </a>
        </p>
        <FolderSection
          folder={root}
          path={[]}
          share={share}
          thumbs={thumbs}
          previews={previews}
          onOpen={onOpen}
          onDownload={setTarget}
        />
      </main>

      {target ? (
        <DownloadDialog
          target={target}
          pro={delivery.pro}
          recommendMega={recommendMega}
          onClose={() => setTarget(null)}
        />
      ) : null}
      <DownloadTray />

      {open !== null && items[open] ? (
        <Viewer
          items={items}
          index={open}
          share={share}
          thumbs={thumbs}
          previews={previews}
          onMove={setOpen}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function Loading() {
  return (
    <>
      <Nav>
        <div className="get-nav__delivery" aria-hidden="true">
          <span className="get-bar get-bar--title elm-skeleton" />
          <span className="get-bar elm-skeleton" />
        </div>
      </Nav>
      <div className="get-body elm-container" aria-busy="true">
        <div className="get-grid">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="get-tile elm-skeleton" />
          ))}
        </div>
      </div>
    </>
  );
}

export function Broken() {
  return (
    <Help
      heading="This link isn't working"
      lead="Check that the whole link was copied, all the way to the end."
    />
  );
}

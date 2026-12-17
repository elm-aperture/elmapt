import { useSyncExternalStore } from "react";
import { makeZip, predictLength } from "client-zip";
import type { File as MegaFile } from "megajs";
import { hidden, kindOf } from "./mega";
import type { Item } from "./mega";
import { saveStream, toWeb } from "./save";

/* Downloads run in the page: one at a time, shown in the tray at the bottom
 * of the screen. A folder downloads as one .zip, built as the files arrive
 * (stored, not compressed: photos and video are compressed already). */

export type Job = {
  readonly id: number;
  readonly label: string;
  readonly total: number;
  readonly loaded: number;
  readonly startedAt: number;
  readonly status: "running" | "done" | "failed" | "cancelled";
  /** Where to send someone if the download fails. */
  readonly megaUrl: string;
  readonly error?: string;
};

let job: Job | null = null;
let controller: AbortController | null = null;
let seed = 0;
const listeners = new Set<() => void>();

function set(next: Job | null) {
  job = next;
  for (const listener of listeners) listener();
}

export function useJob(): Job | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => job,
  );
}

/** Clears a finished job after a moment, unless another has started. */
function closeLater(id: number, ms: number) {
  setTimeout(() => {
    if (job?.id === id && job.status !== "running") set(null);
  }, ms);
}

export function cancelJob() {
  controller?.abort();
}

export function dismissJob() {
  if (job && job.status !== "running") set(null);
}

export function busy(): boolean {
  return job?.status === "running";
}

async function run(
  label: string,
  total: number,
  megaUrl: string,
  work: (progress: (loaded: number) => void, signal: AbortSignal) => Promise<void>,
) {
  if (busy()) return;
  controller = new AbortController();
  const id = ++seed;
  const start: Job = {
    id,
    label,
    total,
    loaded: 0,
    startedAt: Date.now(),
    status: "running",
    megaUrl,
  };
  set(start);
  let last = 0;
  try {
    await work((loaded) => {
      // Re-render at most a few times a second.
      const now = performance.now();
      if (now - last < 200 && loaded < total) return;
      last = now;
      if (job?.id === id) set({ ...job, loaded });
    }, controller.signal);
    if (job?.id === id) {
      set({ ...job, loaded: total, status: "done" });
      closeLater(id, 5000);
    }
  } catch (error) {
    if (job?.id !== id) return;
    const cancelled = error instanceof DOMException && error.name === "AbortError";
    set({
      ...job,
      status: cancelled ? "cancelled" : "failed",
      error: cancelled ? undefined : String(error),
    });
    // A failure stays up until closed: it has a way forward to read.
    if (cancelled) closeLater(id, 2500);
    if (!cancelled) console.warn("Download failed", error);
  }
}

/** One file, saved under its own name. */
export function downloadFile(item: Item, megaUrl: string) {
  return run(item.name, item.size, megaUrl, (progress, signal) =>
    saveStream(toWeb(item.node.download({})), item.name, item.size, progress, signal),
  );
}

type Entry = { path: string; node: MegaFile; size: number; time: number };

/** Every file under a MEGA folder, paths relative to it, clutter skipped. */
export function entriesOf(node: MegaFile, prefix = ""): Entry[] {
  const out: Entry[] = [];
  for (const child of node.children ?? []) {
    const name = child.name ?? "Untitled";
    if (hidden(name, Boolean(child.directory))) continue;
    if (child.directory) {
      out.push(...entriesOf(child, `${prefix}${name}/`));
    } else {
      out.push({
        path: `${prefix}${name}`,
        node: child,
        size: child.size ?? 0,
        time: (child.timestamp ?? 0) * 1000,
      });
    }
  }
  return out;
}

/** A whole folder as `{name}.zip`, its files under `{inside}/` (the
 * folder's real name, when the zip is named for people). */
export function downloadFolder(
  node: MegaFile,
  name: string,
  megaUrl: string,
  inside: string = name,
) {
  const entries = entriesOf(node, `${inside}/`);
  const length = Number(
    predictLength(entries.map((e) => ({ name: e.path, size: e.size }))),
  );
  return run(`${name}.zip`, length, megaUrl, (progress, signal) => {
    async function* files() {
      for (const entry of entries) {
        if (signal.aborted) return;
        yield {
          name: entry.path,
          size: entry.size,
          lastModified: new Date(entry.time || Date.now()),
          input: toWeb(entry.node.download({})),
        };
      }
    }
    return saveStream(makeZip(files(), { length }), `${name}.zip`, length, progress, signal);
  });
}

/* ---------- save to photos (phones) ---------- */

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  heic: "image/heic",
  heif: "image/heif",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
};

function mimeOf(name: string): string | undefined {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? MIME[name.slice(dot + 1).toLowerCase()] : undefined;
}

/** The photos and videos under a folder that a phone can put in its
 * camera roll. */
export function shareable(node: MegaFile): Entry[] {
  return entriesOf(node).filter((e) => {
    const kind = kindOf(e.path);
    return (kind === "image" || kind === "video") && Boolean(mimeOf(e.path));
  });
}

/** Above this the phone would have to hold too much at once. */
export const SHARE_LIMIT = 1024 ** 3;

export function canSaveToPhotos(entries: readonly Entry[]): boolean {
  if (!entries.length || typeof navigator.canShare !== "function") return false;
  const bytes = entries.reduce((n, e) => n + e.size, 0);
  if (bytes > SHARE_LIMIT) return false;
  try {
    const probe = new File([], "probe.jpg", { type: "image/jpeg" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Downloads the files into memory, ready to hand to the share sheet. */
export async function collectForShare(
  entries: readonly Entry[],
  onProgress: (loaded: number) => void,
  signal: AbortSignal,
): Promise<File[]> {
  const files: File[] = [];
  let loaded = 0;
  for (const entry of entries) {
    if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
    const reader = toWeb(entry.node.download({})).getReader();
    const parts: BlobPart[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(new Uint8Array(value));
      loaded += value.byteLength;
      onProgress(loaded);
    }
    const name = entry.path.split("/").pop() ?? entry.path;
    files.push(new File(parts, name, { type: mimeOf(name) }));
  }
  return files;
}

import { API, File as MegaFile } from "megajs";
import { cbc } from "@noble/ciphers/aes.js";
import type { Share } from "./link";
import { takenAt } from "./exif";
import { megaFolderUrl } from "./link";

/* Reading a shared MEGA folder from the browser.
 *
 * megajs lists the folder, decrypts names and keys, and downloads files
 * (including MEGA's anti-abuse hashcash challenge). It doesn't fetch the
 * thumbnails and previews MEGA stores with each image, so that part is done
 * here, following MEGA's own web client (js/crypto.js: api_getfileattr,
 * api_fareq and fa_handler.GetFA in github.com/meganz/webclient). */

export type Kind = "image" | "video" | "audio" | "raw" | "other";

/** A stored file attribute: type 0 is a 120px square thumbnail, type 1 a
 * preview of about 1000px on the long side. Both are encrypted JPEGs. */
type Attribute = { readonly cluster: string; readonly handle: string };

export type Item = {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  /** Upload time, ms since epoch. */
  readonly time: number;
  readonly kind: Kind;
  readonly thumb?: Attribute;
  readonly preview?: Attribute;
  readonly node: MegaFile;
  /** A small copy for watching in the browser, from the delivery's
   * .preview folder. Videos without one are download-only. */
  readonly stream?: MegaFile;
};

/** A folder that only makes sense whole (a DVD's VIDEO_TS, an AVCHD
 * camera's PRIVATE), shown as one tile and downloaded through MEGA. */
export type Bundle = {
  readonly id: string;
  readonly name: string;
  readonly node: MegaFile;
  readonly format: "DVD video" | "AVCHD video";
  readonly bytes: number;
  readonly files: number;
};

export type Folder = {
  readonly id: string;
  readonly name: string;
  readonly node: MegaFile;
  /** What the page calls it, e.g. "edits" shows as "Photos". */
  readonly label: string;
  readonly note?: string;
  /** A single sideways-scrolling row of small tiles. */
  readonly strip: boolean;
  /** Shown as small tiles in a scrolling box: there to be seen, not
   * studied. Everything is small except edits and export (and what's
   * inside them); subfolders inherit. */
  readonly small: boolean;
  readonly folders: readonly Folder[];
  readonly bundles: readonly Bundle[];
  readonly files: readonly Item[];
};

export type Delivery = {
  readonly share: Share;
  readonly root: Folder;
  readonly api: API;
  /** Has raw photos, clips or RAW folders: the client is presumed able to
   * use MEGA's own downloader, so it's offered as an equal choice. */
  readonly pro: boolean;
};

const EXT: Record<string, Kind> = {};
for (const e of "jpg jpeg png webp gif heic heif avif tif tiff bmp".split(" "))
  EXT[e] = "image";
for (const e of "mp4 mov m4v avi mkv mts m2ts webm wmv 3gp mpg mpeg vob".split(" "))
  EXT[e] = "video";
for (const e of "wav mp3 m4a aac flac aif aiff ogg opus wma".split(" "))
  EXT[e] = "audio";
for (const e of "cr2 cr3 nef nrw arw srf sr2 raf rw2 orf dng pef srw x3f 3fr iiq".split(" "))
  EXT[e] = "raw";

export function extension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export const kindOf = (name: string): Kind => EXT[extension(name)] ?? "other";

/** "924:0*AbCd.../925:1*EfGh..." to one attribute per type. */
function parseAttributes(fa: string | undefined): Partial<Record<0 | 1, Attribute>> {
  const out: Partial<Record<0 | 1, Attribute>> = {};
  if (!fa) return out;
  for (const part of fa.split("/")) {
    const match = /^(\d+):(\d+)\*([\w-]+)$/.exec(part);
    if (!match) continue;
    const type = Number(match[2]);
    if (type === 0 || type === 1) {
      out[type] = { cluster: match[1], handle: match[3] };
    }
  }
  return out;
}

/* Folder order, top to bottom, and how each is shown. Each entry lists
 * the names that count as it (case doesn't matter); anything else follows,
 * alphabetically, under its own name. */
const ROLES: readonly {
  readonly names: readonly string[];
  readonly label?: string;
  /** A line under the heading. */
  readonly note?: string;
  readonly small?: boolean;
  /** One row that scrolls sideways, instead of a box that scrolls down. */
  readonly strip?: boolean;
}[] = [
  { names: ["edits", "edit"], label: "Photos", small: false },
  { names: ["export", "exports"], label: "Videos", small: false },
  { names: ["audio"], small: true },
  {
    names: ["video", "videos"],
    label: "Clips",
    note: "Unedited, straight off camera",
    small: true,
    strip: true,
  },
  {
    names: ["photos", "photo"],
    label: "Raw Photos",
    note: "For use with specialized software",
    small: true,
    strip: true,
  },
  { names: ["raw", "raws"], small: true },
  { names: ["bts", "behind the scenes"], small: true },
];

/** Adjusts the top level to what the delivery holds. Without edited videos,
 * Clips needs no "unedited" note; with neither edited photos nor videos,
 * Audio follows Clips. */
function arrange(root: Folder): Folder {
  const labelOf = (f: Folder) => roleOf(f.name).role?.label;
  const has = (label: string) => root.folders.some((f) => labelOf(f) === label);
  const videos = has("Videos");
  let folders = root.folders.map((f) =>
    !videos && labelOf(f) === "Clips" ? { ...f, note: undefined } : f,
  );
  if (!videos && !has("Photos")) {
    const isAudio = (f: Folder) => f.name.trim().toLowerCase() === "audio";
    const audio = folders.filter(isAudio);
    const rest = folders.filter((f) => !isAudio(f));
    let lastClips = -1;
    rest.forEach((f, i) => {
      if (labelOf(f) === "Clips") lastClips = i;
    });
    if (audio.length && lastClips >= 0) {
      folders = [...rest.slice(0, lastClips + 1), ...audio, ...rest.slice(lastClips + 1)];
    }
  }
  return { ...root, folders };
}

function roleOf(name: string) {
  const key = name.trim().toLowerCase();
  const at = ROLES.findIndex((role) => role.names.includes(key));
  return { rank: at === -1 ? ROLES.length : at, role: ROLES[at] };
}

const BUNDLES: Record<string, Bundle["format"]> = {
  VIDEO_TS: "DVD video",
  PRIVATE: "AVCHD video",
};

/** System clutter that never shows and never counts. */
export function hidden(name: string, directory: boolean): boolean {
  if (name.startsWith(".")) return true;
  if (directory) return false;
  const ext = extension(name);
  return ext === "ini" || ext === "ico";
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

/** Where preview copies live: .preview/{path from the delivery's root}/{file
 * name with its extension}.mp4, made by scripts/previews.sh. */
const PREVIEW_DIR = ".preview";

type Streams = Map<string, MegaFile>;

function streamsOf(root: MegaFile): Streams {
  const found: Streams = new Map();
  const walk = (node: MegaFile, path: string) => {
    for (const child of node.children ?? []) {
      const name = child.name ?? "";
      if (child.directory) walk(child, `${path}${name}/`);
      else found.set(`${path}${name}`.toLowerCase(), child);
    }
  };
  const dir = root.children?.find((c) => c.directory && c.name === PREVIEW_DIR);
  if (dir) walk(dir, "");
  return found;
}

function build(
  node: MegaFile,
  attrs: Record<string, string>,
  id: string,
  streams: Streams,
  path = "",
  inheritedSmall = true,
): Folder {
  const name = node.name ?? "";
  const { role } = roleOf(name);
  const small = role?.small ?? inheritedSmall;
  const folders: Folder[] = [];
  const bundles: Bundle[] = [];
  const files: Item[] = [];
  for (const child of node.children ?? []) {
    const childName = child.name ?? "Untitled";
    if (hidden(childName, Boolean(child.directory))) continue;
    const handle = handleOf(child);
    if (child.directory) {
      const format = BUNDLES[childName];
      if (format) {
        bundles.push({ id: handle, name: childName, node: child, format, ...weigh(child) });
        continue;
      }
      const folder = build(child, attrs, handle, streams, `${path}${childName}/`, small);
      const empty =
        !folder.files.length && !folder.bundles.length && !folder.folders.length;
      if (!empty) folders.push(folder);
      continue;
    }
    const fa = parseAttributes(attrs[handle]);
    files.push({
      id: handle,
      name: childName,
      size: child.size ?? 0,
      time: (child.timestamp ?? 0) * 1000,
      kind: kindOf(childName),
      thumb: fa[0],
      preview: fa[1],
      node: child,
      stream: streams.get(`${path}${childName}.mp4`.toLowerCase()),
    });
  }
  folders.sort((a, b) => roleOf(a.name).rank - roleOf(b.name).rank || byName(a, b));
  bundles.sort(byName);
  files.sort(byName);
  return {
    id,
    name,
    node,
    label: role?.label ?? name,
    note: role?.note,
    small,
    strip: Boolean(role?.strip),
    folders,
    bundles,
    files,
  };
}

const PRO = new Set(["photos", "photo", "video", "videos", "raw", "raws"]);

function isPro(folder: Folder): boolean {
  return folder.folders.some(
    (f) => PRO.has(f.name.trim().toLowerCase()) || isPro(f),
  );
}

/** Size and file count of everything under a folder, clutter excluded. */
function weigh(node: MegaFile): { bytes: number; files: number } {
  let bytes = 0;
  let files = 0;
  for (const child of node.children ?? []) {
    if (hidden(child.name ?? "", Boolean(child.directory))) continue;
    if (child.directory) {
      const inner = weigh(child);
      bytes += inner.bytes;
      files += inner.files;
    } else {
      bytes += child.size ?? 0;
      files++;
    }
  }
  return { bytes, files };
}

/** Children of a shared folder carry [folder handle, node handle]. */
function handleOf(node: MegaFile): string {
  const id = node.downloadId as unknown;
  return Array.isArray(id) ? String(id[1]) : String(id);
}

type RawNode = { h: string; fa?: string };
type Request = Record<string, unknown>;
type Callback = (error: unknown, response?: unknown) => void;

/* One load per share. MEGA rejects a second listing of the same folder
 * while the first is in flight (ESID), which React's dev mode triggers by
 * running effects twice. A failed load is forgotten so a retry can work. */
const opening = new Map<string, Promise<Delivery>>();

export function openDelivery(share: Share): Promise<Delivery> {
  const id = share.handle + share.key;
  const cached = opening.get(id);
  if (cached) return cached;
  const promise = load(share);
  opening.set(id, promise);
  promise.catch(() => opening.delete(id));
  return promise;
}

async function load(share: Share): Promise<Delivery> {
  const api = new API(false);
  // Some browsers let page code set User-Agent, which MEGA can reject.
  (api as unknown as { userAgent: string | null }).userAgent = null;

  // megajs drops each node's file-attribute string ("fa") while listing, so
  // keep it from the raw listing response on the way through.
  const attrs: Record<string, string> = {};
  const request = api.request.bind(api) as unknown as (
    json: Request,
    cb?: Callback,
    retry?: number,
  ) => Promise<unknown>;
  (api as unknown as { request: typeof request }).request = (json, cb, retry) =>
    request(
      json,
      (error, response) => {
        const nodes = (response as { f?: RawNode[] } | undefined)?.f;
        if (!error && json.a === "f" && nodes) {
          for (const n of nodes) if (n.fa) attrs[n.h] = n.fa;
        }
        cb?.(error, response);
      },
      retry,
    );

  const folder = MegaFile.fromURL(megaFolderUrl(share), { api });
  await folder.loadAttributes();
  const built = arrange(build(folder, attrs, share.handle, streamsOf(folder)));
  // Ordering edits by date taken needs a read from MEGA; don't let a slow
  // one hold the page up for long.
  const root = await Promise.race([
    orderEditsByTaken(built),
    new Promise<Folder>((resolve) => setTimeout(() => resolve(built), DATE_WAIT)),
  ]);
  return { share, api, root, pro: isPro(root) };
}

/* ---------- thumbnails and previews ---------- */

function b64urlDecode(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A file key is 32 bytes; its AES key is the first half XOR the second. */
function aesKeyOf(key: Uint8Array): Uint8Array {
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = key[i] ^ key[i + 16];
  return out;
}

export function decryptAttribute(key: Uint8Array, data: Uint8Array): Uint8Array {
  const usable = data.subarray(0, data.length - (data.length % 16));
  return cbc(aesKeyOf(key), new Uint8Array(16), { disablePadding: true }).decrypt(
    usable,
  );
}

/** Fetches one batch of attributes that share a storage cluster: a single
 * "ufa" call for the URL, then one POST of all the 8-byte handles. Only the
 * streamed reply format (r: 1) is served; see readAttributeReply. */
async function fetchCluster(
  delivery: Delivery,
  type: 0 | 1,
  items: readonly Item[],
): Promise<Map<string, Blob>> {
  const out = new Map<string, Blob>();
  const attrOf = (item: Item) => (type === 0 ? item.thumb : item.preview)!;
  const byHandle = new Map<string, Item[]>();
  for (const item of items) {
    const h = attrOf(item).handle;
    byHandle.set(h, [...(byHandle.get(h) ?? []), item]);
  }
  const handles = [...byHandle.keys()];

  const reply = (await (delivery.api.request as unknown as (
    json: Request,
  ) => Promise<unknown>)({
    a: "ufa",
    fah: handles[0],
    ssl: 2,
    r: 1,
    _querystring: { n: delivery.share.handle },
  })) as { p?: string };
  if (!reply?.p) throw new Error("No attribute URL");

  const body = new Uint8Array(handles.length * 8);
  handles.forEach((h, i) => body.set(b64urlDecode(h), i * 8));

  const res = await fetch(`${reply.p}/${type}`, {
    method: "POST",
    body,
    referrerPolicy: "no-referrer",
  });
  if (!res.ok) throw new Error(`Attribute fetch ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  for (const { handle, data } of readAttributeReply(buf)) {
    for (const item of byHandle.get(handle) ?? []) {
      const key = item.node.key;
      if (!key) continue;
      const jpeg = decryptAttribute(key, data);
      out.set(item.id, new Blob([jpeg as BlobPart], { type: "image/jpeg" }));
    }
  }
  return out;
}

/** Splits an attribute reply: back-to-back records of [8-byte handle,
 * 4-byte little-endian length, data]. A record cut short at the end is
 * dropped. */
export function readAttributeReply(
  buf: Uint8Array,
): { handle: string; data: Uint8Array }[] {
  const out: { handle: string; data: Uint8Array }[] = [];
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let i = 0;
  while (i + 12 <= buf.length) {
    const length = view.getUint32(i + 8, true);
    const start = i + 12;
    if (start + length > buf.length) break;
    out.push({
      handle: b64urlEncode(buf.subarray(i, i + 8)),
      data: buf.subarray(start, start + length),
    });
    i = start + length;
  }
  return out;
}

/** Batches attribute requests made close together (as tiles scroll into
 * view), groups them by cluster, and hands back object URLs. */
export class AttributeLoader {
  private readonly cache = new Map<string, Promise<string | null>>();
  private queue: { item: Item; resolve: (url: string | null) => void }[] = [];
  private timer = 0;
  private readonly delivery: Delivery;
  private readonly type: 0 | 1;

  constructor(delivery: Delivery, type: 0 | 1) {
    this.delivery = delivery;
    this.type = type;
  }

  get(item: Item): Promise<string | null> {
    const attr = this.type === 0 ? item.thumb : item.preview;
    if (!attr) return Promise.resolve(null);
    const cached = this.cache.get(item.id);
    if (cached) return cached;
    const promise = new Promise<string | null>((resolve) => {
      this.queue.push({ item, resolve });
      if (!this.timer) this.timer = window.setTimeout(() => this.flush(), 40);
    });
    this.cache.set(item.id, promise);
    return promise;
  }

  private flush() {
    this.timer = 0;
    const batch = this.queue;
    this.queue = [];
    const clusters = new Map<string, typeof batch>();
    for (const entry of batch) {
      const attr = (this.type === 0 ? entry.item.thumb : entry.item.preview)!;
      clusters.set(attr.cluster, [...(clusters.get(attr.cluster) ?? []), entry]);
    }
    for (const entries of clusters.values()) {
      fetchCluster(
        this.delivery,
        this.type,
        entries.map((e) => e.item),
      )
        .then((blobs) => {
          for (const { item, resolve } of entries) {
            const blob = blobs.get(item.id);
            resolve(blob ? URL.createObjectURL(blob) : null);
          }
        })
        .catch((error: unknown) => {
          console.warn("MEGA attributes failed", error);
          for (const { item, resolve } of entries) {
            this.cache.delete(item.id);
            resolve(null);
          }
        });
    }
  }
}

/* ---------- downloads ---------- */

/** Totals for the header. A bundle counts as one video. */
export function count(folder: Folder): { files: number; bytes: number; byKind: Record<Kind, number> } {
  const byKind: Record<Kind, number> = { image: 0, video: 0, audio: 0, raw: 0, other: 0 };
  let files = 0;
  let bytes = 0;
  const walk = (f: Folder) => {
    for (const item of f.files) {
      files++;
      bytes += item.size;
      byKind[item.kind]++;
    }
    for (const bundle of f.bundles) {
      files++;
      bytes += bundle.bytes;
      byKind.video++;
    }
    f.folders.forEach(walk);
  };
  walk(folder);
  return { files, bytes, byKind };
}

/** Files and bytes under a folder, a bundle counting as its contents. */
export function countFiles(folder: Folder): number {
  return (
    folder.files.length +
    folder.bundles.reduce((n, b) => n + b.files, 0) +
    folder.folders.reduce((n, f) => n + countFiles(f), 0)
  );
}

export function countBytes(folder: Folder): number {
  return (
    folder.files.reduce((n, f) => n + f.size, 0) +
    folder.bundles.reduce((n, b) => n + b.bytes, 0) +
    folder.folders.reduce((n, f) => n + countBytes(f), 0)
  );
}

/* ---------- edits in shooting order ----------
 * Subfolders of edits (Birds, Main, Outside...) are ordered by when their
 * photos were taken, earliest first, rather than by name. MEGA doesn't know
 * when a photo was taken, so this reads the first 64 KB of three JPEGs per
 * folder (first, middle, last; where the EXIF date lives) and averages them. Folders with no
 * readable dates keep their usual order, after the dated ones. */

const DATE_WAIT = 5000;
const SAMPLE = 3;
const HEAD = 64 * 1024 - 1;
const DATED = new Set(["jpg", "jpeg", "tif", "tiff"]);

function photosIn(folder: Folder): Item[] {
  return [
    ...folder.files.filter((f) => DATED.has(extension(f.name))),
    ...folder.folders.flatMap(photosIn),
  ];
}

/** Up to `n` items spread evenly from first to last. */
function spread<T>(items: readonly T[], n: number): T[] {
  if (items.length <= n) return [...items];
  return Array.from({ length: n }, (_, i) =>
    items[Math.round((i * (items.length - 1)) / (n - 1))],
  );
}

function head(item: Item): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const parts: Uint8Array[] = [];
    const stream = item.node.download({ start: 0, end: Math.min(HEAD, item.size - 1) });
    stream.on("data", (chunk: Uint8Array) => parts.push(new Uint8Array(chunk)));
    stream.on("error", reject);
    stream.on("end", () => {
      const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.length;
      }
      resolve(out);
    });
  });
}

/** Runs `tasks` a few at a time, so MEGA isn't asked for everything at
 * once. */
async function pooled<T>(tasks: (() => Promise<T>)[], width = 8): Promise<T[]> {
  const out: T[] = new Array(tasks.length);
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const i = next++;
      out[i] = await tasks[i]();
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, tasks.length) }, worker));
  return out;
}

async function orderEditsByTaken(root: Folder): Promise<Folder> {
  const edits = root.folders.filter((f) => roleOf(f.name).rank === 0);
  if (!edits.length) return root;

  // Every subfolder to date, at any depth under edits.
  const groups: Folder[][] = [];
  const collect = (f: Folder) => {
    if (f.folders.length > 1) groups.push([...f.folders]);
    f.folders.forEach(collect);
  };
  edits.forEach(collect);
  const targets = groups.flat();
  if (!targets.length) return root;

  const samples = targets.map((f) => spread(photosIn(f), SAMPLE));
  const flat = samples.flat();
  const dates = await pooled(
    flat.map((item) => () => head(item).then(takenAt).catch(() => null)),
  );
  const byItem = new Map(flat.map((item, i) => [item, dates[i]]));
  const average = new Map<Folder, number | null>();
  targets.forEach((f, i) => {
    const known = samples[i]
      .map((item) => byItem.get(item))
      .filter((t): t is number => typeof t === "number");
    average.set(f, known.length ? known.reduce((a, b) => a + b, 0) / known.length : null);
  });

  /* Sort each level by average date (undated folders keep their order,
   * after the dated ones), then do the same inside each child. */
  const byDate = (a: Folder, b: Folder) => {
    const ta = average.get(a);
    const tb = average.get(b);
    if (typeof ta === "number" && typeof tb === "number") return ta - tb;
    if (typeof ta === "number") return -1;
    if (typeof tb === "number") return 1;
    return 0;
  };
  const reorder = (f: Folder): Folder => ({
    ...f,
    folders: [...f.folders].sort(byDate).map(reorder),
  });

  return {
    ...root,
    folders: root.folders.map((f) => (roleOf(f.name).rank === 0 ? reorder(f) : f)),
  };
}


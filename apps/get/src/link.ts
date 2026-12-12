/* Delivery links.
 *
 *   get.elmapt.com/{folder name}/{handle}{key}
 *
 * A MEGA folder link is mega.nz/folder/{handle}#{key}: an 8-character handle
 * that says which folder, and a 22-character key that decrypts it. Here the
 * two run together as one 30-character path segment. Keeping the key in the
 * path rather than after "#" is what lets the link survive Instagram, which
 * reads "#..." as a hashtag. The folder name is only there for people to
 * read; the page corrects it if it doesn't match the real folder. */

export type Share = { readonly handle: string; readonly key: string };

const HANDLE = 8;
const KEY = 22;
const B64URL = /^[\w-]+$/;

const valid = (handle: string, key: string) =>
  handle.length === HANDLE &&
  key.length === KEY &&
  B64URL.test(handle) &&
  B64URL.test(key);

/** Reads a delivery from a get.elmapt.com path. The last segment carries the
 * share; anything before it is the human-readable name. */
export function shareFromPath(
  pathname: string,
): { share: Share; slug: string } | null {
  const parts = pathname.split("/").filter(Boolean);
  const token = parts.at(-1);
  if (!token || token.length !== HANDLE + KEY) return null;
  const handle = token.slice(0, HANDLE);
  const key = token.slice(HANDLE);
  if (!valid(handle, key)) return null;
  return { share: { handle, key }, slug: parts.slice(0, -1).join("/") };
}

/** Reads a MEGA folder link, in the current (/folder/H#K) or the old
 * (#F!H!K) format. Anything after the key, such as /folder/... or
 * /file/... pointing inside the share, is ignored. */
export function shareFromMega(input: string): Share | null {
  const text = input.trim();
  const current = /\/folder\/([\w-]+)#([\w-]+)/.exec(text);
  const old = /#F!([\w-]+)!([\w-]+)/.exec(text);
  const found = current ?? old;
  if (!found) return null;
  const [, handle, key] = found;
  return valid(handle, key) ? { handle, key } : null;
}

/** The path for a delivery, from the folder's real name. */
export function pathFor(share: Share, name: string): string {
  return `/${encodeURIComponent(name)}/${share.handle}${share.key}`;
}

export function megaFolderUrl(share: Share, subfolder?: string): string {
  const base = `https://mega.nz/folder/${share.handle}#${share.key}`;
  return subfolder ? `${base}/folder/${subfolder}` : base;
}

export function megaFileUrl(share: Share, file: string): string {
  return `https://mega.nz/folder/${share.handle}#${share.key}/file/${file}`;
}

/** Splits "251207_smith_wedding" into a date and a title. Names that don't
 * follow the pattern come back as the title, unchanged. */
export function describe(name: string): { date?: Date; title: string } {
  const match = /^(\d{2})(\d{2})(\d{2})_(.+)$/.exec(name);
  if (!match) return { title: name };
  const [, yy, mm, dd, rest] = match;
  const date = new Date(2000 + Number(yy), Number(mm) - 1, Number(dd));
  if (date.getMonth() !== Number(mm) - 1) return { title: name };
  return { date, title: rest.replace(/_/g, " ") };
}

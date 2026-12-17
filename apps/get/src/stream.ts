/* Watching videos without downloading them.
 *
 * A video with a small preview copy (Item.stream, from the delivery's
 * .preview folder) plays that copy; one without plays the original, if the
 * browser can play its container.
 *
 * The <video> element points at /__stream/{id}/{name}. The service worker
 * (public/sw.js) turns each request the player makes into a byte range and
 * asks this page for it; this page reads and decrypts only that range from
 * MEGA. MEGA's encryption allows starting anywhere in a file, so seeking
 * doesn't read the earlier parts. Needs the service worker; without it,
 * videos stay download-only. */

import { extension } from "./mega";
import type { Item } from "./mega";
import { streamingWorker, toWeb } from "./save";

/** Containers browsers can play. Whether the codec inside plays (HEVC, for
 * one) depends on the browser; the viewer handles a refusal. */
const PLAYABLE = new Set(["mp4", "m4v", "mov", "webm"]);

export const playable = (item: Item) =>
  Boolean(item.stream) || PLAYABLE.has(extension(item.name));

const items = new Map<string, Item>();
let listening = false;

function listen() {
  if (listening) return;
  listening = true;
  navigator.serviceWorker.addEventListener("message", (event) => {
    const data = event.data as { type?: string; id?: string; start?: number; end?: number };
    if (data?.type !== "range") return;
    const port = event.ports[0];
    const item = data.id ? items.get(data.id) : undefined;
    if (!port) return;
    if (!item || data.start === undefined || data.end === undefined) {
      port.postMessage({ error: "unknown video" });
      return;
    }
    serve(item, data.start, data.end, port);
  });
}

function serve(item: Item, start: number, end: number, port: MessagePort) {
  const source = item.stream ?? item.node;
  const reader = toWeb(source.download({ start, end })).getReader();
  port.onmessage = async ({ data }) => {
    if (data === "cancel") {
      reader.cancel().catch(() => undefined);
      port.close();
      return;
    }
    if (data !== "pull") return;
    try {
      const { done, value } = await reader.read();
      if (done) {
        port.postMessage("end");
        port.close();
        return;
      }
      port.postMessage(value, [value.buffer]);
    } catch (error) {
      port.postMessage({ error: String(error) });
      port.close();
    }
  };
}

/** Resolves once the service worker controls this page, or false. */
async function controlled(): Promise<boolean> {
  if (!(await streamingWorker())) return false;
  if (navigator.serviceWorker.controller) return true;
  return new Promise((resolve) => {
    const done = () => resolve(Boolean(navigator.serviceWorker.controller));
    navigator.serviceWorker.addEventListener("controllerchange", done, { once: true });
    setTimeout(done, 2000);
  });
}

/** A URL the video element can play `item` from (its preview copy if it has
 * one), or null when it can't be streamed here (not a playable container,
 * or no service worker). */
export async function streamUrl(item: Item): Promise<string | null> {
  if (!playable(item) || !(await controlled())) return null;
  listen();
  items.set(item.id, item);
  const id = encodeURIComponent(item.id);
  if (item.stream) return `/__stream/${id}/preview.mp4?size=${item.stream.size ?? 0}`;
  return `/__stream/${id}/${encodeURIComponent(item.name)}?size=${item.size}`;
}

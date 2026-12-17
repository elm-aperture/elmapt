/* Streams downloads to disk, and video to the player.
 *
 * The page decrypts files from MEGA in JavaScript. Without this worker the
 * only way to save the result is to hold the whole file in memory first. With
 * it, the page hands the bytes over a MessagePort as they arrive, and this
 * worker answers a request for /__download/{id}/{name} with a streaming
 * response marked as an attachment, so the browser's own downloader writes it
 * to disk as it goes, at any size.
 *
 * Backpressure: the response stream asks for one chunk at a time ("pull"),
 * and the page reads the next chunk from MEGA only when asked. */

const pending = new Map();

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/** A response body fed by the page over `port`, one chunk per "pull". The page
 * sends chunks, then "end" or { error }; this side sends "pull" and "cancel". */
function pulled(port) {
  let wake = null;
  return new ReadableStream(
    {
      start(controller) {
        port.onmessage = ({ data: message }) => {
          if (message === "end") controller.close();
          else if (message && message.error) controller.error(new Error(message.error));
          else controller.enqueue(message);
          if (wake) {
            wake();
            wake = null;
          }
        };
      },
      pull() {
        return new Promise((resolve) => {
          wake = resolve;
          port.postMessage("pull");
        });
      },
      cancel() {
        port.postMessage("cancel");
      },
    },
    { highWaterMark: 1 },
  );
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "download") return;
  const port = event.ports[0];
  pending.set(data.id, { stream: pulled(port), name: data.name, size: data.size });
  port.postMessage("ready");
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/__stream/")) {
    event.respondWith(streamed(event, url));
    return;
  }
  if (!url.pathname.startsWith("/__download/")) return;
  const id = url.pathname.split("/")[2];
  const entry = pending.get(id);
  if (!entry) return;
  pending.delete(id);

  const headers = new Headers({
    "Content-Type": "application/octet-stream",
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(entry.name)}`,
    "X-Content-Type-Options": "nosniff",
  });
  if (entry.size) headers.set("Content-Length", String(entry.size));
  event.respondWith(new Response(entry.stream, { headers }));
});

/* Video playback: /__stream/{id}/{name}?size={bytes}
 *
 * The video player asks for byte ranges (to start, and again on every seek).
 * This worker keeps no state: it asks the page that made the request for that
 * range over a fresh MessageChannel, and the page reads and decrypts just
 * those bytes from MEGA. */

const VIDEO_TYPES = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", webm: "video/webm" };

async function streamed(event, url) {
  const [, , id, name = ""] = url.pathname.split("/");
  const size = Number(url.searchParams.get("size"));
  const client =
    (event.clientId && (await self.clients.get(event.clientId))) ||
    (await self.clients.matchAll({ type: "window" }))[0];
  if (!client || !size) return new Response(null, { status: 404 });

  const asked = /bytes=(\d*)-(\d*)/.exec(event.request.headers.get("range") || "");
  let start = 0;
  let end = size - 1;
  if (asked && asked[1]) {
    start = Number(asked[1]);
    if (asked[2]) end = Math.min(Number(asked[2]), size - 1);
  } else if (asked && asked[2]) {
    start = Math.max(0, size - Number(asked[2]));
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }

  const channel = new MessageChannel();
  const body = pulled(channel.port1);
  client.postMessage({ type: "range", id: decodeURIComponent(id), start, end }, [channel.port2]);

  const ext = decodeURIComponent(name).split(".").pop().toLowerCase();
  const headers = new Headers({
    "Content-Type": VIDEO_TYPES[ext] || "application/octet-stream",
    "Content-Length": String(end - start + 1),
    "Accept-Ranges": "bytes",
  });
  if (asked) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  return new Response(body, { status: asked ? 206 : 200, headers });
}

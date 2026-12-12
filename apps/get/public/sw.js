/* Streams downloads to disk.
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

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "download") return;
  const port = event.ports[0];
  let wake = null;

  const stream = new ReadableStream(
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

  pending.set(data.id, { stream, name: data.name, size: data.size });
  port.postMessage("ready");
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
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

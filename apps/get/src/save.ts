/* Saving a stream of bytes as a download.
 *
 * Preferred: hand the stream to the service worker (public/sw.js), which
 * serves it to the browser's downloader as it arrives, so nothing is held in
 * memory. Fallback, when there's no service worker (private windows in some
 * browsers): collect the bytes into a Blob, which is capped by memory. */

/** Above this, the memory fallback isn't attempted. */
export const MEMORY_LIMIT = 1.5 * 1024 ** 3;

let worker: Promise<ServiceWorker | null> | null = null;

export function streamingWorker(): Promise<ServiceWorker | null> {
  if (worker) return worker;
  worker = (async () => {
    if (!("serviceWorker" in navigator)) return null;
    try {
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const ready = await navigator.serviceWorker.ready;
      return ready.active;
    } catch (error) {
      console.warn("No streaming downloads", error);
      return null;
    }
  })();
  return worker;
}

export type Progress = (loaded: number) => void;

/** Saves `source` as `name`. Resolves when the last byte has been handed
 * over; rejects if the source fails or the download is cancelled. */
export async function saveStream(
  source: ReadableStream<Uint8Array>,
  name: string,
  size: number | undefined,
  onProgress: Progress,
  signal: AbortSignal,
): Promise<void> {
  const active = await streamingWorker();
  if (active) return viaWorker(active, source, name, size, onProgress, signal);
  if (size !== undefined && size > MEMORY_LIMIT) {
    throw new Error("too-large-for-memory");
  }
  return viaMemory(source, name, onProgress, signal);
}

function viaWorker(
  active: ServiceWorker,
  source: ReadableStream<Uint8Array>,
  name: string,
  size: number | undefined,
  onProgress: Progress,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const channel = new MessageChannel();
    const reader = source.getReader();
    let loaded = 0;
    let frame: HTMLIFrameElement | null = null;

    const finish = (error?: unknown) => {
      signal.removeEventListener("abort", abort);
      setTimeout(() => frame?.remove(), 60_000);
      if (error) reject(error);
      else resolve();
    };
    const abort = () => {
      reader.cancel().catch(() => undefined);
      channel.port1.postMessage({ error: "cancelled" });
      finish(new DOMException("Cancelled", "AbortError"));
    };
    signal.addEventListener("abort", abort);

    channel.port1.onmessage = async ({ data }) => {
      if (data === "ready") {
        frame = document.createElement("iframe");
        frame.hidden = true;
        frame.src = `/__download/${id}/${encodeURIComponent(name)}`;
        document.body.append(frame);
        return;
      }
      if (data === "cancel") {
        reader.cancel().catch(() => undefined);
        finish(new DOMException("Cancelled", "AbortError"));
        return;
      }
      if (data !== "pull") return;
      try {
        const { done, value } = await reader.read();
        if (done) {
          channel.port1.postMessage("end");
          finish();
          return;
        }
        // Copy: the source may hand out views into a shared buffer.
        const chunk = new Uint8Array(value);
        loaded += chunk.byteLength;
        onProgress(loaded);
        channel.port1.postMessage(chunk, [chunk.buffer]);
      } catch (error) {
        channel.port1.postMessage({ error: String(error) });
        finish(error);
      }
    };

    active.postMessage({ type: "download", id, name, size }, [channel.port2]);
  });
}

async function viaMemory(
  source: ReadableStream<Uint8Array>,
  name: string,
  onProgress: Progress,
  signal: AbortSignal,
): Promise<void> {
  const reader = source.getReader();
  const parts: BlobPart[] = [];
  let loaded = 0;
  const abort = () => reader.cancel().catch(() => undefined);
  signal.addEventListener("abort", abort);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
      if (done) break;
      parts.push(new Uint8Array(value));
      loaded += value.byteLength;
      onProgress(loaded);
    }
  } finally {
    signal.removeEventListener("abort", abort);
  }
  saveBlob(new Blob(parts), name);
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

type NodeStream = {
  on(event: "data", cb: (chunk: Uint8Array) => void): unknown;
  on(event: "end", cb: () => void): unknown;
  on(event: "error", cb: (error: unknown) => void): unknown;
  pause(): unknown;
  resume(): unknown;
  destroy?: () => unknown;
};

/** Wraps the Node-style stream megajs returns as a web ReadableStream,
 * pausing it whenever the consumer falls behind. */
export function toWeb(stream: NodeStream): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>(
    {
      start(controller) {
        stream.on("data", (chunk) => {
          controller.enqueue(new Uint8Array(chunk));
          if ((controller.desiredSize ?? 1) <= 0) stream.pause();
        });
        stream.on("end", () => controller.close());
        stream.on("error", (error) => controller.error(error));
      },
      pull() {
        stream.resume();
      },
      cancel() {
        stream.destroy?.();
      },
    },
    { highWaterMark: 8 },
  );
}

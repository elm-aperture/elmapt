/* Running time of AVCHD footage (a camera's PRIVATE folder), from its clip
 * info files: AVCHD/BDMV/CLIPINF/*.CPI. Each is a few hundred bytes and
 * holds the start and end presentation time of its clip, so the total
 * doesn't need the video itself. */

import type { File as MegaFile } from "megajs";

/** Presentation times count at 45 kHz. */
const TICKS = 45_000;

/** Seconds of video described by one clip info file (Blu-ray CLPI layout,
 * which AVCHD shares): the sum of its STC sequences' end minus start. */
export function clipSeconds(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== "HDMV") {
    throw new Error("Not a clip info file");
  }
  let at = view.getUint32(8); // SequenceInfo
  at += 4 + 1; // length, reserved
  const atcSequences = view.getUint8(at++);
  let ticks = 0;
  for (let a = 0; a < atcSequences; a++) {
    at += 4; // SPN_ATC_start
    const stcSequences = view.getUint8(at);
    at += 2; // count, offset_STC_id
    for (let s = 0; s < stcSequences; s++) {
      at += 2 + 4; // PCR_PID, SPN_STC_start
      const start = view.getUint32(at);
      const end = view.getUint32(at + 4);
      at += 8;
      ticks += (end - start) >>> 0;
    }
  }
  return ticks / TICKS;
}

/** Clip info files, skipping the camera's BACKUP copies. */
function clipInfo(node: MegaFile, path: string[] = []): MegaFile[] {
  const found: MegaFile[] = [];
  for (const child of node.children ?? []) {
    const name = (child.name ?? "").toUpperCase();
    if (child.directory) {
      if (name !== "BACKUP") found.push(...clipInfo(child, [...path, name]));
    } else if (path.at(-1) === "CLIPINF" && /\.(CPI|CLPI)$/.test(name)) {
      found.push(child);
    }
  }
  return found;
}

const running = new Map<MegaFile, Promise<number | null>>();

/** Total seconds of footage, or null when it can't be worked out. */
export function avchdSeconds(node: MegaFile): Promise<number | null> {
  let pending = running.get(node);
  if (!pending) {
    pending = total(node);
    running.set(node, pending);
  }
  return pending;
}

async function total(node: MegaFile): Promise<number | null> {
  const files = clipInfo(node);
  if (!files.length) return null;
  try {
    let seconds = 0;
    for (let i = 0; i < files.length; i += 4) {
      // A ranged read: these files are tiny, and whole-file reads would also
      // check MEGA's MAC, which a ranged read skips.
      const reads = files
        .slice(i, i + 4)
        .map((f) => f.downloadBuffer({ start: 0, end: Math.max(1, (f.size ?? 2) - 1) }));
      for (const buffer of await Promise.all(reads)) seconds += clipSeconds(buffer);
    }
    return seconds;
  } catch (error) {
    console.warn("No running time", error);
    return null;
  }
}

/** hh:mm, rounded to the minute; anything under a minute shows 00:01. */
export function clock(seconds: number): string {
  const minutes = Math.max(seconds > 0 ? 1 : 0, Math.round(seconds / 60));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

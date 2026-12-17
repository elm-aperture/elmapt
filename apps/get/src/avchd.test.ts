import { describe, expect, it } from "vitest";
import { clipSeconds, clock } from "./avchd";

/** A clip info file with the given (start, end) ticks per STC sequence. */
function cpi(sequences: [number, number][]): Uint8Array {
  const seqStart = 40;
  const bytes = new Uint8Array(seqStart + 6 + 6 + sequences.length * 14);
  const view = new DataView(bytes.buffer);
  bytes.set([..."HDMV0100"].map((c) => c.charCodeAt(0)));
  view.setUint32(8, seqStart);
  let at = seqStart + 4 + 1;
  view.setUint8(at++, 1); // one ATC sequence
  at += 4;
  view.setUint8(at, sequences.length);
  at += 2;
  for (const [start, end] of sequences) {
    view.setUint16(at, 0x1001);
    at += 2 + 4;
    view.setUint32(at, start);
    view.setUint32(at + 4, end);
    at += 8;
  }
  return bytes;
}

describe("AVCHD running time", () => {
  it("adds up a clip's sequences", () => {
    expect(clipSeconds(cpi([[45_000, 45_000 * 61]]))).toBe(60);
    expect(clipSeconds(cpi([[0, 45_000 * 30], [90_000, 90_000 + 45_000 * 30]]))).toBe(60);
  });

  it("survives the clock wrapping", () => {
    const start = 2 ** 32 - 45_000 * 10;
    expect(clipSeconds(cpi([[start, 45_000 * 20]]))).toBe(30);
  });

  it("rejects other files", () => {
    expect(() => clipSeconds(new Uint8Array(64))).toThrow();
  });

  it("formats hh:mm", () => {
    expect(clock(0)).toBe("00:00");
    expect(clock(20)).toBe("00:01");
    expect(clock(47 * 60 + 10)).toBe("00:47");
    expect(clock(3 * 3600 + 5 * 60)).toBe("03:05");
  });
});

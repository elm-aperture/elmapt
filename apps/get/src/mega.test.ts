import { cbc } from "@noble/ciphers/aes.js";
import { describe, expect, it } from "vitest";
import { b64urlEncode, decryptAttribute, hidden, kindOf, readAttributeReply } from "./mega";

/** Builds a reply the way MEGA's attribute servers send it (r: 1). */
function reply(entries: { handle: Uint8Array; data: Uint8Array }[]): Uint8Array {
  const total = entries.reduce((n, e) => n + 12 + e.data.length, 0);
  const buf = new Uint8Array(total);
  const view = new DataView(buf.buffer);
  let at = 0;
  for (const e of entries) {
    buf.set(e.handle, at);
    view.setUint32(at + 8, e.data.length, true);
    buf.set(e.data, at + 12);
    at += 12 + e.data.length;
  }
  return buf;
}

const bytes = (n: number, seed: number) =>
  Uint8Array.from({ length: n }, (_, i) => (i * 7 + seed) & 0xff);

describe("readAttributeReply", () => {
  it("splits two entries", () => {
    const a = { handle: bytes(8, 1), data: bytes(32, 2) };
    const b = { handle: bytes(8, 3), data: bytes(48, 4) };
    const parts = readAttributeReply(reply([a, b]));
    expect(parts.map((p) => p.handle)).toEqual([
      b64urlEncode(a.handle),
      b64urlEncode(b.handle),
    ]);
    expect([...parts[0].data]).toEqual([...a.data]);
    expect([...parts[1].data]).toEqual([...b.data]);
  });

  it("drops a record cut short", () => {
    const a = { handle: bytes(8, 7), data: bytes(32, 8) };
    expect(readAttributeReply(reply([a]).subarray(0, 30))).toEqual([]);
  });

  it("handles a single entry and an empty reply", () => {
    const a = { handle: bytes(8, 5), data: bytes(16, 6) };
    expect(readAttributeReply(reply([a]))).toHaveLength(1);
    expect(readAttributeReply(new Uint8Array(0))).toEqual([]);
  });
});

describe("decryptAttribute", () => {
  it("reverses AES-CBC with the folded file key", () => {
    const fileKey = bytes(32, 9);
    const aes = new Uint8Array(16);
    for (let i = 0; i < 16; i++) aes[i] = fileKey[i] ^ fileKey[i + 16];
    const plain = bytes(64, 11);
    const sealed = cbc(aes, new Uint8Array(16), { disablePadding: true }).encrypt(plain);
    expect([...decryptAttribute(fileKey, sealed)]).toEqual([...plain]);
  });
});

describe("kindOf", () => {
  it("sorts files by extension", () => {
    expect(kindOf("IMG_0001.JPG")).toBe("image");
    expect(kindOf("clip.MOV")).toBe("video");
    expect(kindOf("take.wav")).toBe("audio");
    expect(kindOf("DSC0001.CR3")).toBe("raw");
    expect(kindOf("notes.txt")).toBe("other");
  });
});

describe("hidden", () => {
  it("drops dotfiles, .ini and .ico, but keeps real files and folders", () => {
    expect(hidden(".DS_Store", false)).toBe(true);
    expect(hidden(".hidden", true)).toBe(true);
    expect(hidden("desktop.ini", false)).toBe(true);
    expect(hidden("Folder.ICO", false)).toBe(true);
    expect(hidden("IMG_0001.jpg", false)).toBe(false);
    expect(hidden("PRIVATE", true)).toBe(false);
  });
});

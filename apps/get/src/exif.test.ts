import { describe, expect, it } from "vitest";
import { takenAt } from "./exif";

/** A JPEG holding only an EXIF block, the way cameras and Lightroom write
 * it: IFD0 with DateTime and a pointer to the Exif IFD, which holds
 * DateTimeOriginal. */
function jpeg(original: string | null, modified: string, little = true): Uint8Array {
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0)).concat(0);
  const tiff: number[] = [];
  const u16 = (n: number) => (little ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const u32 = (n: number) =>
    little
      ? [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24]
      : [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  // Header, then IFD0 at 8 with two entries, then Exif IFD, then strings.
  const ifd0 = 8;
  const exifIfd = ifd0 + 2 + 2 * 12 + 4;
  const strings = exifIfd + 2 + 1 * 12 + 4;
  const modOff = strings;
  const origOff = strings + 20;
  tiff.push(...(little ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(ifd0));
  tiff.push(...u16(2));
  tiff.push(...u16(0x0132), ...u16(2), ...u32(20), ...u32(modOff));
  tiff.push(...u16(0x8769), ...u16(4), ...u32(1), ...u32(exifIfd));
  tiff.push(...u32(0));
  tiff.push(...u16(original ? 1 : 0));
  if (original) tiff.push(...u16(0x9003), ...u16(2), ...u32(20), ...u32(origOff));
  else tiff.push(...new Array(12).fill(0));
  tiff.push(...u32(0));
  tiff.push(...ascii(modified));
  tiff.push(...ascii(original ?? "0000:00:00 00:00:00"));
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const length = app1.length + 2;
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, length >> 8, length & 255, ...app1, 0xff, 0xd9]);
}

describe("takenAt", () => {
  it("prefers DateTimeOriginal over the export time", () => {
    const t = takenAt(jpeg("2026:12:07 18:24:56", "2026:12:11 00:58:52"));
    expect(new Date(t!).toISOString()).toBe("2026-12-07T18:24:56.000Z");
  });

  it("reads big-endian files too", () => {
    const t = takenAt(jpeg("2025:06:01 09:30:00", "2025:06:02 10:00:00", false));
    expect(new Date(t!).toISOString()).toBe("2025-06-01T09:30:00.000Z");
  });

  it("falls back to DateTime", () => {
    const t = takenAt(jpeg(null, "2026:12:11 00:58:52"));
    expect(new Date(t!).toISOString()).toBe("2026-12-11T00:58:52.000Z");
  });

  it("returns null for non-JPEGs", () => {
    expect(takenAt(new Uint8Array([1, 2, 3, 4]))).toBeNull();
  });
});

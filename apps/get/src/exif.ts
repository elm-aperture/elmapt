/* When a photo was taken, read from the EXIF block near the start of a JPEG.
 * Looks for DateTimeOriginal (0x9003), then DateTimeDigitized (0x9004), then
 * the plain DateTime (0x0132, often the export time) as a last resort. */

const ORIGINAL = 0x9003;
const DIGITIZED = 0x9004;
const DATETIME = 0x0132;
const EXIF_IFD = 0x8769;

/** Milliseconds for "YYYY:MM:DD HH:MM:SS", read as UTC so photos from one
 * camera compare correctly whatever the viewer's time zone. */
function parseStamp(text: string): number | null {
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(text);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number);
  const t = Date.UTC(y, mo - 1, d, h, mi, s);
  return Number.isNaN(t) || y < 1900 ? null : t;
}

export function takenAt(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;

  // Walk the JPEG segments to APP1 "Exif\0\0".
  let at = 2;
  while (at + 4 <= view.byteLength) {
    const marker = view.getUint16(at);
    if ((marker & 0xff00) !== 0xff00) return null;
    const length = view.getUint16(at + 2);
    if (
      marker === 0xffe1 &&
      at + 10 <= view.byteLength &&
      view.getUint32(at + 4) === 0x45786966 // "Exif"
    ) {
      return readTiff(view, at + 10);
    }
    if (marker === 0xffda) return null; // image data: no EXIF before it
    at += 2 + length;
  }
  return null;
}

function readTiff(view: DataView, tiff: number): number | null {
  if (tiff + 8 > view.byteLength) return null;
  const little = view.getUint16(tiff) === 0x4949;
  const u16 = (o: number) => view.getUint16(tiff + o, little);
  const u32 = (o: number) => view.getUint32(tiff + o, little);
  const inRange = (o: number, n: number) => tiff + o + n <= view.byteLength;

  /** Tag values in one IFD: ASCII strings and the Exif IFD pointer. */
  const readIfd = (offset: number) => {
    const out = new Map<number, string | number>();
    if (!inRange(offset, 2)) return out;
    const count = u16(offset);
    for (let i = 0; i < count; i++) {
      const entry = offset + 2 + i * 12;
      if (!inRange(entry, 12)) break;
      const tag = u16(entry);
      const type = u16(entry + 2);
      const n = u32(entry + 4);
      if (type === 4 || type === 13) out.set(tag, u32(entry + 8));
      else if (type === 2) {
        const where = n > 4 ? u32(entry + 8) : entry + 8;
        if (!inRange(where, n)) continue;
        let text = "";
        for (let k = 0; k < n; k++) {
          const c = view.getUint8(tiff + where + k);
          if (!c) break;
          text += String.fromCharCode(c);
        }
        out.set(tag, text);
      }
    }
    return out;
  };

  const ifd0 = readIfd(u32(4));
  const pointer = ifd0.get(EXIF_IFD);
  const exif = typeof pointer === "number" ? readIfd(pointer) : new Map();
  for (const value of [exif.get(ORIGINAL), exif.get(DIGITIZED), ifd0.get(DATETIME)]) {
    if (typeof value === "string") {
      const t = parseStamp(value);
      if (t !== null) return t;
    }
  }
  return null;
}

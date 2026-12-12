import smartcrop from "smartcrop";

/* Tile shapes and crops. Each photo gets the closest of three shapes, then
 * smartcrop picks where to centre the crop: it weighs skin tones (so faces
 * win when there are any), detail and saturation. Crops run one at a time
 * so a long gallery doesn't stall scrolling. */

export const SHAPES = { portrait: 4 / 5, square: 1, landscape: 5 / 4 } as const;

export function shapeFor(width: number, height: number): number {
  const ratio = width / height;
  if (ratio <= 0.9) return SHAPES.portrait;
  if (ratio >= 1.1) return SHAPES.landscape;
  return SHAPES.square;
}

let queue: Promise<unknown> = Promise.resolve();

/** CSS object-position for the best crop of `img` at `shape`. */
export function focusFor(img: HTMLImageElement, shape: number): Promise<string> {
  const run = async () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return "50% 50%";
    const { topCrop: c } = await smartcrop.crop(img, {
      width: Math.round(shape * 100),
      height: 100,
      minScale: 1,
    });
    const x = w > c.width ? (c.x / (w - c.width)) * 100 : 50;
    const y = h > c.height ? (c.y / (h - c.height)) * 100 : 50;
    return `${x.toFixed(1)}% ${y.toFixed(1)}%`;
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next.catch(() => "50% 50%");
}

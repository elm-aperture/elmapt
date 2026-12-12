declare module "smartcrop" {
  export type Crop = { x: number; y: number; width: number; height: number };
  export type Boost = Crop & { weight: number };
  export type Options = {
    width: number;
    height: number;
    minScale?: number;
    boost?: Boost[];
    ruleOfThirds?: boolean;
  };
  const smartcrop: {
    crop(
      image: HTMLImageElement | HTMLCanvasElement,
      options: Options,
    ): Promise<{ topCrop: Crop }>;
  };
  export default smartcrop;
}

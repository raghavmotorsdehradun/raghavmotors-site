import styleJson from '../../../lib/photo-style.json';

/** The shared look spec (src/lib/photo-style.json). Every visual number comes from here. */
export const STYLE = styleJson;
export type Style = typeof styleJson;

/** Cut-out tunables, mirrored from catalogue/imagepipe/config.py (these are not part of the look spec). */
export const CUTOUT = {
  /** The photo is downscaled to this before the cut-out. */
  workMaxSide: 1600,
  /** Border pixels at or above this on all channels count as clean white. */
  whiteThreshold: 238,
  /** Share of the border that must be white to treat the photo as a clean white studio shot. */
  whiteBorderShare: 0.92,
  minFgShare: 0.03,
  maxFgShare: 0.93,
} as const;

/** Model input side (rembg's isnet-general-use runs at 1024 x 1024). */
export const MODEL_SIDE = 1024;

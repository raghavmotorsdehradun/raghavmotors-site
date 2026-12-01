/**
 * Geometry of the home page brake assembly (BrakeFeature.astro + src/scripts/home-motion.ts).
 * Every length is a fraction of the disc diameter `d`, so the same numbers drive the static
 * frame (CSS calc with var(--d), worked out at build time) and the scroll motion (px, in JS).
 *
 *   e  explode   1 = parts pulled apart along the axle, 0 = assembled
 *   c  clamp     0 = pads resting, 1 = pads squeezed onto the disc
 *
 * The stage is a CSS 3D scene: perspective on the wrapper, the stage turned by rotateX/rotateY,
 * each part a flat layer pushed along Z. `project` repeats the browser's maths so the 2D name
 * tags can sit next to their parts without reading layout.
 */

/** Perspective distance, in d. */
export const PERSP = 4.2;

/** Z of each layer, assembled (z0) and how far it moves when fully exploded (ze). In d. */
export const LAYERS = {
  hub: { z0: -0.12, ze: -0.62 },
  back: { z0: -0.04, ze: 0 },     // disc rear plate
  vanes: { z0: 0, ze: 0 },        // cooling vanes between the plates
  front: { z0: 0.04, ze: 0 },     // disc front face (cross-drilled)
  heat: { z0: 0.042, ze: 0 },
  padIn: { z0: -0.07, ze: -0.3 },
  padOut: { z0: 0.07, ze: 0.34 },
  calBack: { z0: -0.1, ze: -0.48 },
  calFront: { z0: 0.11, ze: 0.56 },
} as const;
export type LayerName = keyof typeof LAYERS;

/** How far the pads travel towards the disc when the brake is applied, in d. */
export const CLAMP = 0.024;

export function layerZ(n: LayerName, e: number, c: number): number {
  const l = LAYERS[n];
  let z = l.z0 + l.ze * e;
  if (n === 'padIn') z += CLAMP * c;
  if (n === 'padOut') z -= CLAMP * c;
  return z;
}

/** Stage turn (deg) for an explode amount: side-on when apart, nearly face-on when together. */
export const tilt = (e: number) => ({ rx: 7 + 8 * e, ry: -22 - 38 * e });

/** Name tags: a point on each part (x, y in d from the centre) and which layer it rides on. */
export const TAGS = [
  { id: 'hub', label: 'Hub', layer: 'hub', x: -0.05, y: 0.3 },
  { id: 'disc', label: 'Disc', layer: 'front', x: -0.36, y: 0.33 },
  { id: 'pads', label: 'Pads', layer: 'padOut', x: 0.3, y: -0.22 },
  { id: 'caliper', label: 'Caliper', layer: 'calFront', x: 0.43, y: -0.4 },
] as const satisfies readonly { id: string; label: string; layer: LayerName; x: number; y: number }[];

/** Screen position (in d, from the stage centre) of a point on a layer. Mirrors CSS
 *  `perspective: PERSP*d` on the wrapper and `rotateX(rx) rotateY(ry)` on the stage. */
export function project(x: number, y: number, z: number, rxDeg: number, ryDeg: number): { x: number; y: number } {
  const ry = (ryDeg * Math.PI) / 180;
  const rx = (rxDeg * Math.PI) / 180;
  // rotateY, then rotateX (CSS applies the right-most transform to the point first)
  const x1 = x * Math.cos(ry) + z * Math.sin(ry);
  const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
  const y2 = y * Math.cos(rx) - z1 * Math.sin(rx);
  const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
  const k = PERSP / (PERSP - z2);
  return { x: x1 * k, y: y2 * k };
}

/** Explode amount used when nothing moves (no JS, reduced motion): parts apart enough to read. */
export const STATIC_E = 0.5;

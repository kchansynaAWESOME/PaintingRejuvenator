/**
 * Runs pigment models over an RGBA pixel buffer.
 *
 * Per pixel: sRGB -> LCh, ask each model for a weight, let it adjust the colour,
 * then convert back (with gamut mapping) only if something changed.
 *
 * No DOM access, so the same code runs in the Web Worker, on the main thread
 * as a fallback, and in Node tests.
 */

import { lchToRgb, rgbToLch } from './colorspace.js';

/**
 * @param {Uint8ClampedArray} src  RGBA bytes (ImageData.data layout).
 * @param {object} options
 * @param {{ model: import('./registry.js').PigmentModel, params: object }[]} options.steps
 * @param {ArrayLike<number> | null} [options.mask]
 *   Optional, one byte per pixel (0..255). Scales every model's weight, so 0 means
 *   "this pixel is not that pigment" (e.g. from an X-ray fluorescence chromium map).
 * @param {boolean} [options.outputWeights]  Also return how strongly each pixel was changed.
 * @returns {{ pixels: Uint8ClampedArray, weights: Uint8ClampedArray | null }}
 */
export function restorePixels(src, { steps, mask = null, outputWeights = false }) {
  const pixelCount = src.length >> 2;
  const out = new Uint8ClampedArray(src);
  const weights = outputWeights ? new Uint8ClampedArray(pixelCount) : null;
  if (steps.length === 0) return { pixels: out, weights };

  const px = { L: 0, C: 0, h: 0 };
  const rgb = [0, 0, 0];

  for (let i = 0; i < pixelCount; i++) {
    const m = mask ? mask[i] / 255 : 1;
    if (m === 0) continue;

    const o = i << 2;
    rgbToLch(src[o], src[o + 1], src[o + 2], px);

    let maxWeight = 0;
    for (let s = 0; s < steps.length; s++) {
      const { model, params } = steps[s];
      const w = model.weight(px, params) * m;
      if (w > 0) {
        model.apply(px, w, params);
        if (w > maxWeight) maxWeight = w;
      }
    }

    if (maxWeight > 0) {
      lchToRgb(px.L, px.C, px.h, rgb);
      out[o] = rgb[0];
      out[o + 1] = rgb[1];
      out[o + 2] = rgb[2];
      if (weights) weights[i] = Math.round(maxWeight * 255);
    }
  }

  return { pixels: out, weights };
}

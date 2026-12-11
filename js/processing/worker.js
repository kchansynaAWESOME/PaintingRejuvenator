/**
 * Web Worker: keeps the current image's pixels and re-runs the pipeline whenever
 * the UI sends new settings, so dragging a slider never blocks the page.
 *
 * Messages in:
 *   { type: 'setImage', pixels: ArrayBuffer, mask: ArrayBuffer | null }
 *   { type: 'process',  id: number, config: object, outputWeights: boolean }
 * Messages out:
 *   { type: 'result', id, pixels: ArrayBuffer, weights: ArrayBuffer | null }
 *   { type: 'error',  id, message }
 */

import { restorePixels } from '../restoration/pipeline.js';
import { buildSteps } from '../restoration/registry.js';

let source = null;
let mask = null;

self.onmessage = (event) => {
  const msg = event.data;

  if (msg.type === 'setImage') {
    source = new Uint8ClampedArray(msg.pixels);
    mask = msg.mask ? new Uint8ClampedArray(msg.mask) : null;
    return;
  }

  if (msg.type === 'process') {
    try {
      if (!source) throw new Error('No image has been set.');
      const { pixels, weights } = restorePixels(source, {
        steps: buildSteps(msg.config),
        mask,
        outputWeights: msg.outputWeights,
      });
      const transfer = weights ? [pixels.buffer, weights.buffer] : [pixels.buffer];
      self.postMessage(
        { type: 'result', id: msg.id, pixels: pixels.buffer, weights: weights?.buffer ?? null },
        transfer,
      );
    } catch (err) {
      self.postMessage({ type: 'error', id: msg.id, message: String(err?.message ?? err) });
    }
  }
};

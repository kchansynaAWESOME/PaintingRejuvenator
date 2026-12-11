/**
 * The before/after viewer: a draggable slider, side by side, or a map of
 * which pixels the model changed.
 */

const MODES = ['slider', 'side-by-side', 'weights'];
const HIGHLIGHT = [255, 0, 170]; // magenta: far from any yellow, so it reads clearly

export class CompareView {
  #root;
  #before;
  #after;
  #weights;
  #slider;
  #beforeData = null;

  constructor(root) {
    this.#root = root;
    this.#before = root.querySelector('#canvas-before');
    this.#after = root.querySelector('#canvas-after');
    this.#weights = root.querySelector('#canvas-weights');
    this.#slider = root.querySelector('#compare-slider');
    this.#slider.addEventListener('input', () => {
      root.style.setProperty('--split', `${this.#slider.value}%`);
    });
  }

  setMode(mode) {
    if (!MODES.includes(mode)) return;
    for (const m of MODES) this.#root.classList.toggle(`mode-${m}`, m === mode);
  }

  /** Shows a new original image; clears the restored view until it is ready. */
  setBefore(imageData) {
    this.#beforeData = imageData;
    for (const canvas of [this.#before, this.#after, this.#weights]) {
      canvas.width = imageData.width;
      canvas.height = imageData.height;
    }
    this.#before.getContext('2d').putImageData(imageData, 0, 0);
    this.#after.getContext('2d').putImageData(imageData, 0, 0);
    this.#root.hidden = false;
  }

  /** @param {Uint8ClampedArray} pixels RGBA, same size as the original */
  setAfter(pixels) {
    const data = this.#beforeData;
    if (!data || pixels.length !== data.data.length) return false; // stale result for another image
    this.#after.getContext('2d').putImageData(new ImageData(pixels, data.width, data.height), 0, 0);
    return true;
  }

  /** Greyed-out original with changed pixels tinted in proportion to how much they changed. */
  setWeights(weights) {
    const data = this.#beforeData;
    if (!data || !weights || weights.length !== data.width * data.height) return;
    const src = data.data;
    const out = new Uint8ClampedArray(src.length);
    for (let i = 0; i < weights.length; i++) {
      const o = i * 4;
      const grey = 0.35 * (0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2]);
      const w = weights[i] / 255;
      out[o] = grey + w * (HIGHLIGHT[0] - grey);
      out[o + 1] = grey + w * (HIGHLIGHT[1] - grey);
      out[o + 2] = grey + w * (HIGHLIGHT[2] - grey);
      out[o + 3] = 255;
    }
    this.#weights.getContext('2d').putImageData(new ImageData(out, data.width, data.height), 0, 0);
  }
}

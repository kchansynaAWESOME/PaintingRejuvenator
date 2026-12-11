/**
 * Main-thread side of the restoration worker.
 *
 * `process()` coalesces requests: while one job runs, only the newest pending
 * request is kept, and older ones resolve with `null` (callers just ignore those).
 * If module workers are unavailable, the pipeline runs on the main thread instead.
 */

import { restorePixels } from '../restoration/pipeline.js';
import { buildSteps } from '../restoration/registry.js';

export class RestorationClient {
  #worker = null;
  #source = null; // kept for the main-thread fallback
  #mask = null;
  #nextId = 1;
  #callbacks = new Map();
  #busy = false;
  #pending = null;

  constructor() {
    try {
      this.#worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      this.#worker.onmessage = (e) => this.#onMessage(e.data);
      this.#worker.onerror = (e) => {
        console.warn('Restoration worker failed; falling back to the main thread.', e.message);
        this.#worker = null;
        for (const cb of this.#callbacks.values()) cb.reject(new Error('worker failed'));
        this.#callbacks.clear();
      };
    } catch (err) {
      console.warn('Module workers unavailable; processing on the main thread.', err);
      this.#worker = null;
    }
  }

  /**
   * @param {ImageData} imageData
   * @param {Uint8ClampedArray | null} [mask] one byte per pixel
   */
  setImage(imageData, mask = null) {
    this.#source = imageData.data;
    this.#mask = mask;
    this.#worker?.postMessage({
      type: 'setImage',
      pixels: imageData.data.slice().buffer,
      mask: mask ? mask.slice().buffer : null,
    });
  }

  /**
   * @param {object} config see registry.js
   * @param {{ outputWeights?: boolean }} [options]
   * @returns {Promise<{ pixels: Uint8ClampedArray, weights: Uint8ClampedArray | null } | null>}
   */
  process(config, { outputWeights = false } = {}) {
    return new Promise((resolve, reject) => {
      this.#pending?.resolve(null);
      this.#pending = { config, outputWeights, resolve, reject };
      this.#pump();
    });
  }

  #pump() {
    if (this.#busy || !this.#pending) return;
    const job = this.#pending;
    this.#pending = null;
    this.#busy = true;
    this.#run(job)
      .catch(() => this.#runOnMainThread(job)) // e.g. the worker died mid-job
      .then(job.resolve, job.reject)
      .finally(() => {
        this.#busy = false;
        this.#pump();
      });
  }

  #run(job) {
    if (!this.#worker) return this.#runOnMainThread(job);
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      this.#callbacks.set(id, { resolve, reject });
      this.#worker.postMessage({
        type: 'process',
        id,
        config: job.config,
        outputWeights: job.outputWeights,
      });
    });
  }

  async #runOnMainThread(job) {
    if (!this.#source) throw new Error('No image has been set.');
    await new Promise((r) => setTimeout(r, 0)); // let the UI paint first
    return restorePixels(this.#source, {
      steps: buildSteps(job.config),
      mask: this.#mask,
      outputWeights: job.outputWeights,
    });
  }

  #onMessage(msg) {
    const cb = this.#callbacks.get(msg.id);
    if (!cb) return;
    this.#callbacks.delete(msg.id);
    if (msg.type === 'error') {
      cb.reject(new Error(msg.message));
      return;
    }
    cb.resolve({
      pixels: new Uint8ClampedArray(msg.pixels),
      weights: msg.weights ? new Uint8ClampedArray(msg.weights) : null,
    });
  }
}

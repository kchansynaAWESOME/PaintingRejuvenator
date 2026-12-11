/**
 * The list of pigment models the app knows about.
 *
 * To add a pigment (e.g. a faded red lake), write a module in ./models that
 * exports a PigmentModel and add it to MODELS below. The UI builds its
 * sliders from `params`, so nothing else needs to change.
 *
 * @typedef {{ L: number, C: number, h: number }} LchPixel
 *
 * @typedef {object} ParamSpec
 * @property {string} key
 * @property {string} label
 * @property {number} min
 * @property {number} max
 * @property {number} step
 * @property {number} default
 * @property {string} [unit]
 * @property {string} [help]
 *
 * @typedef {object} PigmentModel
 * @property {string} id            Stable id, used in presets and messages to the worker.
 * @property {string} name
 * @property {string} pigment
 * @property {string} description
 * @property {ParamSpec[]} params
 * @property {(px: LchPixel, params: object) => number} weight
 *   How strongly this pixel is affected, 0..1. Must be cheap: it runs on every pixel.
 * @property {(px: LchPixel, weight: number, params: object) => void} apply
 *   Mutates px toward the pigment's original colour. Only called when weight > 0.
 *
 * A "config" is what the UI edits and what gets sent to the worker:
 *   { [modelId]: { enabled: boolean, ...params } }
 */

import chromeYellow from './models/chromeYellow.js';

/** Applied in this order; a later model sees the output of an earlier one. */
export const MODELS = [chromeYellow];

export function getModel(id) {
  return MODELS.find((m) => m.id === id) ?? null;
}

export function defaultParams(model) {
  return Object.fromEntries(model.params.map((p) => [p.key, p.default]));
}

/**
 * Builds a full config from model defaults, overlaid with a painting's presets.
 * @param {object} [presets] e.g. { "chrome-yellow": { strength: 0.8 } }
 */
export function buildConfig(presets = {}) {
  const config = {};
  for (const model of MODELS) {
    config[model.id] = { enabled: true, ...defaultParams(model), ...(presets[model.id] ?? {}) };
  }
  return config;
}

/** Turns a config into the ordered list of steps the pipeline runs. */
export function buildSteps(config) {
  const steps = [];
  for (const model of MODELS) {
    const entry = config?.[model.id];
    if (!entry || entry.enabled === false) continue;
    steps.push({ model, params: { ...defaultParams(model), ...entry } });
  }
  return steps;
}

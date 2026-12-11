import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rgbToLch } from '../js/restoration/colorspace.js';
import chromeYellow from '../js/restoration/models/chromeYellow.js';
import { restorePixels } from '../js/restoration/pipeline.js';
import { buildConfig, buildSteps } from '../js/restoration/registry.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Runs the pipeline on a 1-pixel image per colour and returns the new colours. */
function restoreColors(colors, config = buildConfig(), options = {}) {
  const src = new Uint8ClampedArray(colors.flatMap((c) => [...hex(c), 255]));
  const { pixels, weights } = restorePixels(src, { steps: buildSteps(config), outputWeights: true, ...options });
  return colors.map((_, i) => ({ rgb: [...pixels.slice(i * 4, i * 4 + 3)], alpha: pixels[i * 4 + 3], weight: weights[i] }));
}

const DARKENED = ['#b9a14a', '#a48a3a', '#8c7a35', '#7d7a3a'];
const UNRELATED = ['#2d4f9e', '#d2452b', '#3a8a50', '#808080', '#ffffff', '#000000'];
const EARTH_BROWN = '#6b4a2b'; // sits at the soft edge of the hue band

const deltaE = (a, b) => {
  const [p, q] = [rgbToLch(...a), rgbToLch(...b)];
  const da = p.C * Math.cos((p.h * Math.PI) / 180) - q.C * Math.cos((q.h * Math.PI) / 180);
  const db = p.C * Math.sin((p.h * Math.PI) / 180) - q.C * Math.sin((q.h * Math.PI) / 180);
  return Math.hypot(p.L - q.L, da, db);
};

test('darkened chrome yellows get lighter and more colourful', () => {
  const results = restoreColors(DARKENED);
  DARKENED.forEach((color, i) => {
    const before = rgbToLch(...hex(color));
    const after = rgbToLch(...results[i].rgb);
    assert.ok(after.L > before.L + 5, `${color}: L ${before.L.toFixed(1)} -> ${after.L.toFixed(1)}`);
    assert.ok(after.C > before.C * 1.1, `${color}: C ${before.C.toFixed(1)} -> ${after.C.toFixed(1)}`);
    assert.ok(results[i].weight > 0);
  });
});

test('colours of other pigments are left alone', () => {
  const results = restoreColors(UNRELATED);
  UNRELATED.forEach((color, i) => {
    assert.deepEqual(results[i].rgb, hex(color), color);
    assert.equal(results[i].weight, 0, color);
  });
});

test('earth browns change only slightly', () => {
  const [result] = restoreColors([EARTH_BROWN]);
  const d = deltaE(hex(EARTH_BROWN), result.rgb);
  assert.ok(d < 6, `brown moved by deltaE ${d.toFixed(1)}`);
});

test('alpha is preserved', () => {
  const [result] = restoreColors(['#a48a3a']);
  assert.equal(result.alpha, 255);
});

test('strength 0 or a disabled model changes nothing', () => {
  const off = buildConfig({ 'chrome-yellow': { strength: 0 } });
  const disabled = buildConfig({ 'chrome-yellow': { enabled: false } });
  for (const config of [off, disabled]) {
    restoreColors(DARKENED, config).forEach((r, i) => assert.deepEqual(r.rgb, hex(DARKENED[i])));
  }
});

test('a zero mask blocks the model, a full mask does not', () => {
  const colors = ['#a48a3a', '#a48a3a'];
  const results = restoreColors(colors, buildConfig(), { mask: new Uint8Array([0, 255]) });
  assert.deepEqual(results[0].rgb, hex(colors[0]));
  assert.notDeepEqual(results[1].rgb, hex(colors[1]));
});

test('presets override model defaults', () => {
  const config = buildConfig({ 'chrome-yellow': { chromaGain: 0.1 } });
  assert.equal(config['chrome-yellow'].chromaGain, 0.1);
  const defaults = Object.fromEntries(chromeYellow.params.map((p) => [p.key, p.default]));
  assert.equal(config['chrome-yellow'].lightnessLift, defaults.lightnessLift);
});

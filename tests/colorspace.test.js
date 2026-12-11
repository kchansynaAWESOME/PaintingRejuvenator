import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hueDifference, lchToRgb, rgbToLab, rgbToLch, wrapHue } from '../js/restoration/colorspace.js';

test('known Lab values', () => {
  const white = rgbToLab(255, 255, 255);
  assert.ok(Math.abs(white[0] - 100) < 0.01);
  assert.ok(Math.abs(white[1]) < 0.01 && Math.abs(white[2]) < 0.01);

  const red = rgbToLab(255, 0, 0);
  assert.ok(Math.abs(red[0] - 53.24) < 0.05, `L was ${red[0]}`);
  assert.ok(Math.abs(red[1] - 80.09) < 0.1, `a was ${red[1]}`);
  assert.ok(Math.abs(red[2] - 67.2) < 0.1, `b was ${red[2]}`);
});

test('sRGB -> LCh -> sRGB round-trips within one step', () => {
  for (let r = 0; r <= 255; r += 15) {
    for (let g = 0; g <= 255; g += 15) {
      for (let b = 0; b <= 255; b += 15) {
        const { L, C, h } = rgbToLch(r, g, b);
        const [r2, g2, b2] = lchToRgb(L, C, h);
        assert.ok(
          Math.abs(r - r2) <= 1 && Math.abs(g - g2) <= 1 && Math.abs(b - b2) <= 1,
          `${[r, g, b]} -> ${[r2, g2, b2]}`,
        );
      }
    }
  }
});

test('out-of-gamut colours are mapped by reducing chroma, keeping hue', () => {
  const [r, g, b] = lchToRgb(85, 200, 95); // far more chroma than sRGB can show
  const back = rgbToLch(r, g, b);
  assert.ok(Math.abs(hueDifference(back.h, 95)) < 4, `hue drifted to ${back.h}`);
  assert.ok(Math.abs(back.L - 85) < 2, `lightness drifted to ${back.L}`);
});

test('hue helpers wrap around 0/360', () => {
  assert.equal(hueDifference(10, 350), 20);
  assert.equal(hueDifference(350, 10), -20);
  assert.equal(hueDifference(90, 90), 0);
  assert.equal(wrapHue(-30), 330);
  assert.equal(wrapHue(370), 10);
});

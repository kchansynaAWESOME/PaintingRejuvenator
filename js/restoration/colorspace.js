/**
 * sRGB (D65) <-> CIELAB / LCh(ab) conversions.
 *
 * Restoration happens in LCh because it separates the three things pigment
 * darkening changes: lightness (L), colourfulness / chroma (C) and hue (h, degrees).
 *
 * Everything here is pure (no DOM), so it runs in the page, in a Web Worker
 * and in Node tests alike.
 */

const WHITE_X = 0.95047;
const WHITE_Y = 1.0;
const WHITE_Z = 1.08883;
const EPSILON = 216 / 24389; // ~0.008856
const KAPPA = 24389 / 27; // ~903.3
const DEG = Math.PI / 180;

// 8-bit sRGB -> linear light, precomputed because it runs for every pixel.
const SRGB8_TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB8_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Linear light (0..1, may be out of range) -> gamma-encoded sRGB (0..1, unclamped). */
export function linearToSrgb(c) {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

function f(t) {
  return t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
}

function fInverse(t) {
  const t3 = t * t * t;
  return t3 > EPSILON ? t3 : (116 * t - 16) / KAPPA;
}

/** 8-bit sRGB -> CIELAB. Writes into and returns `out` ([L, a, b]). */
export function rgbToLab(r, g, b, out = [0, 0, 0]) {
  const rl = SRGB8_TO_LINEAR[r];
  const gl = SRGB8_TO_LINEAR[g];
  const bl = SRGB8_TO_LINEAR[b];
  const fx = f((0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / WHITE_X);
  const fy = f((0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl) / WHITE_Y);
  const fz = f((0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / WHITE_Z);
  out[0] = 116 * fy - 16;
  out[1] = 500 * (fx - fy);
  out[2] = 200 * (fy - fz);
  return out;
}

/** CIELAB -> linear-light sRGB (components may fall outside 0..1). */
export function labToLinearRgb(L, a, b, out = [0, 0, 0]) {
  const fy = (L + 16) / 116;
  const x = fInverse(fy + a / 500) * WHITE_X;
  const y = fInverse(fy) * WHITE_Y;
  const z = fInverse(fy - b / 200) * WHITE_Z;
  out[0] = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  out[1] = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
  out[2] = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
  return out;
}

/** 8-bit sRGB -> LCh. Writes into and returns `out` ({ L, C, h }, h in degrees 0..360). */
export function rgbToLch(r, g, b, out = { L: 0, C: 0, h: 0 }) {
  const lab = rgbToLab(r, g, b, scratchLab);
  out.L = lab[0];
  out.C = Math.hypot(lab[1], lab[2]);
  const h = Math.atan2(lab[2], lab[1]) / DEG;
  out.h = h < 0 ? h + 360 : h;
  return out;
}

const scratchLab = [0, 0, 0];
const scratchLinear = [0, 0, 0];
const GAMUT_TOLERANCE = 1e-4;

function inGamut(lin) {
  return (
    lin[0] >= -GAMUT_TOLERANCE && lin[0] <= 1 + GAMUT_TOLERANCE &&
    lin[1] >= -GAMUT_TOLERANCE && lin[1] <= 1 + GAMUT_TOLERANCE &&
    lin[2] >= -GAMUT_TOLERANCE && lin[2] <= 1 + GAMUT_TOLERANCE
  );
}

function toByte(linear) {
  const v = linearToSrgb(linear);
  return v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
}

/**
 * LCh -> 8-bit sRGB with simple gamut mapping: if the colour is not displayable,
 * chroma is reduced (keeping lightness and hue) until it is. Boosting a yellow's
 * chroma pushes it out of sRGB quickly, and naive clipping would skew its hue.
 */
export function lchToRgb(L, C, h, out = [0, 0, 0]) {
  const lightness = L < 0 ? 0 : L > 100 ? 100 : L;
  const chroma = C < 0 ? 0 : C;
  const cos = Math.cos(h * DEG);
  const sin = Math.sin(h * DEG);
  let lin = labToLinearRgb(lightness, chroma * cos, chroma * sin, scratchLinear);
  if (!inGamut(lin)) {
    let lo = 0;
    let hi = chroma;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      lin = labToLinearRgb(lightness, mid * cos, mid * sin, scratchLinear);
      if (inGamut(lin)) lo = mid;
      else hi = mid;
    }
    lin = labToLinearRgb(lightness, lo * cos, lo * sin, scratchLinear);
  }
  out[0] = toByte(lin[0]);
  out[1] = toByte(lin[1]);
  out[2] = toByte(lin[2]);
  return out;
}

/** Signed shortest angle from `from` to `to`, in degrees (-180..180]. */
export function hueDifference(to, from) {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  else if (d <= -180) d += 360;
  return d;
}

/** Wraps a hue into 0..360. */
export function wrapHue(h) {
  const w = h % 360;
  return w < 0 ? w + 360 : w;
}

/**
 * Chrome yellow (lead chromate, PbCrO4 / PbCr(1-x)S(x)O4) darkening.
 *
 * What happened to the paint: under light, Cr(VI) in the pigment is reduced to
 * Cr(III) compounds in a thin surface layer. The sulfate-rich "lemon" varieties
 * Van Gogh liked are the most sensitive. The surface goes darker, duller and a
 * little greener: in LCh terms L and C drop and h drifts up toward green.
 *
 * What this model does (an approximate inverse, not a chemical simulation):
 *   1. weight(): how much a pixel looks like darkened chrome yellow, 0..1, from
 *      a soft hue band, a minimum chroma and a minimum lightness.
 *   2. apply(): lifts lightness toward white, boosts chroma and pulls the hue
 *      back toward a fresh chrome yellow, scaled by that weight.
 *
 * Limitation: from RGB alone a darkened chrome yellow and a stable yellow
 * ochre can look alike, so ochres get brightened too. A per-painting mask
 * (see data/paintings.json) restricts the effect where pigment maps exist.
 *
 * Measured reference points (sRGB -> LCh, D65):
 *   darkened, olive/brown #8C7A35 .. #B9A14A  L 50-67  C 36-48  h 89-103
 *   fresh lemon / medium  #F2DC2E,  #F5B800   L 78-87  C ~80    h 83-97
 *
 * Defaults were tuned by eye on the gallery photos. In the London Sunflowers,
 * the petals sit around h 70-90 (L 45-60) and the pale background around h 93
 * (L ~79), so the band is wide enough to include the petals, and the chroma
 * gain is modest so the already-light background doesn't turn neon.
 */

import { hueDifference, wrapHue } from '../colorspace.js';
import { cosineFalloff, smoothstep } from '../math.js';

/** @type {import('../registry.js').PigmentModel} */
const chromeYellow = {
  id: 'chrome-yellow',
  name: 'Chrome yellow darkening',
  pigment: 'Lead chromate (PbCrO₄)',
  description:
    'Brightens, re-saturates and warms yellows that have darkened toward olive brown.',

  params: [
    { key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.01, default: 1,
      help: 'Overall amount of restoration.' },
    { key: 'hueCenter', label: 'Target hue band centre', unit: '°', min: 60, max: 130, step: 1, default: 88,
      help: 'Hue (LCh degrees) of the darkened yellow to look for.' },
    { key: 'hueWidth', label: 'Hue band width', unit: '°', min: 5, max: 45, step: 1, default: 28,
      help: 'How far from the centre a hue can be and still count, with a soft edge.' },
    { key: 'minChroma', label: 'Minimum chroma', min: 0, max: 40, step: 1, default: 15,
      help: 'Greys and dull browns below this chroma are left alone.' },
    { key: 'lightnessLift', label: 'Lightness lift', min: 0, max: 1, step: 0.01, default: 0.4,
      help: 'Fraction of the remaining distance to white to give back.' },
    { key: 'chromaGain', label: 'Chroma gain', min: 0, max: 1.5, step: 0.01, default: 0.5,
      help: 'Multiplies chroma by up to (1 + gain).' },
    { key: 'targetHue', label: 'Fresh pigment hue', unit: '°', min: 60, max: 110, step: 1, default: 85,
      help: 'Hue a fresh chrome yellow would have had.' },
    { key: 'huePull', label: 'Hue correction', min: 0, max: 1, step: 0.01, default: 0.4,
      help: 'How strongly hues are pulled back toward the fresh pigment hue.' },
  ],

  weight(px, p) {
    const hue = cosineFalloff(hueDifference(px.h, p.hueCenter), p.hueWidth);
    if (hue === 0) return 0;
    const chroma = smoothstep(p.minChroma * 0.5, p.minChroma, px.C);
    const lightness = smoothstep(5, 25, px.L);
    return p.strength * hue * chroma * lightness;
  },

  apply(px, w, p) {
    px.L += w * p.lightnessLift * (100 - px.L);
    px.C *= 1 + w * p.chromaGain;
    px.h = wrapHue(px.h + w * p.huePull * hueDifference(p.targetHue, px.h));
  },
};

export default chromeYellow;

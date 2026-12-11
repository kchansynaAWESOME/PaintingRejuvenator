/** Small numeric helpers shared by the pigment models. */

export function clamp(x, min, max) {
  return x < min ? min : x > max ? max : x;
}

/** Hermite smoothstep: 0 below edge0, 1 above edge1, smooth in between. */
export function smoothstep(edge0, edge1, x) {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Raised-cosine falloff: 1 at distance 0, 0 at `radius` and beyond. */
export function cosineFalloff(distance, radius) {
  if (radius <= 0) return distance === 0 ? 1 : 0;
  const d = Math.abs(distance);
  return d >= radius ? 0 : 0.5 * (1 + Math.cos((Math.PI * d) / radius));
}

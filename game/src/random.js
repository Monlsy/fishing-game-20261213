// A small seeded random number generator (splitmix32): the same seed gives the
// same game, which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function random() {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

/** Pick one entry from a weighted table [{weight, value}]; weights need not sum to 1. */
export function pickWeighted(random, table) {
  let total = 0;
  for (const entry of table) total += entry.weight;
  let roll = random() * total;
  for (const entry of table) {
    roll -= entry.weight;
    if (roll <= 0) return entry.value;
  }
  return table[table.length - 1].value;
}

/** A value in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Clamp a number into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Smoothstep interpolation between a and b. */
export function smooth(a, b, t) {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
}

/** Linear interpolation. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

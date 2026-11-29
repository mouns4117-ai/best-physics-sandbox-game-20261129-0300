// Tumbleworks — a small seeded random generator, so demo scenes and the
// starter layouts play the same way every time they are built.

/** Mulberry32: a tiny, fast seeded PRNG with a full 32-bit period. */
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

export function range(rand, min, max) {
  return min + rand() * (max - min);
}

export function jitter(rand, value, amount) {
  return value + (rand() * 2 - 1) * amount;
}

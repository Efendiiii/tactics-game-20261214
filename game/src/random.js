// ASHFALL LEGION — random.js
// One job: a small seeded RNG (mulberry32) so screenshot scenes and the
// self-test play the same every run, while real play stays unpredictable.

'use strict';

// mulberry32: tiny, fast, deterministic for a 32-bit seed. The same seed
// always deals the same rolls, so a screenshot scene replays exactly
// while a real campaign (seeded from the clock) stays unpredictable.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The game's live RNG. Seeded from the clock at boot, or from ?seed= in
// the URL so a screenshot scene replays exactly.
const RNG = {
  _fn: Math.random,
  seed(s) {
    this._fn = mulberry32(s >>> 0);
  },
  // Float in [0, 1).
  f() {
    return this._fn();
  },
  // Integer in [min, max] inclusive.
  int(min, max) {
    return min + Math.floor(this._fn() * (max - min + 1));
  },
  // Pick one element of an array.
  pick(arr) {
    return arr[Math.floor(this._fn() * arr.length)];
  },
  // True with probability p (0..1).
  chance(p) {
    return this._fn() < p;
  },
  // A shuffled copy of an array (Fisher-Yates on this RNG).
  shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this._fn() * (i + 1));
      const t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  },
};

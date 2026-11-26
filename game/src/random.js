// Ring Runner — seeded random numbers.
// One job: deterministic randomness. Gameplay never reads the wall clock or
// the built-in unseeded random, so a seed always rebuilds the same sky,
// course and weather.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, low, high) {
  return low + rng() * (high - low);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A smooth 1-D wander: returns a function that walks a value back and forth
// inside [low, high] without sudden jumps. Used for the river and the wind.
export function makeWander(rng, low, high, step) {
  let value = (low + high) / 2;
  let drift = range(rng, -step, step);
  return function wander() {
    drift += range(rng, -step * 0.4, step * 0.4);
    drift = Math.max(-step, Math.min(step, drift));
    value += drift;
    if (value < low) { value = low; drift = Math.abs(drift); }
    if (value > high) { value = high; drift = -Math.abs(drift); }
    return value;
  };
}

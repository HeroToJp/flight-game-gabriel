// Ring Runner — the world: terrain, course rings, runway and sky.
// One job: build every fixed thing the plane flies through from a seed, so
// the same seed always flies the same course. No drawing happens here.

import { makeRng, range, makeWander } from './random.js';
import { RING } from './config.js';

export const WORLD = {
  halfWidth: 900, // metres of flyable valley either side of the centreline
  courseLength: 9000,
  groundGridStep: 120,
};

export function buildWorld(seed, mission) {
  const rng = makeRng(seed);

  // The ring course wanders gently so the pilot must actually steer.
  const wanderX = makeWander(rng, -320, 320, 46);
  const wanderY = makeWander(rng, 90, Math.min(420, mission.ceiling - 60), 34);
  const rings = [];
  for (let i = 0; i < mission.rings; i++) {
    const z = 700 + i * RING.spacing;
    rings.push({
      index: i,
      x: wanderX(),
      y: wanderY(),
      z,
      radius: RING.radius,
      gold: (i + 1) % RING.goldEvery === 0,
      passed: false,
      clipped: false,
    });
  }

  // The runway waits past the last ring, on the centreline.
  const runway = {
    z: 700 + mission.rings * RING.spacing + 1200,
    x: 0,
    width: 70,
    length: 620,
  };

  // The river snakes down the valley, never under the runway.
  const river = [];
  const riverX = makeWander(rng, -620, 620, 60);
  for (let z = 0; z <= WORLD.courseLength + 2000; z += 260) {
    river.push({ x: riverX(), z });
  }

  // Two roads cross the valley at fixed points.
  const roads = [
    { z: 1500, angle: 0.35 },
    { z: 4300, angle: -0.3 },
  ];

  // Ridge silhouettes for the horizon, near and far.
  const ridges = [];
  for (let layer = 0; layer < 2; layer++) {
    const peaks = [];
    let x = -1600;
    while (x < 1600) {
      const width = range(rng, 220, 520);
      peaks.push({ x, width, height: range(rng, 60, layer === 0 ? 190 : 110) });
      x += width * 0.75;
    }
    ridges.push({ layer, peaks, parallax: layer === 0 ? 0.12 : 0.05 });
  }

  // Clouds drift above the valley.
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    clouds.push({
      x: range(rng, -1400, 1400),
      y: range(rng, 330, 560),
      z: range(rng, 300, 5200),
      size: range(rng, 40, 110),
      speed: range(rng, 2, 7),
    });
  }

  // Scattered fields and tree clumps colour the ground.
  const patches = [];
  for (let i = 0; i < 60; i++) {
    patches.push({
      x: range(rng, -WORLD.halfWidth, WORLD.halfWidth),
      z: range(rng, 200, WORLD.courseLength),
      size: range(rng, 40, 130),
      shade: rng(),
    });
  }

  return { seed, mission, rings, runway, river, roads, ridges, clouds, patches };
}

export function nextRing(world) {
  return world.rings.find((ring) => !ring.passed) ?? null;
}

export function ringsRemaining(world) {
  return world.rings.filter((ring) => !ring.passed).length;
}

// Distance from the plane to the centre of the next ring, for the HUD.
export function distanceToNextRing(world, planeZ) {
  const ring = nextRing(world);
  return ring ? Math.max(0, ring.z - planeZ) : 0;
}

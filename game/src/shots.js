// Ring Runner — deterministic screenshot stages.
// One job: given ?shot=start|play|ring|end, put the game into a fixed,
// good-looking state with no input and no wall clock, so a screenshot of
// the running game is reproducible from the seed alone.

import { MISSIONS } from './config.js';

export const SHOT_NAMES = ['start', 'play', 'ring', 'end'];

export function shotFromUrl(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot') ?? 'start';
  const seed = Number(params.get('seed') ?? 1) || 1;
  return { shot: SHOT_NAMES.includes(shot) ? shot : 'start', seed };
}

// Place the plane a fixed distance behind a ring, lined up on it, so the
// play shot always shows a target ring ahead with the HUD lit.
function lineUpOnRing(plane, world, ringIndex, gap) {
  const ring = world.rings[Math.min(ringIndex, world.rings.length - 1)];
  plane.z = ring.z - gap;
  plane.x = ring.x * 0.55;
  plane.y = ring.y + 26;
  plane.heading = Math.atan2(ring.x - plane.x, gap) * 0.5;
  plane.speed = 205;
  plane.throttle = 0.72;
  plane.fuel = 68;
  plane.timeLeft = 187;
  plane.score = ringIndex * 100;
  plane.ringsPassed = ringIndex;
  for (let i = 0; i < ringIndex; i++) world.rings[i].passed = true;
  return ring;
}

export function applyShot(shot, world, plane) {
  const mission = MISSIONS[0];
  if (shot === 'start') {
    plane.z = 0;
    plane.x = 0;
    plane.y = 150;
    plane.speed = 150;
    plane.throttle = 0.5;
    plane.fuel = mission.fuel;
    plane.timeLeft = mission.timeLimit;
    return { phase: 'title', missionIndex: 0 };
  }
  if (shot === 'play') {
    lineUpOnRing(plane, world, 2, 420);
    return { phase: 'play', missionIndex: 0 };
  }
  if (shot === 'ring') {
    // A breath before the ring: close, centred, gold ring ahead.
    const ring = lineUpOnRing(plane, world, 3, 150);
    plane.x = ring.x * 0.92;
    plane.y = ring.y + 8;
    plane.message = 'RING 4/12  +100';
    plane.messageTimer = 99;
    plane.score = 325;
    return { phase: 'play', missionIndex: 0 };
  }
  // end: a completed sortie, landed on the runway, stats on screen.
  plane.z = world.runway.z;
  plane.x = world.runway.x + 4;
  plane.y = 0;
  plane.speed = 120;
  plane.throttle = 0;
  plane.fuel = 34;
  plane.score = 1740;
  plane.ringsPassed = world.rings.length;
  for (const ring of world.rings) ring.passed = true;
  plane.landed = true;
  return { phase: 'over', missionIndex: 0 };
}

// Ring Runner — tuning, missions and shared constants.
// One job: every number the game balances on lives here, so tuning never
// means hunting through the flight model or the renderer.

export const VIEW = {
  width: 1280,
  height: 720,
  horizonY: 300,
  focal: 620,
};

export const PLANE = {
  minSpeed: 90, // knots, below this the wings stop flying
  maxSpeed: 260,
  cruiseSpeed: 180,
  climbRate: 95, // metres per second at full pitch up
  sinkRate: 48,
  rollRate: 1.4, // radians per second of bank change
  maxBank: 1.05,
  turnRate: 0.55, // heading change per second at full bank, at cruise speed
  accel: 55, // knots per second toward the throttle target
  boostSpeed: 55,
  groundLevel: 0,
  ceiling: 620,
};

export const FUEL = {
  start: 100,
  baseDrain: 0.25, // per second
  throttleDrain: 0.5, // per second at full throttle
  boostDrain: 1.2, // per second extra while boosting
  goldRingBonus: 26,
};

export const DAMAGE = {
  ringClip: 14,
  groundScrape: 100,
  ridgeHit: 100,
  hardLanding: 35,
};

export const RING = {
  radius: 34,
  goldEvery: 4, // every 4th ring is a gold refuel ring
  spacing: 520, // metres between rings along the course
  nearMissBand: 1.7, // within this multiple of the radius counts as a near miss
  passScore: 100,
  nearMissScore: 25,
  timeBonusPerSecond: 4,
};

// Three sorties with different goals. Same sky, different decisions.
export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'RING RUN',
    tagline: 'Thread all 12 rings before the tanks run dry.',
    rings: 12,
    fuel: 100,
    timeLimit: 240,
    wind: 0,
    ceiling: 620,
    difficulty: 'Warm-up',
  },
  {
    id: 'canyon-dash',
    name: 'CANYON DASH',
    tagline: 'Stay low, stay fast. Rings hug the valley floor.',
    rings: 14,
    fuel: 85,
    timeLimit: 210,
    wind: 0.25,
    ceiling: 260,
    difficulty: 'Low and fast',
  },
  {
    id: 'storm-rescue',
    name: 'STORM RESCUE',
    tagline: 'Gusts shove you sideways. Reach the runway on fumes.',
    rings: 10,
    fuel: 70,
    timeLimit: 200,
    wind: 0.7,
    ceiling: 520,
    difficulty: 'Gusting wind',
  },
];

export const SCORE = {
  landingBonus: 500,
  perfectLandingBonus: 300,
  missionCompleteBonus: 400,
};

export const KEYS = {
  pitchUp: ['ArrowUp', 'KeyI'],
  pitchDown: ['ArrowDown', 'KeyK'],
  rollLeft: ['ArrowLeft', 'KeyA'],
  rollRight: ['ArrowRight', 'KeyD'],
  throttleUp: ['KeyW', 'Equal', 'NumpadAdd'],
  throttleDown: ['KeyS', 'Minus', 'NumpadSubtract'],
  boost: ['ShiftLeft', 'ShiftRight'],
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  confirm: ['Enter', 'Space'],
};

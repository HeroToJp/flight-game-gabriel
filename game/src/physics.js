// Ring Runner — flight model and mission rules.
// One job: move the plane and decide what happens. Pure numbers in, pure
// numbers out: no canvas, no DOM, so Node can run it for checks.

import { PLANE, FUEL, DAMAGE, RING, SCORE } from './config.js';
import { axis } from './input.js';
import { nextRing, ringsRemaining } from './world.js';

export function createPlane(mission) {
  return {
    x: 0, // metres sideways from the centreline
    y: 150, // altitude in metres
    z: 0, // metres flown down the course
    heading: 0, // radians, 0 is straight down the valley
    pitch: 0, // radians, positive is nose up
    bank: 0, // radians, positive is right wing down
    speed: 150, // knots
    throttle: 0.55,
    boost: false,
    fuel: mission.fuel,
    damage: 0,
    score: 0,
    ringsPassed: 0,
    timeLeft: mission.timeLimit,
    landed: false,
    crashed: false,
    outOfTime: false,
    outOfFuel: false,
    message: '',
    messageTimer: 0,
    lastRingScore: 0,
  };
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function flash(plane, text, seconds) {
  plane.message = text;
  plane.messageTimer = seconds;
}

// One simulation step. Returns an event string when something notable
// happened this step ('ring', 'near-miss', 'clip', 'crash', 'landed',
// 'timeout', 'fuel-empty'), otherwise ''.
export function stepFlight(plane, world, held, dt) {
  if (plane.crashed || plane.landed || plane.outOfTime) return '';
  const mission = world.mission;

  // --- Controls -----------------------------------------------------------
  const pitchInput = axis(held.pitchDown, held.pitchUp);
  const rollInput = axis(held.rollLeft, held.rollRight);
  plane.pitch = clamp(plane.pitch + pitchInput * 1.5 * dt, -0.5, 0.55);
  if (pitchInput === 0) plane.pitch *= Math.max(0, 1 - 2.2 * dt);
  plane.bank = clamp(plane.bank + rollInput * PLANE.rollRate * dt, -PLANE.maxBank, PLANE.maxBank);
  if (rollInput === 0) plane.bank *= Math.max(0, 1 - 2.6 * dt);

  if (held.throttleUp) plane.throttle = clamp(plane.throttle + 0.55 * dt, 0, 1);
  if (held.throttleDown) plane.throttle = clamp(plane.throttle - 0.55 * dt, 0, 1);
  plane.boost = held.boost && plane.throttle > 0.7 && plane.fuel > 0;

  // --- Speed, climb and turn ----------------------------------------------
  const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed)
    + (plane.boost ? PLANE.boostSpeed : 0);
  plane.speed += clamp(targetSpeed - plane.speed, -PLANE.accel * dt, PLANE.accel * dt);
  plane.speed -= Math.sin(plane.pitch) * 26 * dt; // climbing bleeds speed
  plane.speed = clamp(plane.speed, 55, PLANE.maxSpeed + PLANE.boostSpeed);

  // A banked turn bites harder at low speed and gentler at high speed:
  // fast flight stays steerable instead of twitchy.
  const turnFactor = Math.max(0.45, Math.min(1.5, PLANE.cruiseSpeed / plane.speed));
  plane.heading += plane.bank * PLANE.turnRate * turnFactor * dt;
  plane.heading = clamp(plane.heading, -0.55, 0.55);
  // Wings level, the nose drifts back to the centreline on its own.
  if (Math.abs(plane.bank) < 0.12) plane.heading *= Math.max(0, 1 - 0.5 * dt);

  // Wind gusts shove the plane sideways in stormy missions.
  const gust = mission.wind * Math.sin(plane.z * 0.004) * 16;
  const forward = plane.speed * 0.51; // knots to metres per second
  plane.x += (Math.sin(plane.heading) * forward + gust) * dt;
  plane.x = clamp(plane.x, -880, 880);

  const climb = Math.sin(plane.pitch) * (plane.pitch > 0 ? PLANE.climbRate : PLANE.sinkRate);
  plane.y = clamp(plane.y + climb * dt, 0, mission.ceiling + 40);
  plane.z += forward * dt;

  // --- Fuel ----------------------------------------------------------------
  plane.fuel -= (FUEL.baseDrain + FUEL.throttleDrain * plane.throttle
    + (plane.boost ? FUEL.boostDrain : 0)) * dt;
  if (plane.fuel <= 0) {
    plane.fuel = 0;
    plane.outOfFuel = true;
    plane.throttle = 0;
    flash(plane, 'OUT OF FUEL — GLIDE TO THE RUNWAY', 3);
  }

  // --- Timer ---------------------------------------------------------------
  plane.timeLeft -= dt;
  if (plane.timeLeft <= 0) {
    plane.timeLeft = 0;
    if (ringsRemaining(world) > 0) {
      plane.outOfTime = true;
      return 'timeout';
    }
  }

  if (plane.messageTimer > 0) plane.messageTimer -= dt;

  // --- Rings ---------------------------------------------------------------
  const ring = nextRing(world);
  if (ring && plane.z >= ring.z) {
    const dx = plane.x - ring.x;
    const dy = plane.y - ring.y;
    const offset = Math.hypot(dx, dy);
    if (offset <= ring.radius) {
      ring.passed = true;
      plane.ringsPassed += 1;
      const timeBonus = Math.round(plane.timeLeft * 0.02);
      const gained = RING.passScore + timeBonus;
      plane.score += gained;
      plane.lastRingScore = gained;
      if (ring.gold) {
        plane.fuel = clamp(plane.fuel + FUEL.goldRingBonus, 0, 100);
        flash(plane, `GOLD RING +${gained}  •  FUEL +${FUEL.goldRingBonus}`, 2.5);
      } else {
        flash(plane, `RING ${plane.ringsPassed}/${world.rings.length}  +${gained}`, 2);
      }
      if (ringsRemaining(world) === 0) {
        plane.score += SCORE.missionCompleteBonus;
        flash(plane, `ALL RINGS CLEAR — LAND ON THE RUNWAY  +${SCORE.missionCompleteBonus}`, 4);
      }
      return 'ring';
    }
    if (offset <= ring.radius * RING.nearMissBand) {
      ring.passed = true;
      plane.ringsPassed += 1;
      plane.score += RING.nearMissScore;
      plane.lastRingScore = RING.nearMissScore;
      flash(plane, `NEAR MISS +${RING.nearMissScore}`, 2);
      return 'near-miss';
    }
    ring.passed = true; // flown past it: the ring is missed, not retried
    ring.clipped = offset <= ring.radius * 1.35;
    if (ring.clipped) {
      plane.damage += DAMAGE.ringClip;
      flash(plane, `RING EDGE — DAMAGE +${DAMAGE.ringClip}%`, 2);
      if (plane.damage >= 100) {
        plane.crashed = true;
        return 'crash';
      }
      return 'clip';
    }
    flash(plane, 'RING MISSED', 1.6);
  }

  // --- Ground and runway ---------------------------------------------------
  if (plane.y <= 0) {
    const runway = world.runway;
    const onRunway = plane.z >= runway.z - runway.length / 2
      && plane.z <= runway.z + runway.length / 2
      && Math.abs(plane.x - runway.x) <= runway.width / 2;
    const gentle = plane.speed < 190 && Math.abs(plane.bank) < 0.25 && Math.abs(plane.heading) < 0.2;
    if (onRunway && gentle) {
      plane.landed = true;
      plane.y = 0;
      const perfect = plane.speed < 140 && Math.abs(plane.x - runway.x) < 10;
      plane.score += SCORE.landingBonus + (perfect ? SCORE.perfectLandingBonus : 0);
      return 'landed';
    }
    if (onRunway && !gentle) {
      plane.damage += DAMAGE.hardLanding;
      if (plane.damage >= 100) {
        plane.crashed = true;
        return 'crash';
      }
      flash(plane, `HARD LANDING — DAMAGE +${DAMAGE.hardLanding}%`, 2.5);
      plane.y = 6; // bounce back up, still flying
      plane.speed *= 0.7;
      return 'clip';
    }
    // A slow, level touchdown in a field is a rough belly landing, not a
    // fireball: heavy damage and a bounce, and it can still end the sortie.
    if (plane.speed < 180 && Math.abs(plane.bank) < 0.3 && Math.abs(plane.pitch) < 0.45) {
      plane.damage += 45;
      if (plane.damage >= 100) {
        plane.crashed = true;
        return 'crash';
      }
      flash(plane, 'ROUGH FIELD LANDING — DAMAGE +45%', 2.5);
      plane.y = 8;
      plane.speed *= 0.55;
      return 'clip';
    }
    plane.crashed = true;
    plane.y = 0;
    return 'crash';
  }

  return '';
}

export function headingDegrees(plane) {
  const degrees = Math.round((plane.heading * 180) / Math.PI);
  return ((degrees % 360) + 360) % 360;
}

export function missionFinished(plane) {
  return plane.crashed || plane.landed || plane.outOfTime;
}

export function finalVerdict(plane, world) {
  if (plane.landed) return 'LANDED SAFELY';
  if (plane.crashed) return 'CRASHED';
  if (plane.outOfTime) return 'OUT OF TIME';
  if (ringsRemaining(world) === 0) return 'COURSE CLEAR';
  return 'FLIGHT OVER';
}

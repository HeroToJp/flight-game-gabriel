// Ring Runner — chase-view renderer.
// One job: paint one frame of the sky, terrain, rings, runway and plane
// from the world and the plane state. No rules, no input, only drawing.

import { VIEW, PLANE } from './config.js';
import { nextRing } from './world.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Project a world point into screen space. The camera sits behind and
// slightly above the plane, looking down the course. Returns null when the
// point is behind the camera.
export function project(plane, wx, wy, wz) {
  const camZ = plane.z - 46;
  const camY = plane.y + 14;
  const camX = plane.x - Math.sin(plane.heading) * 40;
  const dz = wz - camZ;
  if (dz < 8) return null;
  const scale = VIEW.focal / dz;
  const dx = wx - camX - Math.sin(plane.heading) * dz * 0.9;
  const dy = wy - camY;
  const cx = VIEW.width / 2;
  const horizon = VIEW.horizonY + plane.pitch * 260 + plane.bank * 30;
  return {
    x: cx + dx * scale,
    y: horizon - dy * scale,
    scale,
    dz,
  };
}

function drawSky(ctx, plane, time) {
  const horizon = VIEW.horizonY + plane.pitch * 260 + plane.bank * 30;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, '#2b5d9e');
  sky.addColorStop(0.55, '#7fb2dd');
  sky.addColorStop(1, '#cfe6f5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, horizon + 40);

  // Sun, upper right, fixed in the sky.
  const sunX = VIEW.width - 210 + Math.sin(time * 0.02) * 4;
  const sunY = 96;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
  glow.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 226, 140, 0.55)');
  glow.addColorStop(1, 'rgba(255, 226, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 95, sunY - 95, 190, 190);
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
}

function drawRidges(ctx, world, plane) {
  const horizon = VIEW.horizonY + plane.pitch * 260 + plane.bank * 30;
  for (const ridge of world.ridges) {
    const shift = -plane.heading * 320 * ridge.parallax * 10 - plane.x * ridge.parallax;
    ctx.fillStyle = ridge.layer === 0 ? '#5d7d9c' : '#8aa8c4';
    ctx.beginPath();
    ctx.moveTo(-40, horizon + 2);
    for (const peak of ridge.peaks) {
      const px = peak.x * 0.42 + VIEW.width / 2 + shift;
      ctx.lineTo(px, horizon + 2 - peak.height * (ridge.layer === 0 ? 1 : 0.7));
      ctx.lineTo(px + peak.width * 0.42, horizon + 2);
    }
    ctx.lineTo(VIEW.width + 40, horizon + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawClouds(ctx, world, plane, time) {
  for (const cloud of world.clouds) {
    const drift = ((time * cloud.speed + cloud.z) % 5200);
    const p = project(plane, cloud.x, cloud.y, plane.z + drift);
    if (!p || p.scale < 0.02) continue;
    const size = cloud.size * p.scale * 1.5;
    if (size < 4) continue;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, size, size * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - size * 0.55, p.y + size * 0.08, size * 0.6, size * 0.3, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + size * 0.55, p.y + size * 0.08, size * 0.6, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx, world, plane) {
  const horizon = VIEW.horizonY + plane.pitch * 260 + plane.bank * 30;
  const ground = ctx.createLinearGradient(0, horizon, 0, VIEW.height);
  ground.addColorStop(0, '#8a9a5b');
  ground.addColorStop(0.5, '#6f8f4e');
  ground.addColorStop(1, '#4e7038');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, VIEW.width, VIEW.height - horizon);

  // Field patches: big soft rectangles projected onto the ground plane.
  for (const patch of world.patches) {
    const p = project(plane, patch.x, 0, patch.z);
    if (!p) continue;
    const size = patch.size * p.scale * 1.6;
    if (size < 3 || p.y < horizon) continue;
    ctx.fillStyle = patch.shade > 0.66 ? 'rgba(196, 164, 90, 0.5)'
      : patch.shade > 0.33 ? 'rgba(112, 140, 74, 0.55)' : 'rgba(84, 110, 58, 0.5)';
    ctx.fillRect(p.x - size / 2, p.y - size * 0.28, size, size * 0.55);
  }

  // Ground grid: lateral lines converge on the vanishing point.
  const vanishX = VIEW.width / 2 - plane.heading * 420;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = -900; x <= 900; x += 150) {
    const near = project(plane, x, 0, plane.z + 60);
    const far = project(plane, x, 0, plane.z + 2400);
    if (!near || !far) continue;
    ctx.beginPath();
    ctx.moveTo(near.x, near.y);
    ctx.lineTo(far.x, far.y);
    ctx.stroke();
  }
  for (let z = 0; z < 2400; z += 120) {
    const left = project(plane, -900, 0, plane.z + 120 + z);
    const right = project(plane, 900, 0, plane.z + 120 + z);
    if (!left || !right) continue;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
  }
  void vanishX;

  // River: a blue band winding down the valley. Segments right under the
  // camera are skipped: at that range they would paint the whole screen.
  ctx.strokeStyle = '#4d8fc4';
  ctx.lineCap = 'round';
  for (let i = 0; i < world.river.length - 1; i++) {
    const a = project(plane, world.river[i].x, 1, world.river[i].z);
    const b = project(plane, world.river[i + 1].x, 1, world.river[i + 1].z);
    if (!a || !b || a.scale > 1.0 || b.scale > 1.0) continue;
    ctx.lineWidth = Math.max(1.5, Math.min(20, 26 * a.scale));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Roads: pale strips crossing the valley.
  for (const road of world.roads) {
    const a = project(plane, -700, 1, road.z);
    const b = project(plane, 700, 1, road.z + Math.tan(road.angle) * 1400);
    if (!a || !b) continue;
    ctx.strokeStyle = '#b8ab8d';
    ctx.lineWidth = Math.max(2, Math.min(14, 10 * a.scale));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawRunway(ctx, world, plane) {
  const runway = world.runway;
  // The near end can sit behind the camera on final approach: clamp both
  // ends to just ahead of it so the strip always reads.
  const nearZ = Math.max(runway.z - runway.length / 2, plane.z + 20);
  const farZ = Math.max(runway.z + runway.length / 2, nearZ + 40);
  const near = project(plane, runway.x, 0, nearZ);
  const far = project(plane, runway.x, 0, farZ);
  if (!near || !far) return;
  const nearHalf = (runway.width / 2) * near.scale;
  const farHalf = (runway.width / 2) * far.scale;
  ctx.fillStyle = '#3c3f45';
  ctx.beginPath();
  ctx.moveTo(near.x - nearHalf, near.y);
  ctx.lineTo(far.x - farHalf, far.y);
  ctx.lineTo(far.x + farHalf, far.y);
  ctx.lineTo(near.x + nearHalf, near.y);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes.
  ctx.strokeStyle = '#f5f5f5';
  ctx.lineWidth = Math.max(1, Math.min(5, 3 * near.scale));
  ctx.setLineDash([14, 18]);
  ctx.beginPath();
  ctx.moveTo(near.x, near.y);
  ctx.lineTo(far.x, far.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Threshold chevrons at the near end.
  ctx.fillStyle = '#f5f5f5';
  ctx.fillRect(near.x - nearHalf * 0.8, near.y - 4, nearHalf * 1.6, 4);
}

function drawRing(ctx, world, plane, ring, isNext) {
  const p = project(plane, ring.x, ring.y, ring.z);
  if (!p) return;
  const radius = ring.radius * p.scale * 1.9;
  if (radius < 2) return;
  const gold = ring.gold;
  const colour = gold ? '#ffc93c' : isNext ? '#ff5a3c' : '#7fd4ff';
  const glow = isNext ? 0.9 : 0.45;

  ctx.save();
  ctx.globalAlpha = glow;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, radius * 0.16);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, radius, radius * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = gold ? '#8a5a00' : isNext ? '#a11f0e' : '#2c6d8f';
  ctx.lineWidth = Math.max(1, radius * 0.05);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, radius, radius * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Tick marks around the ring face.
  ctx.fillStyle = colour;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const tx = p.x + Math.cos(angle) * radius;
    const ty = p.y + Math.sin(angle) * radius * 0.92;
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(1.5, radius * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (isNext) {
    // Distance label above the next ring.
    const dist = Math.max(0, Math.round(ring.z - plane.z));
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist}m`, p.x, p.y - radius - 10);
  }
}

// The plane, drawn in code: fuselage, swept wings, tail, canopy, engine
// glow. Banks with the roll input and pitches slightly with the nose.
export function drawPlane(ctx, plane, time) {
  const cx = VIEW.width / 2;
  const cy = 512 + plane.pitch * 60;
  const span = 150;
  const len = 118;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.55);

  // Shadow on the ground, shrinking as altitude grows.
  const groundP = project(plane, plane.x, 0, plane.z + 30);
  if (groundP && plane.y > 2) {
    const shrink = Math.max(0.25, 1 - plane.y / 700);
    ctx.fillStyle = `rgba(20, 30, 20, ${0.28 * shrink})`;
    ctx.beginPath();
    ctx.ellipse(groundP.x - cx, groundP.y - cy, 46 * shrink, 10 * shrink, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail fin.
  ctx.fillStyle = '#b3372e';
  ctx.beginPath();
  ctx.moveTo(-8, -len * 0.32);
  ctx.lineTo(0, -len * 0.52);
  ctx.lineTo(10, -len * 0.32);
  ctx.closePath();
  ctx.fill();

  // Main wings, swept back.
  ctx.fillStyle = '#d8d2c4';
  ctx.beginPath();
  ctx.moveTo(-span / 2, 6);
  ctx.lineTo(-14, -18);
  ctx.lineTo(14, -18);
  ctx.lineTo(span / 2, 6);
  ctx.lineTo(span / 2 - 10, 18);
  ctx.lineTo(-span / 2 + 10, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b3372e';
  ctx.fillRect(-span / 2, 4, 18, 5);
  ctx.fillRect(span / 2 - 18, 4, 18, 5);

  // Fuselage.
  const body = ctx.createLinearGradient(-10, 0, 10, 0);
  body.addColorStop(0, '#8f1f16');
  body.addColorStop(0.5, '#e8e2d2');
  body.addColorStop(1, '#8f1f16');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -len / 2);
  ctx.quadraticCurveTo(13, -len * 0.2, 11, len * 0.28);
  ctx.quadraticCurveTo(9, len / 2, 0, len / 2);
  ctx.quadraticCurveTo(-9, len / 2, -11, len * 0.28);
  ctx.quadraticCurveTo(-13, -len * 0.2, 0, -len / 2);
  ctx.fill();

  // Canopy.
  ctx.fillStyle = '#1d4e6b';
  ctx.beginPath();
  ctx.ellipse(0, -len * 0.16, 7, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-2, -len * 0.2, 2.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose stripe and engine glow.
  ctx.fillStyle = '#b3372e';
  ctx.fillRect(-2.5, len * 0.18, 5, 22);
  if (plane.throttle > 0.15) {
    const flicker = 0.6 + 0.2 * Math.sin(time * 31);
    ctx.fillStyle = `rgba(255, 170, 60, ${flicker})`;
    ctx.beginPath();
    ctx.moveTo(-6, len / 2);
    ctx.lineTo(0, len / 2 + 16 + plane.throttle * 14);
    ctx.lineTo(6, len / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderFrame(ctx, world, plane, time, phase) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  // The whole scene rolls a touch with the bank: the camera never fights
  // the pilot, it leans with them.
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.rotate(-plane.bank * 0.06);
  ctx.translate(-VIEW.width / 2, -VIEW.height / 2);

  drawSky(ctx, plane, time);
  drawRidges(ctx, world, plane);
  drawGround(ctx, world, plane);
  drawRunway(ctx, world, plane);

  // Rings, far to near so near rings paint over far ones.
  const upcoming = nextRing(world);
  const sorted = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    if (ring.passed) continue;
    if (ring.z < plane.z - 60) continue;
    drawRing(ctx, world, plane, ring, ring === upcoming);
  }

  drawClouds(ctx, world, plane, time);
  ctx.restore();

  if (phase !== 'start') drawPlane(ctx, plane, time);
  if (phase === 'start') drawPlane(ctx, { ...plane, pitch: 0, bank: 0, throttle: 0.4 }, time);

  // Speed streaks at high throttle.
  if (plane.speed > 240 && phase === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const sx = ((i * 211 + time * 900) % 1280);
      const sy = 120 + ((i * 97) % 420);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 40 - plane.speed * 0.12, sy + 6);
      ctx.stroke();
    }
  }
}

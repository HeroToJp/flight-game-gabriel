// Ring Runner — heads-up display and screens.
// One job: every number, gauge and message the pilot reads, plus the title,
// pause and end screens. It only draws; it never changes game state.

import { VIEW, MISSIONS } from './config.js';
import { headingDegrees, finalVerdict } from './physics.js';
import { nextRing, distanceToNextRing } from './world.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 18, 28, 0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, colour, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, fraction)), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h - 4);
}

function compassStrip(ctx, headingDeg) {
  const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.save();
  ctx.beginPath();
  ctx.rect(430, 14, 420, 30);
  ctx.clip();
  for (let deg = 0; deg < 360; deg += 15) {
    let rel = deg - headingDeg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    const x = 640 + rel * 3.2;
    if (x < 420 || x > 860) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, deg % 45 === 0 ? 30 : 25);
    ctx.stroke();
    if (deg % 45 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[(deg / 45) % 8], x, 42);
    }
  }
  ctx.restore();
  // Centre caret.
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  ctx.moveTo(640, 14);
  ctx.lineTo(634, 6);
  ctx.lineTo(646, 6);
  ctx.closePath();
  ctx.fill();
}

export function drawHud(ctx, world, plane) {
  const headingDeg = headingDegrees(plane);
  ctx.textBaseline = 'alphabetic';

  // Top instrument bar.
  panel(ctx, 14, 10, 330, 58);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ALTITUDE', 26, 28);
  ctx.fillText('SPEED', 136, 28);
  ctx.fillText('HEADING', 236, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${Math.round(plane.y)}m`, 26, 56);
  ctx.fillText(`${Math.round(plane.speed)}`, 136, 56);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('kt', 196, 56);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${String(headingDeg).padStart(3, '0')}°`, 236, 56);

  compassStrip(ctx, headingDeg);

  // Score, rings, timer — top right.
  panel(ctx, 936, 10, 330, 58);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SCORE', 950, 28);
  ctx.fillText('RINGS', 1070, 28);
  ctx.fillText('TIME', 1180, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${plane.score}`, 950, 56);
  ctx.fillText(`${plane.ringsPassed}/${world.rings.length}`, 1070, 56);
  const mins = Math.floor(plane.timeLeft / 60);
  const secs = Math.floor(plane.timeLeft % 60);
  ctx.fillStyle = plane.timeLeft < 30 ? '#ff7a5c' : '#ffffff';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, 1180, 56);

  // Fuel and damage, bottom left.
  bar(ctx, 20, 648, 220, 18, plane.fuel / 100,
    plane.fuel < 25 ? '#ff5a3c' : '#ffc93c', `FUEL ${Math.round(plane.fuel)}%`);
  bar(ctx, 20, 672, 220, 18, 1 - plane.damage / 100,
    plane.damage > 60 ? '#ff5a3c' : '#7fd4ff', `HULL ${Math.round(100 - plane.damage)}%`);

  // Throttle, bottom right.
  bar(ctx, 1040, 648, 220, 18, plane.throttle,
    plane.boost ? '#ff9a3c' : '#9fd4ff', plane.boost ? 'BOOST' : `THROTTLE ${Math.round(plane.throttle * 100)}%`);

  // Next-ring callout.
  const ring = nextRing(world);
  if (ring) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const dist = Math.round(distanceToNextRing(world, plane.z));
    ctx.fillText(
      ring.gold ? `NEXT: GOLD RING — ${dist}m (refuel)` : `NEXT RING — ${dist}m`,
      640, 700,
    );
  } else if (!plane.landed) {
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const runwayDist = Math.max(0, Math.round(world.runway.z - plane.z));
    ctx.fillText(`ALL RINGS CLEAR — RUNWAY ${runwayDist}m — DESCEND GENTLY`, 640, 700);
  }

  // Centre flash message.
  if (plane.messageTimer > 0 && plane.message) {
    ctx.fillStyle = 'rgba(8, 18, 28, 0.6)';
    const w = ctx.measureText(plane.message).width + 36;
    ctx.beginPath();
    ctx.roundRect(640 - w / 2, 96, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(plane.message, 640, 119);
  }

  // Low-fuel warning.
  if (plane.fuel < 20 && !plane.landed && !plane.crashed) {
    ctx.fillStyle = plane.timeLeft % 1 < 0.5 ? '#ff5a3c' : '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', 640, 160);
  }
}

function centred(ctx, text, y, font, colour) {
  ctx.fillStyle = colour;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, y);
}

export function drawTitle(ctx, world, plane, selectedMission) {
  ctx.fillStyle = 'rgba(6, 14, 24, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centred(ctx, 'RING RUNNER', 190, 'bold 84px system-ui, sans-serif', '#ffffff');
  centred(ctx, 'Chase-view arcade flying — thread the rings, mind the fuel, land it.',
    232, '20px system-ui, sans-serif', '#cfe6f5');
  centred(ctx, `MISSION ${selectedMission + 1} OF ${MISSIONS.length} — press 1, 2 or 3 to choose`,
    300, 'bold 16px system-ui, sans-serif', '#ffc93c');

  MISSIONS.forEach((mission, i) => {
    const y = 340 + i * 74;
    const active = i === selectedMission;
    ctx.fillStyle = active ? 'rgba(255, 201, 60, 0.92)' : 'rgba(8, 18, 28, 0.66)';
    ctx.beginPath();
    ctx.roundRect(340, y, 600, 58, 10);
    ctx.fill();
    ctx.fillStyle = active ? '#1a1a1a' : '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${mission.name}`, 360, y + 25);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = active ? '#3a2a00' : '#cfe6f5';
    ctx.fillText(`${mission.tagline}  •  ${mission.rings} rings  •  ${mission.difficulty}`, 360, y + 46);
  });

  centred(ctx, 'Arrows / A D steer  •  W / S throttle  •  SHIFT boost  •  P pause',
    596, '16px system-ui, sans-serif', '#ffffff');
  centred(ctx, 'Press ENTER or click to fly', 630, 'bold 18px system-ui, sans-serif', '#ffc93c');
  void world;
  void plane;
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 14, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centred(ctx, 'PAUSED', 330, 'bold 64px system-ui, sans-serif', '#ffffff');
  centred(ctx, 'P to resume  •  R to restart  •  ENTER to fly again', 380,
    '18px system-ui, sans-serif', '#cfe6f5');
}

export function drawEnd(ctx, world, plane) {
  ctx.fillStyle = 'rgba(6, 14, 24, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const verdict = finalVerdict(plane, world);
  const colour = plane.landed ? '#7ddc8a' : '#ff7a5c';
  centred(ctx, verdict, 240, 'bold 64px system-ui, sans-serif', colour);
  centred(ctx, `${world.mission.name}  •  Rings ${plane.ringsPassed}/${world.rings.length}`
    + `  •  Score ${plane.score}  •  Fuel ${Math.round(plane.fuel)}% left`,
    292, '20px system-ui, sans-serif', '#ffffff');
  const best = plane.landed
    ? 'Clean landing. The valley applauds — fly another sortie.'
    : plane.crashed
      ? 'The valley wins this one. Ease off the throttle and watch the rings.'
      : 'The clock beat you. Fly faster lines and grab the gold rings.';
  centred(ctx, best, 330, '17px system-ui, sans-serif', '#cfe6f5');
  centred(ctx, 'Press R or ENTER to fly again', 400, 'bold 18px system-ui, sans-serif', '#ffc93c');
}

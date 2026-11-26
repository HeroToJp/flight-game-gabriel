// Ring Runner — game loop and screen flow.
// One job: own the canvas, the clock and the phase machine (title, flying,
// paused, over). It wires input, physics, rendering and HUD together and
// nothing else: the rules live in physics.js, the pictures in render.js.

import { VIEW, MISSIONS, KEYS } from './config.js';
import { createInput } from './input.js';
import { buildWorld } from './world.js';
import { createPlane, stepFlight, missionFinished } from './physics.js';
import { renderFrame } from './render.js';
import { drawHud, drawTitle, drawPaused, drawEnd } from './hud.js';
import { shotFromUrl, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = createInput();
input.attach(window);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function startMission(game, missionIndex) {
  game.missionIndex = missionIndex;
  game.world = buildWorld(game.seed, MISSIONS[missionIndex]);
  game.plane = createPlane(MISSIONS[missionIndex]);
  game.phase = 'play';
  announce(`${MISSIONS[missionIndex].name}: fly through ${MISSIONS[missionIndex].rings} rings, then land.`);
}

function restart(game) {
  startMission(game, game.missionIndex);
}

const { shot, seed } = shotFromUrl(window.location.search);
const game = {
  seed,
  missionIndex: 0,
  world: buildWorld(seed, MISSIONS[0]),
  plane: createPlane(MISSIONS[0]),
  phase: 'title',
  time: 0,
};

// A ?shot= URL freezes the game into a staged state for screenshots. No
// input, no clock: the same seed always renders the same frame.
const frozenShot = new URLSearchParams(window.location.search).has('shot');
if (frozenShot) {
  const staged = applyShot(shot, game.world, game.plane);
  game.phase = staged.phase;
}

// Mouse and touch: click to fly, click again to restart after a sortie.
canvas.addEventListener('pointerdown', () => {
  if (game.phase === 'title' || game.phase === 'over') restart(game);
});

let lastNow = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  // Frozen screenshot mode: render the staged state once, identically,
  // every frame. Nothing moves, nothing ticks.
  if (frozenShot) {
    if (game.phase === 'title') {
      renderFrame(ctx, game.world, game.plane, 1.2, 'start');
      drawTitle(ctx, game.world, game.plane, game.missionIndex);
    } else if (game.phase === 'play') {
      renderFrame(ctx, game.world, game.plane, 1.2, 'play');
      drawHud(ctx, game.world, game.plane);
    } else {
      renderFrame(ctx, game.world, game.plane, 1.2, 'over');
      drawEnd(ctx, game.world, game.plane);
    }
    requestAnimationFrame(frame);
    return;
  }

  game.time += dt;

  // Title screen: mission keys pick a sortie, Enter flies it.
  if (game.phase === 'title') {
    if (input.wasPressed('Digit1')) game.missionIndex = 0;
    if (input.wasPressed('Digit2')) game.missionIndex = 1;
    if (input.wasPressed('Digit3')) game.missionIndex = 2;
    if (KEYS.confirm.some((code) => input.wasPressed(code))) restart(game);
    game.plane.z += game.plane.speed * 0.5 * dt; // gentle fly-by behind the title
    renderFrame(ctx, game.world, game.plane, game.time, 'start');
    drawTitle(ctx, game.world, game.plane, game.missionIndex);
  } else if (game.phase === 'play') {
    if (KEYS.pause.some((code) => input.wasPressed(code))) {
      game.phase = 'paused';
    } else if (KEYS.restart.some((code) => input.wasPressed(code))) {
      restart(game);
    } else {
      const event = stepFlight(game.plane, game.world, input.held, dt);
      if (event === 'crash') announce('Crashed. Press R to fly again.');
      if (event === 'landed') announce(`Landed safely. Score ${game.plane.score}.`);
      if (event === 'timeout') announce('Out of time.');
      if (missionFinished(game.plane)) game.phase = 'over';
    }
    renderFrame(ctx, game.world, game.plane, game.time, 'play');
    drawHud(ctx, game.world, game.plane);
  } else if (game.phase === 'paused') {
    renderFrame(ctx, game.world, game.plane, game.time, 'play');
    drawHud(ctx, game.world, game.plane);
    drawPaused(ctx);
    if (KEYS.pause.some((code) => input.wasPressed(code))) game.phase = 'play';
    if (KEYS.restart.some((code) => input.wasPressed(code))) restart(game);
  } else {
    renderFrame(ctx, game.world, game.plane, game.time, 'over');
    drawEnd(ctx, game.world, game.plane);
    if (KEYS.restart.some((code) => input.wasPressed(code))
      || KEYS.confirm.some((code) => input.wasPressed(code))) {
      restart(game);
    }
  }

  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

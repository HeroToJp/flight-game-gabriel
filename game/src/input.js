// Ring Runner — keyboard input.
// One job: turn raw key events into a small, named control state the flight
// model reads. No game logic lives here; this only remembers what is held.

import { KEYS } from './config.js';

function makeKeySet() {
  return {
    pitchUp: false,
    pitchDown: false,
    rollLeft: false,
    rollRight: false,
    throttleUp: false,
    throttleDown: false,
    boost: false,
  };
}

export function createInput() {
  const held = makeKeySet();
  const pressed = new Set();
  const listeners = { keydown: null, keyup: null };

  function match(code, names) {
    return names.includes(code);
  }

  function setHeld(code, value) {
    if (match(code, KEYS.pitchUp)) held.pitchUp = value;
    if (match(code, KEYS.pitchDown)) held.pitchDown = value;
    if (match(code, KEYS.rollLeft)) held.rollLeft = value;
    if (match(code, KEYS.rollRight)) held.rollRight = value;
    if (match(code, KEYS.throttleUp)) held.throttleUp = value;
    if (match(code, KEYS.throttleDown)) held.throttleDown = value;
    if (match(code, KEYS.boost)) held.boost = value;
  }

  return {
    held,
    // True once for the next frame after the key goes down, then cleared.
    wasPressed(code) {
      return pressed.has(code);
    },
    isAction(code) {
      return KEYS.pause.includes(code) || KEYS.restart.includes(code) || KEYS.confirm.includes(code);
    },
    attach(target) {
      listeners.keydown = (event) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
          event.preventDefault();
        }
        if (!event.repeat) pressed.add(event.code);
        setHeld(event.code, true);
      };
      listeners.keyup = (event) => {
        setHeld(event.code, false);
      };
      target.addEventListener('keydown', listeners.keydown);
      target.addEventListener('keyup', listeners.keyup);
    },
    detach(target) {
      if (listeners.keydown) target.removeEventListener('keydown', listeners.keydown);
      if (listeners.keyup) target.removeEventListener('keyup', listeners.keyup);
    },
    endFrame() {
      pressed.clear();
    },
  };
}

// Pure helper for the flight model: -1, 0 or 1 from a pair of held keys.
export function axis(negativeHeld, positiveHeld) {
  return (positiveHeld ? 1 : 0) - (negativeHeld ? 1 : 0);
}

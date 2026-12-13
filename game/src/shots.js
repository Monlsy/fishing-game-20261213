// The screenshot scenes behind ?shot=start|play|mid|end. Each one plays the real
// rules forward from a fresh world for a fixed script, steered by a simple
// autopilot (cast, strike on the bite, reel with the tension gauge in the green),
// so the frame is what a real game looks like and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { FISH_CURIOUS } from './fish.js';
import {
  EVENT_CAUGHT, EVENT_DAYEND, EVENT_ESCAPE, EVENT_JUMP, EVENT_SNAP,
  PHASE_AIM, PHASE_BITE, PHASE_CAST, PHASE_CAUGHT, PHASE_DAYEND, PHASE_REEL,
  PHASE_TITLE, PHASE_WAIT,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
/** Reel in while tension is under this, let go above it: the green zone's middle. */
const REEL_HOLD_BELOW = 0.55;
const REEL_LET_GO_ABOVE = 0.72;

function noInput() {
  return { move: 0, hold: false, confirm: false, shop: false };
}

/** The reel controller: hold to wind, ease off before the line strains. */
function reelControls(state) {
  return { move: 0, hold: state.tension < REEL_HOLD_BELOW, confirm: false, shop: false };
}

/** One autopilot decision for the current phase; `want` carries shot-specific goals. */
function autopilot(world, want) {
  const state = world.state;
  switch (state.phase) {
    case PHASE_TITLE:
      return { ...noInput(), confirm: true };
    case PHASE_AIM: {
      if (want.buyRod && state.coins >= 60 && state.gear.rod === 0) {
        world.buy('rod');
      }
      if (state.charge >= want.power) return noInput(); // release: the cast flies
      return { ...noInput(), hold: true };
    }
    case PHASE_CAST:
    case PHASE_WAIT:
      return noInput();
    case PHASE_BITE:
      return { ...noInput(), confirm: true };
    case PHASE_REEL:
      return reelControls(state);
    case PHASE_CAUGHT:
      return { ...noInput(), confirm: true };
    case PHASE_DAYEND:
      return noInput();
    default:
      return noInput();
  }
}

/** Run the world until `done(state, events)` is true, or the step budget runs out. */
function runUntil(world, done, maxSeconds) {
  const maxSteps = Math.floor(maxSeconds / SAMPLE);
  for (let index = 0; index < maxSteps; index += 1) {
    const events = world.step(SAMPLE, autopilot(world, { power: 0.6, buyRod: true }));
    if (done(world.state, events)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, mid or end; any other name is
 * start) and return the screen to draw over it and the best day value to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    // Cast out and wait until a fish is circling the bobber (or bites).
    runUntil(world, (s) => s.phase === PHASE_WAIT && s.school.some(
      (one) => one.state === FISH_CURIOUS && Math.hypot(one.x - s.bobber.x, one.y - s.bobber.y) < 200,
    ) || s.phase === PHASE_BITE, 40);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'mid') {
    // Hook a fish and reel until it leaps clear of the water; freeze mid-leap.
    // A lost fish is recast: the reel controller keeps the tension in the green.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      let jumped = false;
      runUntil(world, (s, events) => {
        if (events & EVENT_JUMP) {
          jumped = true;
          return true;
        }
        if (events & (EVENT_SNAP | EVENT_ESCAPE | EVENT_CAUGHT)) return true;
        return false;
      }, 60);
      if (jumped) {
        // Keep reeling for a few frames so the fish stays high and the gauge
        // still reads in the green when the frame is taken.
        for (let index = 0; index < 8; index += 1) world.step(SAMPLE, reelControls(state));
        return { screen: SCREEN_PLAY, best: 0 };
      }
      if (state.phase === PHASE_DAYEND) break;
      // The fish got away or was landed: cast again.
      runUntil(world, (s) => s.phase === PHASE_AIM, 5);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Play a whole day through, then stop on the sunset summary.
    runUntil(world, (s) => s.phase === PHASE_DAYEND, 200);
    return { screen: SCREEN_OVER, best: Math.max(state.dayValue, 0) };
  }
  // start: the title over a dawn harbour, fish already moving below the pier.
  for (let index = 0; index < 5 / SAMPLE; index += 1) world.step(SAMPLE, noInput());
  return { screen: SCREEN_TITLE, best: 0 };
}

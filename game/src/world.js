// Tidebreak Harbor's rules and state, with no drawing and no browser in it: the
// angler, the cast, the bobber, the bite, the reel-in fight, the catch log, the
// shop and the day clock. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens.
import {
  ANGLER, BAITS, BITE_WINDOW, CAST, DAY_SECONDS, FIELD, LINES, REEL, RODS, STEP,
} from './config.js';
import { clamp, range } from './random.js';
import { createSchool, FISH_CURIOUS, FISH_GONE, FISH_HOOKED, FISH_IDLE, fightFish, rollSpecies, stepSchool } from './fish.js';

export const PHASE_TITLE = 'title';
export const PHASE_AIM = 'aim';
export const PHASE_CAST = 'cast';
export const PHASE_WAIT = 'wait';
export const PHASE_BITE = 'bite';
export const PHASE_REEL = 'reel';
export const PHASE_CAUGHT = 'caught';
export const PHASE_DAYEND = 'dayend';

export const EVENT_SPLASH = 1;
export const EVENT_BITE = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_SNAP = 8;
export const EVENT_ESCAPE = 16;
export const EVENT_DAYEND = 32;
export const EVENT_JUMP = 64;
export const EVENT_NIBBLE = 128;

export function rodTip(state) {
  return { x: state.anglerX + 34, y: ANGLER.y - 58 };
}

export function createWorld(random) {
  const school = createSchool(random);
  const state = {
    phase: PHASE_TITLE,
    shopOpen: false,
    anglerX: 380,
    charge: 0,
    charging: false,
    bobber: { x: 0, y: 0, inWater: false, flyT: 0, fromX: 0, fromY: 0, toX: 0, toY: 0 },
    hooked: null,
    biteTimer: 0,
    biteFish: null,
    tension: 0,
    lineLength: 0,
    slackTimer: 0,
    log: [],
    coins: 0,
    dayValue: 0,
    caughtCount: 0,
    dayT: 0,
    elapsed: 0,
    gear: { rod: 0, line: 0, bait: 0 },
    lastCatch: null,
    bestDay: 0,
    school,
  };

  function reset() {
    state.phase = PHASE_AIM;
    state.shopOpen = false;
    state.anglerX = 380;
    state.charge = 0;
    state.charging = false;
    state.bobber = { x: 0, y: 0, inWater: false, flyT: 0, fromX: 0, fromY: 0, toX: 0, toY: 0 };
    state.hooked = null;
    state.biteTimer = 0;
    state.biteFish = null;
    state.tension = 0;
    state.lineLength = 0;
    state.slackTimer = 0;
    state.log = [];
    state.coins = 0;
    state.dayValue = 0;
    state.caughtCount = 0;
    state.dayT = 0;
    state.elapsed = 0;
    state.gear = { rod: 0, line: 0, bait: 0 };
    state.lastCatch = null;
    for (const one of school) {
      one.state = FISH_IDLE;
      one.x = range(random, 60, FIELD.width - 60);
      one.y = FIELD.waterY + 40 + one.depth * 200;
    }
  }

  /** Price of the next level of a gear row, or null when maxed. */
  function nextPrice(row, level) {
    const table = row === 'rod' ? RODS : row === 'line' ? LINES : BAITS;
    if (level + 1 >= table.length) return null;
    return table[level + 1].price;
  }

  /** Buy the next level of a gear row; returns true when the purchase went through. */
  function buy(row) {
    const price = nextPrice(row, state.gear[row]);
    if (price === null || state.coins < price) return false;
    state.coins -= price;
    state.gear[row] += 1;
    return true;
  }

  function startCast() {
    const tip = rodTip(state);
    const dist = CAST.minDist + state.charge * (CAST.maxDist - CAST.minDist);
    const toX = clamp(state.anglerX + dist, 120, FIELD.width - 60);
    const toY = FIELD.waterY + 46 + random() * 120;
    state.bobber = { x: tip.x, y: tip.y, inWater: false, flyT: 0, fromX: tip.x, fromY: tip.y, toX, toY };
    state.charge = 0;
    state.charging = false;
    state.phase = PHASE_CAST;
  }

  function hookFish() {
    const fish = state.biteFish;
    fish.state = FISH_HOOKED;
    fish.x = state.bobber.x;
    fish.y = state.bobber.y + 30;
    state.hooked = fish;
    state.lineLength = Math.max(120, Math.hypot(state.bobber.x - state.anglerX, state.bobber.y - ANGLER.y));
    state.tension = 0.25;
    state.slackTimer = 0;
    state.phase = PHASE_REEL;
  }

  function landFish() {
    const fish = state.hooked;
    const species = fish.species;
    const kg = Math.round(range(random, species.minKg, species.maxKg) * 10) / 10;
    const value = Math.max(1, Math.round(kg * species.valuePerKg));
    const caught = { species: species.name, color: species.color, kg, value, at: state.dayT };
    state.log.push(caught);
    state.lastCatch = caught;
    state.coins += value;
    state.dayValue += value;
    state.caughtCount += 1;
    fish.state = FISH_GONE;
    state.hooked = null;
    state.bobber.inWater = false;
    state.phase = PHASE_CAUGHT;
    return EVENT_CAUGHT;
  }

  function loseFish(event) {
    if (state.hooked) state.hooked.state = FISH_GONE;
    if (state.biteFish && state.biteFish !== state.hooked) state.biteFish.state = FISH_IDLE;
    state.hooked = null;
    state.biteFish = null;
    state.bobber.inWater = false;
    state.phase = PHASE_AIM;
    return event;
  }

  /**
   * One fixed step. `controls` is { move: -1|0|1, hold: boolean, confirm: boolean,
   * shop: boolean } — confirm and shop are edge-triggered, true only on the frame
   * they happened. Returns event bit flags.
   */
  function step(dt, controls) {
    let events = 0;
    const bait = BAITS[state.gear.bait];

    if (controls.shop && (state.phase === PHASE_AIM || state.phase === PHASE_WAIT || state.phase === PHASE_CAUGHT)) {
      state.shopOpen = !state.shopOpen;
    }
    // The day clock runs whenever the angler is out fishing, never in the shop or on the title.
    if (!state.shopOpen && state.phase !== PHASE_TITLE && state.phase !== PHASE_DAYEND) {
      state.elapsed += dt;
      state.dayT = clamp(state.elapsed / DAY_SECONDS, 0, 1);
      if (state.dayT >= 1 && state.phase !== PHASE_DAYEND) {
        if (state.phase === PHASE_REEL || state.phase === PHASE_BITE) {
          // Finish the fish in hand, then the day ends.
        } else {
          state.phase = PHASE_DAYEND;
          state.shopOpen = false;
          return EVENT_DAYEND;
        }
      }
    }

    // The school always swims, even on the title screen.
    const nibbler = stepSchool(random, school, dt, state.bobber.inWater ? state.bobber : null, state.hooked, bait.biteRate);

    switch (state.phase) {
      case PHASE_TITLE:
        if (controls.confirm) {
          reset();
        }
        break;
      case PHASE_AIM: {
        if (!state.shopOpen) {
          state.anglerX = clamp(state.anglerX + controls.move * ANGLER.speed * dt, ANGLER.minX, ANGLER.maxX);
          if (controls.hold) {
            state.charging = true;
            state.charge = clamp(state.charge + CAST.chargeRate * dt, 0, 1);
          } else if (state.charging) {
            startCast();
          }
        }
        break;
      }
      case PHASE_CAST: {
        const bobber = state.bobber;
        bobber.flyT += dt / CAST.flySeconds;
        const t = clamp(bobber.flyT, 0, 1);
        bobber.x = bobber.fromX + (bobber.toX - bobber.fromX) * t;
        bobber.y = bobber.fromY + (bobber.toY - bobber.fromY) * t - Math.sin(t * Math.PI) * 90;
        if (bobber.flyT >= 1) {
          bobber.x = bobber.toX;
          bobber.y = bobber.toY;
          bobber.inWater = true;
          state.phase = PHASE_WAIT;
          events |= EVENT_SPLASH;
        }
        break;
      }
      case PHASE_WAIT: {
        if (nibbler) {
          // The bite: roll what species took the hook, right now.
          const species = rollSpecies(random, state.dayT, bait.rareBoost);
          nibbler.species = species;
          nibbler.size = 26 + species.maxKg * 9;
          nibbler.depth = species.depth;
          state.biteFish = nibbler;
          state.biteTimer = BITE_WINDOW;
          state.phase = PHASE_BITE;
          events |= EVENT_BITE;
        }
        break;
      }
      case PHASE_BITE: {
        state.biteTimer -= dt;
        if (controls.confirm) {
          hookFish();
        } else if (state.biteTimer <= 0) {
          events |= loseFish(EVENT_ESCAPE);
        }
        break;
      }
      case PHASE_REEL: {
        const fish = state.hooked;
        const rod = RODS[state.gear.rod];
        const line = LINES[state.gear.line];
        const fight = fightFish(random, fish, dt);
        if (fight.jumped) events |= EVENT_JUMP;
        // Tension: winding in raises it, a surging fish raises it faster, letting go drops it.
        if (controls.hold) {
          state.tension += REEL.tensionRiseReeling * dt;
          state.lineLength -= REEL.windSpeed * rod.wind * dt;
        } else {
          state.tension -= REEL.tensionFall * dt;
        }
        state.tension += fight.pull * 0.22 * dt;
        state.tension = clamp(state.tension, 0, 1.6);
        if (state.tension < 0.08) {
          state.slackTimer += dt;
          if (state.slackTimer > REEL.slackEscapeSeconds) {
            events |= loseFish(EVENT_ESCAPE);
            break;
          }
        } else {
          state.slackTimer = 0;
        }
        if (state.tension >= line.snap) {
          events |= loseFish(EVENT_SNAP);
          break;
        }
        if (state.lineLength <= REEL.catchDist) {
          events |= landFish();
          break;
        }
        // The fish drags the bobber toward itself.
        state.bobber.x = fish.x;
        state.bobber.y = Math.min(fish.y, FIELD.waterY + 6);
        if (state.dayT >= 1) {
          // The day ended mid-fight: land what is on the line, then close the day.
          events |= landFish();
          state.phase = PHASE_DAYEND;
          state.shopOpen = false;
          events |= EVENT_DAYEND;
        }
        break;
      }
      case PHASE_CAUGHT: {
        if (controls.confirm && !state.shopOpen) {
          state.phase = state.dayT >= 1 ? PHASE_DAYEND : PHASE_AIM;
          if (state.phase === PHASE_DAYEND) events |= EVENT_DAYEND;
        }
        break;
      }
      case PHASE_DAYEND: {
        if (controls.confirm) reset();
        break;
      }
      default:
        break;
    }
    return events;
  }

  return { state, reset, step, buy, nextPrice };
}

/** The green safe zone of the tension gauge for the current rod. */
export function greenZone(state) {
  const rod = RODS[state.gear.rod];
  return { low: 0.5 - rod.green / 2, high: 0.5 + rod.green / 2 };
}

/** A short clock label for the time of day, 06:00 dawn to 19:00 dusk. */
export function clockLabel(dayT) {
  const minutes = Math.round(360 + dayT * (19 * 60 - 360));
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Dawn / day / dusk name for the HUD. */
export function timeName(dayT) {
  if (dayT < 0.15) return 'Dawn';
  if (dayT < 0.45) return 'Morning';
  if (dayT < 0.7) return 'Afternoon';
  if (dayT < 0.9) return 'Golden hour';
  return 'Dusk';
}

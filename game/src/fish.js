// The fish: what swims under the pier, how it finds the bobber, bites, and fights.
// No drawing and no browser here — only positions, timers and decisions.
import { FIELD, FISH_POOL, SPECIES } from './config.js';
import { clamp, pickWeighted, range } from './random.js';

export const FISH_IDLE = 0; // cruising for food
export const FISH_CURIOUS = 1; // circling the bobber
export const FISH_HOOKED = 2; // on the line, fighting
export const FISH_GONE = 3; // swam off (escaped or caught)

/** Roll a species for a bite. Dawn and dusk favour the rare ones; bait multiplies rarity. */
export function rollSpecies(random, timeOfDay, rareBoost) {
  const duskFactor = 1 + 1.6 * (timeOfDay < 0.15 || timeOfDay > 0.85 ? 1 : 0);
  const table = SPECIES.map((species) => {
    const rare = species.rarity <= 9;
    return {
      weight: species.rarity * (rare ? rareBoost * duskFactor : 1),
      value: species,
    };
  });
  return pickWeighted(random, table);
}

/** One fish in the pool. */
function makeFish(random) {
  const species = SPECIES[Math.floor(random() * 5)]; // the visible school is common fish
  return {
    species,
    state: FISH_IDLE,
    x: range(random, 60, FIELD.width - 60),
    y: 0, // set by depth below
    depth: 0,
    dir: random() < 0.5 ? -1 : 1,
    speed: species.speed * range(random, 0.6, 1.2),
    wiggle: random() * Math.PI * 2,
    wiggleSpeed: range(random, 2, 4),
    size: 26 + species.maxKg * 9,
    nibbleTimer: 0,
    interest: 0,
    surge: 0,
    surgeDir: 0,
    surgeTimer: 0,
    jumpTimer: range(random, 2, 6),
    jumping: 0,
    jumpHeight: 0,
  };
}

export function createSchool(random) {
  const fish = [];
  for (let index = 0; index < FISH_POOL; index += 1) {
    const one = makeFish(random);
    one.depth = one.species.depth;
    one.y = FIELD.waterY + 30 + one.depth * (FIELD.height - FIELD.waterY - 70);
    fish.push(one);
  }
  return fish;
}

/** Respawn a fish that left, keeping the school full. */
function respawn(random, one) {
  const fresh = makeFish(random);
  fresh.x = one.dir > 0 ? -40 : FIELD.width + 40;
  fresh.depth = fresh.species.depth;
  fresh.y = FIELD.waterY + 30 + fresh.depth * (FIELD.height - FIELD.waterY - 70);
  Object.assign(one, fresh, { state: FISH_IDLE });
}

/**
 * Advance the school one step. `bobber` is {x, y, inWater} or null; `hooked` is the
 * fish on the line (or null). Returns the fish that is now nibbling, if any.
 */
export function stepSchool(random, fish, dt, bobber, hooked, biteRate) {
  let nibbler = null;
  for (const one of fish) {
    one.wiggle += one.wiggleSpeed * dt;
    if (one.state === FISH_HOOKED) continue; // the world drives a hooked fish
    if (one.state === FISH_GONE) {
      respawn(random, one);
      continue;
    }
    if (bobber && bobber.inWater && one.state !== FISH_CURIOUS) {
      // A fish near the bobber gets curious.
      const dx = bobber.x - one.x;
      const dy = bobber.y - one.y;
      if (dx * dx + dy * dy < 220 * 220) {
        one.state = FISH_CURIOUS;
        one.interest = 0;
        one.nibbleTimer = range(random, 0.6, 1.8) / biteRate;
      }
    }
    if (one.state === FISH_CURIOUS) {
      if (!bobber || !bobber.inWater) {
        one.state = FISH_IDLE;
      } else {
        // Circle the bobber, closing in.
        const dx = bobber.x - one.x;
        const dy = bobber.y - one.y;
        const dist = Math.hypot(dx, dy) || 1;
        const approach = clamp(1 - dist / 220, 0.15, 1);
        one.x += (dx / dist) * one.speed * 0.7 * approach * dt;
        one.y += (dy / dist) * one.speed * 0.4 * approach * dt;
        one.dir = dx >= 0 ? 1 : -1;
        one.nibbleTimer -= dt;
        if (one.nibbleTimer <= 0) {
          one.interest += 1;
          if (one.interest >= 2) nibbler = one; // second nibble is the bite
          else one.nibbleTimer = range(random, 0.5, 1.2) / biteRate;
        }
      }
    } else {
      // Cruise: drift along, turn at the edges, bob with the wiggle.
      one.x += one.dir * one.speed * dt;
      one.y += Math.sin(one.wiggle) * 12 * dt;
      if (one.x < 30) one.dir = 1;
      if (one.x > FIELD.width - 30) one.dir = -1;
      if (random() < dt * 0.05) one.dir *= -1;
    }
    one.y = clamp(one.y, FIELD.waterY + 18, FIELD.height - 26);
  }
  return nibbler;
}

/**
 * A hooked fish fights: it surges sideways, sometimes leaps clear of the water,
 * and pulls the line. Returns the lateral pull (-1..1) this step and whether it jumped.
 */
export function fightFish(random, one, dt) {
  one.surgeTimer -= dt;
  if (one.surgeTimer <= 0) {
    one.surge = range(random, 0.4, 1) * one.species.fight;
    one.surgeDir = random() < 0.5 ? -1 : 1;
    one.surgeTimer = range(random, 0.5, 1.4);
  }
  one.x += one.surgeDir * one.surge * 120 * dt;
  one.x = clamp(one.x, 50, FIELD.width - 50);
  one.jumpTimer -= dt;
  let jumped = false;
  if (one.jumpTimer <= 0 && one.jumping <= 0) {
    one.jumping = 0.7;
    one.jumpHeight = 40 + one.species.jump * 60;
    one.jumpTimer = range(random, 2.5, 6) / Math.max(one.species.jump, 0.1);
    jumped = true;
  }
  if (one.jumping > 0) {
    one.jumping -= dt;
    // Arc above the water while jumping.
    const t = 1 - one.jumping / 0.7;
    one.y = FIELD.waterY - Math.sin(t * Math.PI) * one.jumpHeight;
  } else {
    one.y = FIELD.waterY + 26 + one.depth * 60;
  }
  return { pull: one.surgeDir * one.surge, jumped };
}

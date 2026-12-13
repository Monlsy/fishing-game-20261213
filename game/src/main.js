// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, fishing, caught, shop and
// the sunset summary; P pauses, M mutes, B opens the tackle shop, 1/2/3 buy gear.
//
// ?seed=N fixes the fish and the weather. ?shot=start|play|mid|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BITE, EVENT_CAUGHT, EVENT_DAYEND, EVENT_ESCAPE, EVENT_JUMP, EVENT_NIBBLE, EVENT_SNAP, EVENT_SPLASH, PHASE_DAYEND, PHASE_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SHOP, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best day then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let hold = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_SPLASH) audio.splash();
    if (events & EVENT_NIBBLE) audio.nibble();
    if (events & EVENT_BITE) audio.bite();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_SNAP) audio.snap();
    if (events & EVENT_ESCAPE) audio.escape();
    if (events & EVENT_DAYEND) audio.sunset();
    if (events & EVENT_CAUGHT) {
      audio.caught();
      const caught = world.state.lastCatch;
      if (caught) announce(`Caught a ${caught.species}, ${caught.kg} kilos, worth ${caught.value} coins.`);
    }
  }

  function endDay() {
    screen = SCREEN_OVER;
    if (world.state.dayValue > best) {
      best = world.state.dayValue;
      saveBest(best);
    }
    announce(`The sun has set. ${world.state.caughtCount} fish, worth ${world.state.dayValue} coins.`);
  }

  // Buying gear: 1 rod, 2 line, 3 bait — only while the shop is open.
  window.addEventListener('keydown', (event) => {
    if (!world.state.shopOpen) return;
    if (event.code === 'Digit1' && world.buy('rod')) audio.buy();
    else if (event.code === 'Digit2' && world.buy('line')) audio.buy();
    else if (event.code === 'Digit3' && world.buy('bait')) audio.buy();
  });

  function step() {
    const actions = input.takeActions();
    const controls = {
      move: input.direction(),
      hold: input.holding(),
      confirm: Boolean(actions & ACTION_CONFIRM),
      shop: Boolean(actions & ACTION_SHOP),
    };
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Fishing.');
      return;
    }
    if (actions & ACTION_MUTE) {
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE && world.state.phase !== PHASE_TITLE) screen = SCREEN_PLAY;
    const events = world.step(STEP, controls);
    playEvents(events);
    if (events & EVENT_DAYEND) endDay();
    else if (world.state.phase === PHASE_DAYEND && screen !== SCREEN_OVER) endDay();
    hold = controls.hold;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_TITLE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the sun set unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The first click or keypress unlocks the audio context.
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  announce('Tidebreak Harbor. Press Space or click to start fishing.');
  requestAnimationFrame(frame);
  void hold;
}

if (shot) runShot(shot);
else runGame();

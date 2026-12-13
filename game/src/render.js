// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas shapes and text only — no images, no fonts
// loaded from anywhere.
import { ANGLER, BAITS, FIELD, FONT, LINES, PALETTE, RODS } from './config.js';
import { clamp, lerp, smooth } from './random.js';
import { FISH_HOOKED, FISH_IDLE } from './fish.js';
import { PHASE_AIM, PHASE_BITE, PHASE_CAST, PHASE_CAUGHT, PHASE_DAYEND, PHASE_REEL, PHASE_TITLE, PHASE_WAIT, clockLabel, greenZone, rodTip, timeName } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))}, ${Math.round(lerp(ca[1], cb[1], t))}, ${Math.round(lerp(ca[2], cb[2], t))})`;
}

/** Sky palette for the time of day: dawn -> noon -> dusk. */
function skyColors(dayT) {
  const pick = (set) => {
    if (dayT < 0.5) return mix(set[0], set[1], smooth(0, 0.5, dayT));
    return mix(set[1], set[2], smooth(0.5, 1, dayT));
  };
  return {
    top: pick([PALETTE.skyDawn[0], PALETTE.skyNoon[0], PALETTE.skyDusk[0]]),
    mid: pick([PALETTE.skyDawn[1], PALETTE.skyNoon[1], PALETTE.skyDusk[1]]),
    low: pick([PALETTE.skyDawn[2], PALETTE.skyNoon[2], PALETTE.skyDusk[2]]),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.scale = scale;
    view.x = (width - FIELD.width * scale) / 2;
    view.y = (height - FIELD.height * scale) / 2;
  }

  function drawSky(state) {
    const ctx = context;
    const sky = skyColors(state.dayT);
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.waterY);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.55, sky.mid);
    grad.addColorStop(1, sky.low);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.waterY);
    // The sun rides an arc from east to west over the day.
    const sunX = lerp(90, FIELD.width - 90, state.dayT);
    const sunY = 250 - Math.sin(state.dayT * Math.PI) * 165;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    const sunColor = state.dayT < 0.2 || state.dayT > 0.8 ? '#ff9d5c' : '#fff3c4';
    glow.addColorStop(0, sunColor);
    glow.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + state.elapsed * (6 + i * 2)) % (FIELD.width + 260)) - 130;
      const cy = 52 + i * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 5, 44, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 38, cy + 6, 38, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Birds at dawn and dusk.
    if (state.dayT < 0.25 || state.dayT > 0.75) {
      ctx.strokeStyle = 'rgba(40, 50, 60, 0.8)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const bx = ((i * 260 + state.elapsed * 24) % (FIELD.width + 120)) - 60;
        const by = 90 + i * 26 + Math.sin(state.elapsed * 2 + i) * 6;
        ctx.beginPath();
        ctx.moveTo(bx - 9, by);
        ctx.quadraticCurveTo(bx - 3, by - 7, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 7, bx + 9, by);
        ctx.stroke();
      }
    }
    // Far shore: low hills and a row of harbor cottages.
    ctx.fillStyle = mix('#5b6b7a', '#3a4a5a', smooth(0, 1, state.dayT));
    ctx.beginPath();
    ctx.moveTo(0, FIELD.waterY);
    ctx.lineTo(0, 268);
    ctx.quadraticCurveTo(320, 218, 640, 262);
    ctx.quadraticCurveTo(960, 300, 1280, 252);
    ctx.lineTo(1280, FIELD.waterY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mix('#7a6a55', '#54432f', smooth(0, 1, state.dayT));
    for (let i = 0; i < 6; i += 1) {
      const hx = 60 + i * 150;
      ctx.fillRect(hx, 276 - (i % 2) * 8, 62, 42);
      ctx.beginPath();
      ctx.moveTo(hx - 5, 278 - (i % 2) * 8);
      ctx.lineTo(hx + 31, 254 - (i % 2) * 8);
      ctx.lineTo(hx + 67, 278 - (i % 2) * 8);
      ctx.closePath();
      ctx.fill();
    }
    // Sun glitter on the far water line.
    ctx.fillStyle = 'rgba(255, 220, 150, 0.25)';
    ctx.fillRect(0, FIELD.waterY - 4, FIELD.width, 3);
  }

  function drawWater(state) {
    const ctx = context;
    const grad = ctx.createLinearGradient(0, FIELD.waterY, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.waterShallow);
    grad.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, FIELD.waterY, FIELD.width, FIELD.height - FIELD.waterY);
    // Rolling wave lines.
    ctx.strokeStyle = 'rgba(159, 216, 232, 0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 7; row += 1) {
      const y = FIELD.waterY + 26 + row * 48;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.width; x += 16) {
        const yy = y + Math.sin(x * 0.02 + state.elapsed * 1.4 + row * 1.7) * 4;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // Sun path glitter.
    const sunX = lerp(90, FIELD.width - 90, state.dayT);
    ctx.fillStyle = 'rgba(255, 220, 150, 0.16)';
    for (let i = 0; i < 10; i += 1) {
      const w = 60 + i * 14;
      const y = FIELD.waterY + 14 + i * 34;
      const off = Math.sin(state.elapsed * 2 + i * 2.4) * 18;
      ctx.fillRect(sunX - w / 2 + off, y, w, 3);
    }
  }

  function drawFishShape(ctx, x, y, size, color, belly, dir, wiggle, alpha, jumping) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    if (jumping > 0) ctx.rotate(-0.5 * dir);
    ctx.scale(dir, 1);
    // Tail, wagging with the swim.
    const wag = Math.sin(wiggle) * 0.35;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size * 0.42, 0);
    ctx.lineTo(-size * 0.72, -size * 0.22 + wag * size * 0.3);
    ctx.lineTo(-size * 0.72, size * 0.22 + wag * size * 0.3);
    ctx.closePath();
    ctx.fill();
    // Body.
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.5, size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Belly.
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(size * 0.05, size * 0.08, size * 0.32, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dorsal fin.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size * 0.08, -size * 0.2);
    ctx.lineTo(size * 0.12, -size * 0.2);
    ctx.lineTo(size * 0.02, -size * 0.34);
    ctx.closePath();
    ctx.fill();
    // Eye.
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.arc(size * 0.32, -size * 0.05, Math.max(2, size * 0.045), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSchool(state) {
    const ctx = context;
    for (const one of state.school) {
      if (one.state === FISH_HOOKED) continue;
      const jumping = one.jumping > 0;
      if (jumping) continue; // drawn with the fight, above the water
      drawFishShape(ctx, one.x, one.y, one.size, one.species.color, one.species.belly, one.dir, one.wiggle, 0.8, 0);
    }
  }

  function drawPier(state) {
    const ctx = context;
    // Posts down into the water.
    ctx.fillStyle = PALETTE.pierDark;
    for (let x = 60; x <= FIELD.pierEndX; x += 120) {
      ctx.fillRect(x - 9, FIELD.pierTop + 8, 18, 120);
    }
    // Deck.
    ctx.fillStyle = PALETTE.pierWood;
    ctx.fillRect(0, FIELD.pierTop - 18, FIELD.pierEndX, 26);
    ctx.fillStyle = PALETTE.pierLight;
    for (let x = 0; x < FIELD.pierEndX; x += 52) {
      ctx.fillRect(x, FIELD.pierTop - 18, 3, 26);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, FIELD.pierTop + 4, FIELD.pierEndX, 4);
    // A bucket and a tackle box at the pier's end.
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(706, FIELD.pierTop - 18);
    ctx.lineTo(742, FIELD.pierTop - 18);
    ctx.lineTo(738, FIELD.pierTop + 6);
    ctx.lineTo(710, FIELD.pierTop + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e6b34';
    roundRect(ctx, 648, FIELD.pierTop - 34, 44, 18, 3);
    ctx.fill();
    void state;
  }

  function drawAngler(state) {
    const ctx = context;
    const x = state.anglerX;
    const y = ANGLER.y;
    const tip = rodTip(state);
    // Rod: from the hands to the tip, bending a little while a fish fights.
    const bend = state.phase === PHASE_REEL ? Math.sin(state.elapsed * 9) * 4 : 0;
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 44);
    ctx.quadraticCurveTo((x + 8 + tip.x) / 2, (y - 44 + tip.y) / 2 + bend, tip.x, tip.y);
    ctx.stroke();
    // Reel.
    ctx.fillStyle = '#c0c8d0';
    ctx.beginPath();
    ctx.arc(x + 14, y - 38, 6, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, y - 26);
    ctx.lineTo(x - 6, y);
    ctx.moveTo(x, y - 26);
    ctx.lineTo(x + 8, y);
    ctx.stroke();
    // Body: waxed jacket.
    ctx.fillStyle = '#d97b29';
    roundRect(ctx, x - 11, y - 56, 26, 34, 8);
    ctx.fill();
    // Arms reaching to the rod.
    ctx.strokeStyle = '#d97b29';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 4, y - 50);
    ctx.lineTo(x + 10, y - 42);
    ctx.stroke();
    // Head and flat cap.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(x + 2, y - 64, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34495e';
    ctx.beginPath();
    ctx.arc(x + 2, y - 68, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - 8, y - 69, 22, 3);
    // Charge bar while winding up a cast.
    if (state.charging || state.phase === PHASE_AIM && state.charge > 0) {
      const w = 90;
      const bx = x - w / 2;
      const by = y - 96;
      ctx.fillStyle = 'rgba(16, 32, 44, 0.8)';
      roundRect(ctx, bx - 2, by - 2, w + 4, 14, 6);
      ctx.fill();
      ctx.fillStyle = state.charge > 0.85 ? PALETTE.red : PALETTE.gold;
      roundRect(ctx, bx, by, w * state.charge, 10, 5);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('CAST POWER', x, by - 6);
    }
  }

  function drawLine(state) {
    const ctx = context;
    const tip = rodTip(state);
    let to = null;
    if (state.phase === PHASE_CAST || state.phase === PHASE_WAIT || state.phase === PHASE_BITE) {
      to = state.bobber;
    } else if (state.phase === PHASE_REEL && state.hooked) {
      to = { x: state.hooked.x, y: Math.min(state.hooked.y, FIELD.waterY + 4) };
    }
    if (!to) return;
    ctx.strokeStyle = 'rgba(240, 244, 246, 0.9)';
    ctx.lineWidth = state.phase === PHASE_REEL ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    if (state.phase === PHASE_REEL) {
      ctx.lineTo(to.x, to.y);
    } else {
      const midX = (tip.x + to.x) / 2;
      const midY = Math.max(tip.y, to.y) + 26;
      ctx.quadraticCurveTo(midX, midY, to.x, to.y);
    }
    ctx.stroke();
  }

  function drawBobber(state) {
    const ctx = context;
    if (!state.bobber.inWater && state.phase !== PHASE_CAST) return;
    const b = state.bobber;
    const bob = state.phase === PHASE_WAIT ? Math.sin(state.elapsed * 3) * 2 : 0;
    // Ripples.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 2; i += 1) {
      const r = 10 + ((state.elapsed * 22 + i * 14) % 28);
      ctx.globalAlpha = 0.6 - (r - 10) / 28 * 0.6;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 4, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // The bobber itself: red top, white bottom.
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath();
    ctx.arc(b.x, b.y - 4 + bob, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath();
    ctx.arc(b.x, b.y - 4 + bob, 8, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#22303a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 4 + bob, 8, 0, Math.PI * 2);
    ctx.stroke();
    // The bite flash.
    if (state.phase === PHASE_BITE) {
      const pulse = 1 + Math.sin(state.elapsed * 18) * 0.18;
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 ${Math.round(64 * pulse)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 10;
      ctx.fillText('!', b.x, b.y - 44);
      ctx.shadowBlur = 0;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText('STRIKE!  SPACE / CLICK', b.x, b.y - 66);
    }
  }

  function drawHookedFish(state) {
    const ctx = context;
    const fish = state.hooked;
    if (!fish) return;
    if (fish.jumping > 0) {
      // Leaping clear of the water, with a splash ring below.
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      const r = 14 + (0.7 - fish.jumping) * 50;
      ctx.globalAlpha = clamp(1 - (0.7 - fish.jumping), 0.15, 0.8);
      ctx.beginPath();
      ctx.ellipse(fish.x, FIELD.waterY + 4, r, r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      drawFishShape(ctx, fish.x, fish.y, fish.size, fish.species.color, fish.species.belly, fish.dir, fish.wiggle, 1, fish.jumping);
      // Droplets.
      ctx.fillStyle = 'rgba(159, 216, 232, 0.9)';
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + state.elapsed;
        ctx.beginPath();
        ctx.arc(fish.x + Math.cos(a) * 26, fish.y + 10 + Math.sin(a) * 14, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // A dark shape churning just under the surface.
      drawFishShape(ctx, fish.x, Math.min(fish.y, FIELD.waterY + 26), fish.size, fish.species.color, fish.species.belly, fish.dir, fish.wiggle, 0.85, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(fish.x, FIELD.waterY + 4, 30 + Math.sin(state.elapsed * 6) * 6, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHud(state, best) {
    const ctx = context;
    ctx.textAlign = 'left';
    // Top bar.
    ctx.fillStyle = 'rgba(16, 32, 44, 0.55)';
    roundRect(ctx, 14, 12, 340, 58, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(`${clockLabel(state.dayT)}  ·  ${timeName(state.dayT)}`, 28, 38);
    ctx.font = `500 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(state.phase === PHASE_TITLE ? 'Tidebreak Harbor' : 'Dawn 06:00 — Dusk 19:00', 28, 60);
    // Day progress: a sun track.
    const trackX = 370;
    const trackW = 300;
    ctx.fillStyle = 'rgba(16, 32, 44, 0.55)';
    roundRect(ctx, trackX, 12, trackW, 58, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 246, 227, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(trackX + 16, 52);
    ctx.quadraticCurveTo(trackX + trackW / 2, 14, trackX + trackW - 16, 52);
    ctx.stroke();
    const sunX = trackX + 16 + state.dayT * (trackW - 32);
    const sunY = 52 - Math.sin(state.dayT * Math.PI) * 30;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('DAY', trackX + trackW / 2, 32);
    ctx.textAlign = 'left';
    // Coins, catches, day value.
    ctx.fillStyle = 'rgba(16, 32, 44, 0.55)';
    roundRect(ctx, FIELD.width - 414, 12, 400, 58, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(FIELD.width - 388, 41, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5b00';
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('C', FIELD.width - 388, 46);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${state.coins}`, FIELD.width - 368, 48);
    ctx.font = `500 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('coins', FIELD.width - 368, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`Caught ${state.caughtCount}`, FIELD.width - 268, 48);
    ctx.font = `500 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Day value ${state.dayValue} coins`, FIELD.width - 268, 64);
    if (best > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`Best day ${best}`, FIELD.width - 120, 48);
    }
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(16, 32, 44, 0.5)';
    roundRect(ctx, 14, FIELD.height - 44, 560, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText('← → move    hold SPACE to cast    SPACE strike / reel    B shop    P pause    M sound', 26, FIELD.height - 25);
  }

  function drawTension(state) {
    const ctx = context;
    if (state.phase !== PHASE_REEL) return;
    const zone = greenZone(state);
    const x = FIELD.width - 78;
    const y = 180;
    const h = 320;
    const w = 26;
    ctx.fillStyle = 'rgba(16, 32, 44, 0.75)';
    roundRect(ctx, x - 14, y - 34, w + 28, h + 66, 10);
    ctx.fill();
    // The gauge: red at the top, green safe zone, pale below.
    ctx.fillStyle = '#3a2a2e';
    ctx.fillRect(x, y, w, h);
    const gy = y + h * (1 - zone.high);
    const gh = h * (zone.high - zone.low);
    ctx.fillStyle = PALETTE.green;
    ctx.fillRect(x, gy, w, gh);
    ctx.fillStyle = 'rgba(255, 107, 94, 0.85)';
    ctx.fillRect(x, y, w, h * 0.08);
    // Tension marker.
    const ty = y + h * (1 - clamp(state.tension, 0, 1.25) / 1.25);
    ctx.fillStyle = state.tension > 0.85 ? PALETTE.red : PALETTE.text;
    ctx.beginPath();
    ctx.moveTo(x - 8, ty);
    ctx.lineTo(x + w + 8, ty);
    ctx.lineTo(x + w + 8, ty + 5);
    ctx.lineTo(x - 8, ty + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('LINE', x + w / 2, y - 16);
    ctx.save();
    ctx.translate(x + w / 2, y + h + 24);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('HOLD TO REEL', 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
    if (state.tension > 0.85) {
      ctx.fillStyle = PALETTE.red;
      ctx.font = `900 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('TOO TIGHT — LET GO!', FIELD.width / 2, 130);
      ctx.textAlign = 'left';
    } else if (state.slackTimer > 0.4) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('SLACK LINE — IT WILL SLIP OFF!', FIELD.width / 2, 130);
      ctx.textAlign = 'left';
    }
    // The fish on the line, named.
    if (state.hooked) {
      ctx.fillStyle = 'rgba(16, 32, 44, 0.75)';
      roundRect(ctx, x - 170, y - 34, 150, 30, 8);
      ctx.fill();
      ctx.fillStyle = state.hooked.species.color;
      ctx.beginPath();
      ctx.arc(x - 152, y - 19, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(state.hooked.species.name, x - 138, y - 14);
    }
  }

  function drawCatchLog(state) {
    const ctx = context;
    if (state.log.length === 0 || state.phase === PHASE_DAYEND || state.phase === PHASE_TITLE) return;
    const rows = state.log.slice(-4);
    const x = FIELD.width - 268;
    const y = FIELD.height - 44 - rows.length * 26 - 30;
    ctx.fillStyle = 'rgba(16, 32, 44, 0.62)';
    roundRect(ctx, x, y, 254, rows.length * 26 + 34, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText('CATCH LOG', x + 12, y + 20);
    ctx.font = `500 13px ${FONT}`;
    rows.forEach((entry, i) => {
      ctx.fillStyle = entry.color;
      ctx.beginPath();
      ctx.arc(x + 18, y + 36 + i * 26, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${entry.species}  ${entry.kg} kg`, x + 30, y + 41 + i * 26);
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'right';
      ctx.fillText(`+${entry.value}`, x + 242, y + 41 + i * 26);
      ctx.textAlign = 'left';
    });
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 14);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    const ctx = context;
    ctx.fillStyle = 'rgba(10, 22, 32, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 290, 96, 700, 330);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('A DAY ON THE WATER', 640, 140);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('TIDEBREAK', 640, 205);
    ctx.fillText('HARBOR', 640, 272);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 17px ${FONT}`;
    ctx.fillText('Cast from the old pier, read the water, and bring home', 640, 312);
    ctx.fillText('the catch of the day before the sun goes down.', 640, 336);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('Press SPACE or click to start', 640, 386);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(`Best day so far: ${best} coins`, 640, 412);
    }
    ctx.textAlign = 'left';
    void state;
  }

  function drawCaught(state) {
    const ctx = context;
    const caught = state.lastCatch;
    if (!caught) return;
    panel(ctx, 420, 150, 440, 260);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('CAUGHT!', 640, 186);
    ctx.fillStyle = caught.color;
    ctx.beginPath();
    ctx.arc(640, 238, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(640, 276, 30, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText(caught.species, 640, 322);
    ctx.font = `500 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${caught.kg} kg`, 640, 350);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText(`+${caught.value} coins`, 640, 384);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('SPACE — keep fishing      B — shop', 640, 404);
    ctx.textAlign = 'left';
  }

  function drawShop(state) {
    const ctx = context;
    ctx.fillStyle = 'rgba(10, 22, 32, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(ctx, 300, 90, 680, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('HARBOR TACKLE SHOP', 640, 126);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText(`Your coins: ${state.coins}`, 640, 160);
    ctx.textAlign = 'left';
    const rows = [
      { key: '1', label: 'ROD', table: RODS, level: state.gear.rod },
      { key: '2', label: 'LINE', table: LINES, level: state.gear.line },
      { key: '3', label: 'BAIT', table: BAITS, level: state.gear.bait },
    ];
    rows.forEach((row, i) => {
      const y = 196 + i * 104;
      const current = row.table[row.level];
      const next = row.table[row.level + 1] || null;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(ctx, 330, y, 620, 88, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 20px ${FONT}`;
      ctx.fillText(`[${row.key}]`, 352, y + 34);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(`${row.label}: ${current.name}`, 400, y + 30);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `500 14px ${FONT}`;
      ctx.fillText(current.desc, 400, y + 54);
      if (next) {
        const afford = state.coins >= next.price;
        ctx.fillStyle = afford ? PALETTE.gold : PALETTE.red;
        ctx.font = `700 17px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(`${next.name} — ${next.price} coins`, 930, y + 30);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `500 13px ${FONT}`;
        ctx.fillText(afford ? 'press ' + row.key + ' to buy' : 'not enough coins', 930, y + 54);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = PALETTE.green;
        ctx.font = `700 16px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText('BEST AVAILABLE', 930, y + 30);
        ctx.textAlign = 'left';
      }
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 14px ${FONT}`;
    ctx.fillText('Press 1 / 2 / 3 to buy, B or Esc to close', 640, 516);
    ctx.textAlign = 'left';
  }

  function drawDayEnd(state, best) {
    const ctx = context;
    ctx.fillStyle = 'rgba(10, 22, 32, 0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const rows = state.log.length;
    const h = 190 + Math.min(rows, 8) * 30 + 40;
    panel(ctx, 360, 84, 560, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('THE SUN HAS SET', 640, 120);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 34px ${FONT}`;
    ctx.fillText('Day\'s catch', 640, 160);
    ctx.font = `500 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${state.caughtCount} fish  ·  ${state.dayValue} coins of value`, 640, 188);
    ctx.textAlign = 'left';
    const shown = state.log.slice(-8);
    shown.forEach((entry, i) => {
      const y = 214 + i * 30;
      ctx.fillStyle = entry.color;
      ctx.beginPath();
      ctx.arc(400, y - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `500 15px ${FONT}`;
      ctx.fillText(`${entry.species}`, 420, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${entry.kg} kg`, 640, y);
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'right';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`+${entry.value}`, 880, y);
      ctx.textAlign = 'left';
    });
    const totalY = 214 + Math.min(rows, 8) * 30 + 8;
    ctx.strokeStyle = 'rgba(253, 246, 227, 0.25)';
    ctx.beginPath();
    ctx.moveTo(390, totalY);
    ctx.lineTo(890, totalY);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 24px ${FONT}`;
    ctx.fillText(`Day value: ${state.dayValue} coins`, 640, totalY + 30);
    if (state.dayValue >= best && state.dayValue > 0) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText('A new best day!', 640, totalY + 56);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Press SPACE for another day', 640, totalY + 82);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    const ctx = context;
    ctx.fillStyle = 'rgba(10, 22, 32, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText('Paused', 640, 340);
    ctx.font = `500 18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P to keep fishing', 640, 378);
    ctx.textAlign = 'left';
  }

  function drawAimHint(state) {
    const ctx = context;
    if (state.phase !== PHASE_AIM || state.shopOpen) return;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16, 32, 44, 0.7)';
    roundRect(ctx, FIELD.width / 2 - 190, 96, 380, 34, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(state.charge > 0 ? 'Release to cast!' : 'Hold SPACE to charge your cast', FIELD.width / 2, 118);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    resize();
    const ctx = context;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d1a24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawWater(state);
    drawSchool(state);
    drawPier(state);
    drawAngler(state);
    drawLine(state);
    drawBobber(state);
    drawHookedFish(state);
    drawHud(state, best);
    drawTension(state);
    drawCatchLog(state);
    drawAimHint(state);
    if (screen === SCREEN_TITLE || state.phase === PHASE_TITLE) drawTitle(state, best);
    else if (state.phase === PHASE_CAUGHT) drawCaught(state);
    else if (state.phase === PHASE_DAYEND) drawDayEnd(state, best);
    if (state.shopOpen) drawShop(state);
    if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw };
}

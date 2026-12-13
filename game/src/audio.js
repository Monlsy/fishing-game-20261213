// Sound, synthesised with WebAudio — no audio files. A plip when the bobber
// lands, a click while reeling, a little rising phrase when a fish is caught,
// a dull snap when the line breaks, and a soft chime at sunset.
export function createAudio() {
  let context = null;
  let muted = false;
  let reelClickAt = 0;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    splash() {
      tone(520, 0.16, 'sine', 0.16, 0, 180);
      tone(880, 0.1, 'sine', 0.08, 0.02, 420);
    },
    nibble() {
      tone(660, 0.07, 'triangle', 0.1);
    },
    bite() {
      tone(880, 0.1, 'square', 0.1);
      tone(1174, 0.12, 'square', 0.1, 0.09);
    },
    reelTick() {
      const now = performance.now();
      if (now - reelClickAt < 90) return;
      reelClickAt = now;
      tone(1400 + Math.random() * 300, 0.03, 'square', 0.04);
    },
    jump() {
      tone(300, 0.25, 'sine', 0.14, 0, 900);
    },
    caught() {
      tone(523, 0.14, 'triangle', 0.16);
      tone(659, 0.14, 'triangle', 0.16, 0.11);
      tone(784, 0.2, 'triangle', 0.18, 0.22);
      tone(1046, 0.3, 'triangle', 0.16, 0.34);
    },
    snap() {
      tone(180, 0.22, 'sawtooth', 0.18, 0, 60);
    },
    escape() {
      tone(392, 0.16, 'triangle', 0.12, 0, 196);
    },
    buy() {
      tone(988, 0.1, 'sine', 0.14);
      tone(1318, 0.16, 'sine', 0.12, 0.08);
    },
    sunset() {
      tone(392, 0.4, 'sine', 0.12);
      tone(523, 0.4, 'sine', 0.12, 0.3);
      tone(659, 0.6, 'sine', 0.12, 0.6);
    },
  };
}

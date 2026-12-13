// Synthesized sound effects with the Web Audio API — no audio files.
// Every effect is a short oscillator or filtered-noise burst, so the game
// stays silent until the player first interacts (the browser's rule).

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const start = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
      amp.gain.setValueAtTime(0, start);
      amp.gain.linearRampToValueAtTime(gain, start + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  function noise(dur, gain, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const start = ctx.currentTime + when;
      const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(gain, start);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(amp);
      amp.connect(ctx.destination);
      src.start(start);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    select() {
      tone(660, 0.07, 'sine', 0.08);
    },
    move() {
      tone(320, 0.09, 'triangle', 0.07, 0, 420);
    },
    attack() {
      noise(0.16, 0.16);
      tone(180, 0.14, 'sawtooth', 0.08, 0, 70);
    },
    shoot() {
      noise(0.1, 0.1);
      tone(880, 0.12, 'sine', 0.07, 0, 320);
    },
    heal() {
      tone(523, 0.12, 'sine', 0.08);
      tone(659, 0.12, 'sine', 0.08, 0.09);
      tone(784, 0.18, 'sine', 0.08, 0.18);
    },
    hit() {
      tone(140, 0.18, 'square', 0.09, 0, 60);
    },
    scorch() {
      noise(0.2, 0.12);
    },
    turn() {
      tone(440, 0.1, 'triangle', 0.07);
      tone(587, 0.12, 'triangle', 0.07, 0.09);
    },
    levelClear() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, i * 0.1));
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.12));
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.24, 'sawtooth', 0.07, i * 0.14));
    },
  };
}

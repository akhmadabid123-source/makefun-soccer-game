// Sound effects, synthesised with WebAudio: no audio files, no network. Everything is
// guarded, so a browser with no audio (or a headless screenshot run) simply stays silent
// instead of throwing.
export function createAudio() {
  let context = null;
  let muted = false;
  let cheerNoise = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      const length = context.sampleRate;
      cheerNoise = context.createBuffer(1, length, context.sampleRate);
      const data = cheerNoise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  /** Resume the context from a user gesture; callers ignore the result. */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function noise(seconds, volume, lowpass) {
    const ctx = ensure();
    if (ctx === null || muted || cheerNoise === null) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = cheerNoise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      source.stop(ctx.currentTime + seconds);
    } catch {
      // See tone().
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A kicked ball: a short low thump, louder with power. */
    kick(power) {
      tone(150 + 60 * power, 0.09, 'sine', 0.25 + 0.25 * power, 70);
      noise(0.05, 0.08, 900);
    },
    /** A soft bounce off a post or the boards. */
    bounce() {
      tone(220, 0.06, 'triangle', 0.12, 140);
    },
    /** The referee's whistle: one blast, or three for full time. */
    whistle(blasts) {
      for (let i = 0; i < blasts; i += 1) {
        const at = i * 0.28;
        setTimeout(() => tone(2350, 0.2, 'square', 0.06, 2250), at * 1000);
      }
    },
    /** A goal: rising cheer plus a little melody. */
    goal() {
      noise(1.4, 0.22, 2400);
      tone(523, 0.16, 'triangle', 0.16);
      setTimeout(() => tone(659, 0.16, 'triangle', 0.16), 140);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.18), 280);
    },
    click() {
      tone(660, 0.05, 'sine', 0.1);
    },
  };
}

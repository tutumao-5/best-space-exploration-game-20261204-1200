// Synthesized WebAudio sounds only: no audio files, no network. Everything is guarded,
// so a browser without audio (or a headless screenshot run) never breaks the game.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone({ type = 'sine', from = 440, to = null, seconds = 0.15, gain = 0.2, delay = 0 }) {
    if (!ensure() || muted) return;
    try {
      const t0 = context.currentTime + delay;
      const osc = context.createOscillator();
      const amp = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t0);
      if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
      amp.gain.setValueAtTime(0, t0);
      amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(amp);
      amp.connect(master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.05);
    } catch {
      // Sound is decoration: never let it stop the game.
    }
  }

  function noise({ seconds = 0.3, gain = 0.25, filterFreq = 1200, delay = 0 }) {
    if (!ensure() || muted) return;
    try {
      const t0 = context.currentTime + delay;
      const source = context.createBufferSource();
      source.buffer = noiseBuffer(seconds + 0.05);
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const amp = context.createGain();
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      source.connect(filter);
      filter.connect(amp);
      amp.connect(master);
      source.start(t0);
      source.stop(t0 + seconds + 0.05);
    } catch {
      // Sound is decoration: never let it stop the game.
    }
  }

  return {
    /** Call from any user gesture (start, key press) so the context is allowed to run. */
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (!muted) this.thrust(false);
    },
    isMuted() {
      return muted;
    },
    thrust(on) {
      if (!ensure()) return;
      try {
        if (on && !thrustNodes) {
          const source = context.createBufferSource();
          source.buffer = noiseBuffer(1);
          source.loop = true;
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          const amp = context.createGain();
          amp.gain.value = muted ? 0 : 0.08;
          source.connect(filter);
          filter.connect(amp);
          amp.connect(master);
          source.start();
          thrustNodes = { source, amp };
        } else if (!on && thrustNodes) {
          const nodes = thrustNodes;
          thrustNodes = null;
          nodes.amp.gain.linearRampToValueAtTime(0, context.currentTime + 0.12);
          nodes.source.stop(context.currentTime + 0.15);
        } else if (thrustNodes) {
          thrustNodes.amp.gain.value = muted ? 0 : 0.08;
        }
      } catch {
        thrustNodes = null;
      }
    },
    laser() {
      tone({ type: 'square', from: 880, to: 160, seconds: 0.16, gain: 0.14 });
      noise({ seconds: 0.08, gain: 0.08, filterFreq: 3200 });
    },
    pickup() {
      tone({ type: 'sine', from: 660, to: 990, seconds: 0.12, gain: 0.16 });
    },
    fuel() {
      tone({ type: 'sine', from: 392, to: 523, seconds: 0.14, gain: 0.14 });
      tone({ type: 'sine', from: 523, to: 659, seconds: 0.14, gain: 0.12, delay: 0.1 });
    },
    scanTick() {
      tone({ type: 'sine', from: 1200, to: 1200, seconds: 0.05, gain: 0.07 });
    },
    discovered() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        tone({ type: 'triangle', from: freq, seconds: 0.22, gain: 0.16, delay: i * 0.09 });
      });
    },
    hit() {
      noise({ seconds: 0.25, gain: 0.25, filterFreq: 900 });
      tone({ type: 'sawtooth', from: 160, to: 60, seconds: 0.25, gain: 0.14 });
    },
    explosion() {
      noise({ seconds: 0.7, gain: 0.4, filterFreq: 600 });
      tone({ type: 'sawtooth', from: 120, to: 30, seconds: 0.6, gain: 0.2 });
    },
    land() {
      [392, 523, 659].forEach((freq, i) => {
        tone({ type: 'triangle', from: freq, seconds: 0.3, gain: 0.16, delay: i * 0.12 });
      });
    },
    click() {
      tone({ type: 'sine', from: 700, seconds: 0.06, gain: 0.1 });
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((freq, i) => {
        tone({ type: 'triangle', from: freq, seconds: 0.35, gain: 0.16, delay: i * 0.11 });
      });
    },
  };
}

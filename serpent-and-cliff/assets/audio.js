/**
 * Procedural Web Audio FX engine for Serpent and Cliff.
 * Zero external audio assets. Strictly mutes when Free4Talk sets DISPLAY_MODE = MINIMIZED.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.userMuted = false;
    this.minimized = false;
    this.activeTimers = new Set();
  }

  get isSilenced() {
    return this.userMuted || this.minimized;
  }

  unlock() {
    if (this.isSilenced) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(this.ctx, 1.2);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setUserMuted(muted) {
    this.userMuted = Boolean(muted);
    this._syncGain();
  }

  setMinimized(minimized) {
    this.minimized = Boolean(minimized);
    this._syncGain();
    if (this.minimized) {
      this._clearTimers();
    }
  }

  dispose() {
    this._clearTimers();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }

  _syncGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.isSilenced ? 0 : 0.72, now, 0.02);
    if (this.isSilenced && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!this.isSilenced && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _clearTimers() {
    for (const id of this.activeTimers) {
      clearTimeout(id);
    }
    this.activeTimers.clear();
  }

  _createNoiseBuffer(ctx, durationSec) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _tone({
    freqStart,
    freqEnd = freqStart,
    duration = 0.12,
    delay = 0,
    type = 'triangle',
    gain = 0.18,
  }) {
    if (this.isSilenced) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
    }
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  _noiseBurst({
    delay = 0,
    duration = 0.1,
    filterType = 'bandpass',
    freqStart = 1800,
    freqEnd = freqStart,
    q = 2.4,
    gain = 0.2,
  }) {
    if (this.isSilenced) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const start = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, freqEnd), start + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + Math.min(0.025, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(start);
    src.stop(start + duration + 0.03);
  }

  playDiceRoll() {
    if (this.isSilenced) return;
    const clicks = [0, 0.075, 0.155, 0.24, 0.34, 0.45, 0.56];
    clicks.forEach((delay, idx) => {
      const pitch = 900 + Math.random() * 550 - idx * 45;
      this._noiseBurst({
        delay,
        duration: 0.038,
        filterType: 'bandpass',
        freqStart: pitch,
        q: 3.8,
        gain: 0.16 - idx * 0.012,
      });
      this._tone({
        freqStart: 310 + Math.random() * 90,
        freqEnd: 170,
        duration: 0.045,
        delay,
        type: 'triangle',
        gain: 0.09,
      });
    });
    // Landing wooden thud
    this._tone({
      freqStart: 190,
      freqEnd: 88,
      duration: 0.1,
      delay: 0.65,
      type: 'sine',
      gain: 0.22,
    });
  }

  playSixUnlock() {
    if (this.isSilenced) return;
    this._tone({ freqStart: 523.25, duration: 0.16, delay: 0, type: 'triangle', gain: 0.2 });
    this._tone({ freqStart: 659.25, duration: 0.18, delay: 0.08, type: 'triangle', gain: 0.22 });
    this._tone({ freqStart: 783.99, duration: 0.28, delay: 0.16, type: 'sine', gain: 0.24 });
  }

  playHop(stepIndex = 0) {
    if (this.isSilenced) return;
    const base = 320 + Math.min(stepIndex, 6) * 28;
    this._tone({
      freqStart: base,
      freqEnd: base * 0.72,
      duration: 0.075,
      type: 'triangle',
      gain: 0.14,
    });
    this._noiseBurst({
      duration: 0.025,
      freqStart: 1100,
      q: 2.5,
      gain: 0.05,
    });
  }

  playLadderClimb() {
    if (this.isSilenced) return;
    // Ascending pentatonic wooden marimba rungs
    const notes = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
    notes.forEach((freq, i) => {
      const delay = i * 0.09;
      this._tone({
        freqStart: freq,
        freqEnd: freq * 1.015,
        duration: 0.16,
        delay,
        type: 'triangle',
        gain: 0.19,
      });
      // Soft wooden rung tap
      this._noiseBurst({
        delay,
        duration: 0.032,
        filterType: 'bandpass',
        freqStart: 1350 + i * 95,
        q: 4.5,
        gain: 0.06,
      });
    });
    // Summit sparkle chord
    this._tone({ freqStart: 1046.5, duration: 0.34, delay: 0.64, type: 'sine', gain: 0.18 });
  }

  playSnakeHiss() {
    if (this.isSilenced) return;
    // Subtle strike thump
    this._tone({
      freqStart: 165,
      freqEnd: 58,
      duration: 0.15,
      type: 'sawtooth',
      gain: 0.14,
    });

    // Realistic dual-band forked-tongue hiss (sibilant burst + fluttering tail)
    this._noiseBurst({
      delay: 0.02,
      duration: 0.42,
      filterType: 'bandpass',
      freqStart: 5400,
      freqEnd: 3100,
      q: 3.2,
      gain: 0.28,
    });
    this._noiseBurst({
      delay: 0.05,
      duration: 0.56,
      filterType: 'highpass',
      freqStart: 4200,
      freqEnd: 2600,
      q: 1.4,
      gain: 0.16,
    });
    // Second short tongue-flick hiss
    this._noiseBurst({
      delay: 0.5,
      duration: 0.28,
      filterType: 'bandpass',
      freqStart: 6200,
      freqEnd: 3800,
      q: 4.0,
      gain: 0.2,
    });

    // Descending slide tone echoing the fall down the serpent
    this._tone({
      freqStart: 560,
      freqEnd: 135,
      duration: 0.72,
      delay: 0.14,
      type: 'sine',
      gain: 0.14,
    });
  }

  playTurnPass() {
    if (this.isSilenced) return;
    this._tone({ freqStart: 250, freqEnd: 185, duration: 0.11, type: 'sine', gain: 0.1 });
  }

  playVictory() {
    if (this.isSilenced) return;
    const fanfare = [
      { f: 523.25, d: 0.0, len: 0.22 },
      { f: 659.25, d: 0.11, len: 0.22 },
      { f: 783.99, d: 0.22, len: 0.26 },
      { f: 1046.5, d: 0.34, len: 0.62 },
      { f: 783.99, d: 0.34, len: 0.58 },
      { f: 659.25, d: 0.34, len: 0.58 },
    ];
    fanfare.forEach(({ f, d, len }) => {
      this._tone({
        freqStart: f,
        duration: len,
        delay: d,
        type: 'triangle',
        gain: 0.18,
      });
    });
  }
}

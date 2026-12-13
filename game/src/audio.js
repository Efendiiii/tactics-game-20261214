// ASHFALL LEGION — audio.js
// One job: synthesized sound. No audio files, no network — every effect
// is built from WebAudio oscillators and filtered noise at play time.

'use strict';

const AudioSys = {
  ctx: null,
  muted: false,
  _master: null,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this._master = this.ctx.createGain();
      this._master.gain.value = 0.22;
      this._master.connect(this.ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this._master) this._master.gain.value = this.muted ? 0 : 0.22;
    return this.muted;
  },

  // A short tone: freq slides from f0 to f1 over `dur` seconds.
  tone(f0, f1, dur, type, vol, when) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this._master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  // Filtered noise burst (swords, fire, footsteps).
  noise(dur, freq, vol, when, type) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type || 'bandpass';
    filt.frequency.value = freq || 1200;
    filt.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.4, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this._master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  },

  // ---- named effects, one per game event ----
  // Each effect is a few oscillators at most: cheap, and silent until the
  // player first clicks (browsers block audio before a gesture).
  click() { this.tone(660, 520, 0.06, 'triangle', 0.3); },
  select() { this.tone(520, 780, 0.09, 'triangle', 0.35); },
  step() { this.noise(0.07, 500, 0.25, 0, 'lowpass'); },
  slash() {
    this.noise(0.16, 2400, 0.5, 0, 'bandpass');
    this.tone(300, 90, 0.14, 'sawtooth', 0.22);
  },
  shoot() {
    this.tone(900, 240, 0.12, 'square', 0.2);
    this.noise(0.08, 3200, 0.3, 0, 'highpass');
  },
  miss() { this.tone(300, 180, 0.18, 'sine', 0.3); },
  shield() {
    this.tone(880, 880, 0.1, 'sine', 0.3);
    this.tone(1320, 1320, 0.14, 'sine', 0.22, 0.07);
  },
  fire() {
    this.noise(0.5, 900, 0.4, 0, 'lowpass');
    this.noise(0.3, 2600, 0.25, 0.1, 'bandpass');
  },
  // Oil hitting the stones: a wet splat under the crackle.
  oil() {
    this.noise(0.18, 300, 0.4, 0, 'lowpass');
    this.tone(220, 90, 0.16, 'sine', 0.3);
  },
  // Pin Shot: a bowstring snap, then the thunk of a rooted foe.
  pin() {
    this.tone(1100, 300, 0.1, 'square', 0.18);
    this.noise(0.1, 1800, 0.35, 0.02, 'bandpass');
    this.tone(160, 90, 0.16, 'triangle', 0.3, 0.08);
  },
  hurt() { this.tone(180, 70, 0.2, 'sawtooth', 0.35); },
  fall() {
    this.tone(220, 40, 0.5, 'sawtooth', 0.35);
    this.noise(0.3, 300, 0.3, 0.05, 'lowpass');
  },
  turn() { this.tone(440, 660, 0.1, 'triangle', 0.3); },
  victory() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, n, 0.28, 'triangle', 0.35, i * 0.13));
  },
  defeat() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => this.tone(n, n * 0.94, 0.34, 'sine', 0.3, i * 0.16));
  },
};

/**
 * Procedural Web Audio synthesizer for tactile workshop & contraption SFX.
 * Zero external audio assets needed — works offline and on GitHub Pages instantly.
 */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._lastPlayed = new Map();
    try {
      const saved = localStorage.getItem('contraption_lab_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // ignore storage errors
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    try {
      localStorage.setItem('contraption_lab_muted', String(this.muted));
    } catch {
      // ignore
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _throttle(key, minGapMs) {
    const now = performance.now();
    const prev = this._lastPlayed.get(key) || 0;
    if (now - prev < minGapMs) return false;
    this._lastPlayed.set(key, now);
    return true;
  }

  _noiseBuffer(durationSec = 0.25) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  play(kind, opts = {}) {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const vol = Math.min(1, Math.max(0.1, opts.volume ?? 0.7));

    switch (kind) {
      case 'place':
      case 'pickup': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(kind === 'place' ? 240 : 320, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'place' ? 140 : 480, now + 0.06);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
        break;
      }

      case 'rotate': {
        if (!this._throttle('rotate', 35)) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.03);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.04);
        break;
      }

      case 'bounce': {
        if (!this._throttle('bounce', 50)) return;
        const pitch = opts.pitch || 1.0;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210 * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(95 * pitch, now + 0.11);
        g.gain.setValueAtTime(0.18 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }

      case 'thud': {
        if (!this._throttle('thud', 65)) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        g.gain.setValueAtTime(0.26 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }

      case 'clack':
      case 'pin': {
        if (!this._throttle(kind, 35)) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        const base = kind === 'pin' ? 420 + Math.random() * 140 : 620 + Math.random() * 120;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.045);
        g.gain.setValueAtTime(0.1 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.055);
        break;
      }

      case 'boing': {
        if (!this._throttle('boing', 80)) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.24);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.34);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(filter).connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.38);
        break;
      }

      case 'bumper': {
        if (!this._throttle('bumper', 55)) return;
        [880, 1320].forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.015);
          osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.12);
          g.gain.setValueAtTime(0.16, now + idx * 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now + idx * 0.015);
          osc.stop(now + 0.24);
        });
        break;
      }

      case 'cannon': {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer(0.35);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(550, now);
        filter.frequency.exponentialRampToValueAtTime(80, now + 0.32);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.45, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        src.connect(filter).connect(g).connect(this.ctx.destination);
        src.start(now);

        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(140, now);
        sub.frequency.exponentialRampToValueAtTime(34, now + 0.26);
        sg.gain.setValueAtTime(0.35, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        sub.connect(sg).connect(this.ctx.destination);
        sub.start(now);
        sub.stop(now + 0.29);
        break;
      }

      case 'rocket': {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer(0.65);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.exponentialRampToValueAtTime(2200, now + 0.35);
        filter.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        src.connect(filter).connect(g).connect(this.ctx.destination);
        src.start(now);
        break;
      }

      case 'pop': {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer(0.08);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(750, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.35, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        src.connect(filter).connect(g).connect(this.ctx.destination);
        src.start(now);
        break;
      }

      case 'popper': {
        this.play('cannon');
        [660, 880, 1100, 1320].forEach((f, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + 0.05 + i * 0.03);
          g.gain.setValueAtTime(0.1, now + 0.05 + i * 0.03);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + i * 0.03);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now + 0.05 + i * 0.03);
          osc.stop(now + 0.24 + i * 0.03);
        });
        break;
      }

      case 'portal': {
        if (!this._throttle('portal', 80)) return;
        [340, 510].forEach((base, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base, now);
          osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.16);
          g.gain.setValueAtTime(0.14 - i * 0.03, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.22);
        });
        break;
      }

      case 'switch':
      case 'trapdoor': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(kind === 'switch' ? 760 : 280, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'switch' ? 420 : 120, now + 0.08);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }

      case 'star': {
        const count = opts.count || 1;
        const base = 587 * Math.pow(1.12, count - 1);
        [base, base * 1.25].forEach((f, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + i * 0.055);
          g.gain.setValueAtTime(0.16, now + i * 0.055);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now + i * 0.055);
          osc.stop(now + i * 0.055 + 0.24);
        });
        break;
      }

      case 'hoop': {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + i * 0.05);
          g.gain.setValueAtTime(0.15, now + i * 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.25);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now + i * 0.05);
          osc.stop(now + i * 0.05 + 0.27);
        });
        break;
      }

      case 'gong': {
        const freqs = [220, 311, 466, 622, 880];
        freqs.forEach((f, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 0.992, now + 1.1);
          g.gain.setValueAtTime(0.18 / (i + 1), now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 1.2);
        });
        break;
      }

      case 'victory': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((f, i) => {
          const t = now + i * 0.085;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.18, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.45);
        });
        break;
      }
    }
  }
}

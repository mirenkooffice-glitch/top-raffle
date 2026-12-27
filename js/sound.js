/* ==========================================================================
   Procedural Web Audio API Engine for «ТОПЬ»
   Zero external audio assets — tactile wooden/brass peg clicks + victory fanfare
   ========================================================================== */

(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastTickTime = 0;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
    }

    /**
     * Crisp mechanical peg click — modulated slightly by angular speed
     */
    playTick(speedRatio = 0.5) {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // Avoid overlapping clicks faster than 28ms
      if (now - this.lastTickTime < 0.028) return;
      this.lastTickTime = now;

      const clamped = Math.max(0, Math.min(1, speedRatio));

      // Short resonant metallic/wood transient
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'triangle';
      const baseFreq = 580 + clamped * 320;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.032);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150 + clamped * 600, now);
      filter.Q.setValueAtTime(2.2, now);

      const peakGain = 0.14 + clamped * 0.1;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.042);
    }

    /**
     * Noble brass-chime victory fanfare chord
     */
    playVictory() {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // Regal D-major arpeggio + warm fifth shimmer
      const notes = [
        { freq: 293.66, start: 0.0, dur: 0.75, vol: 0.14 },   // D4
        { freq: 369.99, start: 0.08, dur: 0.75, vol: 0.13 },  // F#4
        { freq: 440.0, start: 0.16, dur: 0.85, vol: 0.15 },   // A4
        { freq: 587.33, start: 0.25, dur: 1.35, vol: 0.18 },  // D5
        { freq: 739.99, start: 0.34, dur: 1.25, vol: 0.11 },  // F#5
        { freq: 880.0, start: 0.42, dur: 1.3, vol: 0.1 },     // A5
      ];

      notes.forEach((n) => {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(n.freq, now + n.start);
        osc2.frequency.setValueAtTime(n.freq * 2, now + n.start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2600, now + n.start);
        filter.frequency.exponentialRampToValueAtTime(900, now + n.start + n.dur);

        gain.gain.setValueAtTime(0.0008, now + n.start);
        gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + n.start + n.dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now + n.start);
        osc2.start(now + n.start);
        osc1.stop(now + n.start + n.dur + 0.05);
        osc2.stop(now + n.start + n.dur + 0.05);
      });
    }
  }

  global.TopSoundEngine = SoundEngine;
})(window);

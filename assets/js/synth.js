/* Lightweight event bus + opt-in Web Audio synth for tactile inference feedback. */
(() => {
  'use strict';

  /* ---------- pub/sub event bus ---------- */
  const listeners = new Map();
  const Bus = {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event)?.delete(fn);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      set.forEach(fn => {
        try { fn(payload); } catch (_) { /* isolate listener errors */ }
      });
    }
  };
  window.InferenceBus = Bus;

  /* ---------- opt-in Web Audio synth (muted by default) ---------- */
  const SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99];
  let ctx = null;
  let enabled = false;

  const ensureCtx = () => {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };

  const tone = (freq, dur = 0.09, type = 'triangle', gainPeak = 0.045, delay = 0, slideTo = null) => {
    if (!enabled) return;
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };

  const Synth = {
    isEnabled: () => enabled,
    setEnabled(next) {
      enabled = Boolean(next);
      document.documentElement.dataset.sfx = enabled ? 'on' : 'off';
      if (enabled) {
        ensureCtx();
        tone(392.0, 0.08, 'sine', 0.045, 0);
        tone(523.25, 0.11, 'triangle', 0.045, 0.06);
      }
      Bus.emit('sfx', { enabled });
      return enabled;
    },
    toggle() { return this.setEnabled(!enabled); },
    tick(ratio = 0.5) {
      const f = 320 + Math.max(0, Math.min(1, ratio)) * 420;
      tone(f, 0.035, 'sine', 0.024);
    },
    token(prob = 0.5, step = 0) {
      const idx = Math.min(SCALE.length - 1, Math.max(0, Math.round((1 - prob) * 5) + (step % 4)));
      const base = SCALE[idx];
      tone(base, 0.11, 'triangle', 0.05, 0, base * 1.03);
      tone(base * 2, 0.07, 'sine', 0.02, 0.02);
    },
    ripple() {
      tone(196, 0.22, 'sine', 0.04, 0, 110);
      tone(392, 0.14, 'triangle', 0.02, 0.03, 523.25);
    },
    ping(index = 0) {
      const f = SCALE[Math.abs(index) % SCALE.length];
      tone(f, 0.12, 'sine', 0.036);
    },
    overclock(on) {
      if (on) {
        [329.63, 440, 523.25, 659.25].forEach((f, i) => tone(f, 0.13, 'sawtooth', 0.025, i * 0.045));
      } else {
        [523.25, 392, 261.63].forEach((f, i) => tone(f, 0.1, 'triangle', 0.03, i * 0.04));
      }
    },
    cheer() {
      [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, 0.14, 'triangle', 0.038, i * 0.06));
    }
  };
  window.InferenceSynth = Synth;
})();

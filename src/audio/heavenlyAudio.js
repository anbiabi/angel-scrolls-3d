const MUTED_KEY = 'angel_scrolls_3d_muted_v1';

/**
 * Zero-dependency Web Audio API synthesizer for heavenly harp/celesta chimes,
 * angelic milestone arpeggios, gentle timer ticks, and victory fanfare.
 */
export class HeavenlyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTED_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTED_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // Optional preference
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Soft chime for pause and resume transitions.
   */
  playPause(paused) {
    const notes = paused ? [659.25, 523.25] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      this._playTone(freq, idx * 0.075, 0.24, { type: 'sine', gain: 0.06, attack: 0.008 });
    });
  }

  _playTone(freq, startOffset, duration, { type = 'sine', gain = 0.14, attack = 0.015 } = {}) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /**
   * Warm harp/celesta chord that gently rises in pitch as progress (1..66) grows.
   */
  playBookGathered(bookOrder = 1) {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const base = pentatonic[(bookOrder - 1) % pentatonic.length];
    const shimmer = base * 1.5;
    const octave = base * 2;

    this._playTone(base, 0, 0.45, { type: 'triangle', gain: 0.14 });
    this._playTone(shimmer, 0.04, 0.5, { type: 'sine', gain: 0.1 });
    this._playTone(octave, 0.08, 0.6, { type: 'sine', gain: 0.07 });
  }

  /**
   * Rising angelic arpeggio for division / Testament milestones.
   */
  playMilestone() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      this._playTone(freq, idx * 0.07, 0.75, { type: 'sine', gain: 0.12 });
      this._playTone(freq * 0.5, idx * 0.07, 0.75, { type: 'triangle', gain: 0.05 });
    });
  }

  /**
   * Soft crystal tick when the 6-second timer is under 2 seconds.
   */
  playTimerTick() {
    this._playTone(1174.66, 0, 0.09, { type: 'sine', gain: 0.06, attack: 0.005 });
  }

  /**
   * Gentle descending chime on wrong order, timeout, or collision.
   */
  playGameOver() {
    const notes = [440, 392, 329.63, 261.63];
    notes.forEach((freq, idx) => {
      this._playTone(freq, idx * 0.1, 0.45, { type: 'triangle', gain: 0.11 });
    });
  }

  /**
   * Radiant 66/66 Victory fanfare.
   */
  playVictory() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    fanfare.forEach((freq, idx) => {
      this._playTone(freq, idx * 0.09, 1.1, { type: 'sine', gain: 0.13 });
      this._playTone(freq * 0.5, idx * 0.09, 1.1, { type: 'triangle', gain: 0.07 });
    });
  }
}

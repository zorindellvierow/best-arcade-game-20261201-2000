// Synthesised sound effects for Prism Break. No audio files: every sound is
// a short WebAudio oscillator blip, created on first use (browsers require a
// user gesture before audio starts, so a silent page is the normal case).

export class Sfx {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  // Lazily open the audio context; returns null when audio is unavailable.
  context() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  // One short tone: frequency slides from `from` to `to` over `dur` seconds.
  tone(from, to, dur, type, vol) {
    const ctx = this.context();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(from, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Sound is decoration; a failure must never break the game.
    }
  }

  toggleMute() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  launch() { this.tone(280, 560, 0.12, 'sine', 0.09); }
  paddle() { this.tone(210, 170, 0.07, 'square', 0.07); }
  wall() { this.tone(150, 120, 0.05, 'square', 0.05); }

  // Brick pitch climbs with the combo multiplier, so a hot streak sounds hot.
  brick(multiplier) {
    const base = 420 + 90 * Math.min(5, multiplier || 1);
    this.tone(base, base * 1.6, 0.09, 'sine', 0.09);
  }

  power() {
    this.tone(520, 520, 0.07, 'sine', 0.08);
    setTimeout(() => this.tone(780, 780, 0.07, 'sine', 0.08), 70);
    setTimeout(() => this.tone(1040, 1040, 0.1, 'sine', 0.08), 140);
  }

  loseLife() { this.tone(320, 70, 0.45, 'sawtooth', 0.09); }

  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, f, 0.12, 'triangle', 0.09), i * 90);
    });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => this.tone(f, f * 0.9, 0.22, 'triangle', 0.1), i * 160);
    });
  }
}

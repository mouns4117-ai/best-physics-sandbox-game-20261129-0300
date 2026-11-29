// Tumbleworks — the sounds: short synthesized blips from WebAudio, no audio
// files, so the game loads nothing over the network and stays silent until
// the player first interacts (browsers demand a gesture before sound).

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** One short tone: a frequency that slides, for a set length and volume. */
  tone(from, to, seconds, volume, type = 'sine') {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  place() {
    this.tone(320, 240, 0.08, 0.12, 'triangle');
  }

  snap() {
    this.tone(180, 60, 0.16, 0.2, 'sawtooth');
  }

  boom() {
    this.tone(120, 30, 0.5, 0.35, 'sawtooth');
    this.tone(90, 24, 0.6, 0.25, 'square');
  }

  win() {
    this.tone(523, 523, 0.12, 0.16, 'triangle');
    setTimeout(() => this.tone(659, 659, 0.12, 0.16, 'triangle'), 110);
    setTimeout(() => this.tone(784, 784, 0.22, 0.18, 'triangle'), 220);
  }

  click() {
    this.tone(700, 500, 0.05, 0.08, 'square');
  }
}

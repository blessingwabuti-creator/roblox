class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType = 'triangle', gain = 0.08, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  jump() {
    this.tone(240, 520, 0.14, 'triangle', 0.07);
  }

  bounce() {
    this.tone(180, 680, 0.24, 'sine', 0.1);
    this.tone(360, 880, 0.18, 'triangle', 0.05, 0.04);
  }

  coin() {
    this.tone(880, 880, 0.09, 'sine', 0.08, 0);
    this.tone(1318, 1318, 0.18, 'sine', 0.08, 0.065);
  }

  checkpoint() {
    this.tone(523, 523, 0.12, 'triangle', 0.08, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.08, 0.08);
    this.tone(784, 784, 0.22, 'triangle', 0.09, 0.16);
  }

  win() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this.tone(n, n, 0.24, 'triangle', 0.09, i * 0.08));
  }

  placeBlock() {
    this.tone(280, 420, 0.065, 'square', 0.04);
  }

  removeBlock() {
    this.tone(240, 110, 0.08, 'triangle', 0.06);
  }

  respawn() {
    this.tone(420, 150, 0.22, 'sawtooth', 0.05);
  }

  emote() {
    this.tone(480, 680, 0.09, 'sine', 0.06, 0);
    this.tone(640, 860, 0.12, 'sine', 0.06, 0.08);
  }

  chat() {
    this.tone(720, 840, 0.06, 'sine', 0.03);
  }
}

export const sfx = new SoundFX();

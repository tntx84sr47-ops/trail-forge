export type SfxMaterial = 'wood' | 'stone' | 'grass' | 'metal';

/** Tiny synthesized action sounds (no assets): hits by material, tree crack, craft and build. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  master = 0.8;
  muted = false;
  /** Names of every sound played, for tests. */
  readonly log: string[] = [];

  private ensure(): AudioContext | null {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  unlockOnGesture(): void {
    const unlock = () => this.ensure();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('touchstart', unlock, { once: true, passive: true });
  }

  private noiseBuf(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const len = ctx.sampleRate;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      let seed = 1234567;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        d[i] = (seed / 0x7fffffff) * 2 - 1;
      }
      this.noise = b;
    }
    return this.noise;
  }

  private burst(ctx: AudioContext, t: number, o: { type: BiquadFilterType; freq: number; q?: number; dur: number; gain: number; attack?: number }): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf(ctx);
    const f = ctx.createBiquadFilter();
    f.type = o.type;
    f.frequency.value = o.freq;
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    const peak = o.gain * this.master;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + (o.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t, Math.random() * 0.5);
    src.stop(t + o.dur + 0.05);
  }

  private tone(ctx: AudioContext, t: number, o: { freq: number; to?: number; dur: number; gain: number; type?: OscillatorType }): void {
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    const g = ctx.createGain();
    const peak = o.gain * this.master;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  private play(name: string, fn: (ctx: AudioContext, t: number) => void): void {
    this.log.push(name);
    if (this.log.length > 64) this.log.shift();
    if (this.muted || this.master <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    fn(ctx, ctx.currentTime + 0.001);
  }

  hit(material: SfxMaterial): void {
    this.play(`hit-${material}`, (ctx, t) => {
      if (material === 'wood') {
        this.burst(ctx, t, { type: 'bandpass', freq: 520, q: 1.4, dur: 0.14, gain: 0.9 });
        this.tone(ctx, t, { freq: 190, to: 90, dur: 0.12, gain: 0.5 });
      } else if (material === 'stone') {
        this.burst(ctx, t, { type: 'highpass', freq: 2400, q: 0.8, dur: 0.07, gain: 0.7 });
        this.tone(ctx, t, { freq: 1900, to: 1500, dur: 0.09, gain: 0.25, type: 'triangle' });
      } else if (material === 'metal') {
        this.tone(ctx, t, { freq: 1250, to: 1100, dur: 0.16, gain: 0.3, type: 'triangle' });
        this.burst(ctx, t, { type: 'highpass', freq: 3000, dur: 0.05, gain: 0.4 });
      } else {
        this.burst(ctx, t, { type: 'highpass', freq: 1500, q: 0.5, dur: 0.22, gain: 0.45, attack: 0.03 });
      }
    });
  }

  treeFall(): void {
    this.play('tree-fall', (ctx, t) => {
      this.burst(ctx, t, { type: 'bandpass', freq: 900, q: 3, dur: 0.1, gain: 1 });
      this.burst(ctx, t + 0.28, { type: 'lowpass', freq: 380, dur: 0.55, gain: 1, attack: 0.02 });
      this.tone(ctx, t + 0.3, { freq: 110, to: 45, dur: 0.5, gain: 0.7 });
    });
  }

  craft(): void {
    this.play('craft', (ctx, t) => {
      for (let i = 0; i < 3; i++) this.burst(ctx, t + i * 0.11, { type: 'bandpass', freq: 1700 + i * 200, q: 4, dur: 0.07, gain: 0.55 });
      this.tone(ctx, t + 0.38, { freq: 880, dur: 0.28, gain: 0.22 });
      this.tone(ctx, t + 0.46, { freq: 1320, dur: 0.3, gain: 0.18 });
    });
  }

  build(): void {
    this.play('build', (ctx, t) => {
      this.burst(ctx, t, { type: 'lowpass', freq: 420, dur: 0.25, gain: 1 });
      this.tone(ctx, t, { freq: 140, to: 60, dur: 0.22, gain: 0.7 });
      this.burst(ctx, t + 0.16, { type: 'bandpass', freq: 600, q: 1.2, dur: 0.12, gain: 0.7 });
    });
  }

  pickup(): void {
    this.play('pickup', (ctx, t) => {
      this.tone(ctx, t, { freq: 660, to: 990, dur: 0.12, gain: 0.2 });
    });
  }
}

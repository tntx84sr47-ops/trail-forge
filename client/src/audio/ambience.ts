import { ambiencePlan, STEP_GAIN, type BedName, type Surface } from '@shared/audio-plan.ts';

/**
 * Fully procedural ambience, footsteps, UI clicks and three quiet generative tracks (Web Audio, no asset files,
 * nothing to license). Starts only after the first touch. Everything is driven by `ambiencePlan` from shared/.
 */

const BED_NAMES: BedName[] = ['wind', 'rain', 'water', 'birds', 'night', 'frogs', 'cicadas'];

/** Music: slow, soft pads. Each track is a mode and a mood: day, night, rain. */
const TRACKS: { root: number; scale: number[]; gap: [number, number] }[] = [
  { root: 261.63, scale: [0, 2, 4, 7, 9, 12, 14], gap: [2.6, 4.4] },
  { root: 220, scale: [0, 3, 5, 7, 10, 12], gap: [3.4, 5.6] },
  { root: 196, scale: [0, 2, 5, 7, 9, 12], gap: [3, 5] },
];

export class Ambience {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private beds = new Map<BedName, GainNode>();
  private bedTarget: Record<BedName, number> = { wind: 0, rain: 0, water: 0, birds: 0, night: 0, frogs: 0, cicadas: 0 };
  private enabled = true;
  private master = 0.35;
  private unlocked = false;
  private lastFoot = 0;
  private musicTrack = -1;
  private musicWanted = false;
  private timers: number[] = [];
  /** Every sound class played, newest last — for tests. */
  readonly log: string[] = [];
  private logged = new Set<string>();

  private note(name: string): void {
    this.log.push(name);
    if (this.log.length > 80) this.log.shift();
    this.logged.add(name);
  }

  /** Test probe: beds with a non-zero target level, current music track, distinct sound classes seen. */
  probe(): { beds: Partial<Record<BedName, number>>; track: number; seen: string[]; running: boolean } {
    const beds: Partial<Record<BedName, number>> = {};
    for (const k of BED_NAMES) if (this.bedTarget[k] > 0.001) beds[k] = +this.bedTarget[k].toFixed(3);
    return { beds, track: this.musicTrack, seen: [...this.logged], running: !!this.ctx && this.unlocked && this.enabled };
  }

  async ensure(): Promise<void> {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.bus = this.ctx.createGain();
      this.bus.gain.value = this.master;
      this.bus.connect(this.ctx.destination);
    }
    this.unlocked = true;
    this.buildBeds();
    if (this.ctx.state === 'suspended') {
      await Promise.race([this.ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 800))]);
    }
  }

  setMaster(v: number): void {
    this.master = Math.max(0, Math.min(1, v));
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(this.master, this.ctx.currentTime, 0.1);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.bus && this.ctx) this.bus.gain.setTargetAtTime(on ? this.master : 0, this.ctx.currentTime, 0.1);
    if (!on) this.clearTimers();
    else if (this.musicWanted && this.musicTrack >= 0) void this.startMusic(this.musicTrack);
  }

  private noiseBuf(): AudioBuffer {
    if (!this.noise) {
      const ctx = this.ctx!;
      const len = ctx.sampleRate * 3;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      let seed = 987654321;
      let last = 0;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const w = (seed / 0x7fffffff) * 2 - 1;
        last = last * 0.96 + w * 0.2;
        d[i] = last;
      }
      this.noise = b;
    }
    return this.noise;
  }

  private loopNoise(chain: (BiquadFilterNode | GainNode)[], lfo?: { rate: number; depth: number }): GainNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf();
    src.loop = true;
    src.loopStart = Math.random();
    let node: AudioNode = src;
    for (const n of chain) {
      node.connect(n);
      node = n;
    }
    const out = ctx.createGain();
    out.gain.value = 0;
    node.connect(out);
    out.connect(this.bus!);
    if (lfo) {
      const osc = ctx.createOscillator();
      osc.frequency.value = lfo.rate;
      const depth = ctx.createGain();
      depth.gain.value = lfo.depth;
      osc.connect(depth).connect(out.gain);
      osc.start();
    }
    src.start();
    return out;
  }

  private filter(type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  private buildBeds(): void {
    if (!this.ctx || this.beds.size) return;
    this.beds.set('wind', this.loopNoise([this.filter('lowpass', 520)], { rate: 0.11, depth: 0.03 }));
    this.beds.set('rain', this.loopNoise([this.filter('highpass', 1400), this.filter('lowpass', 7000)]));
    this.beds.set('water', this.loopNoise([this.filter('bandpass', 650, 0.8)], { rate: 0.2, depth: 0.02 }));
    // Chirping layers are scheduled one voice at a time; their node only holds the layer level.
    for (const k of ['birds', 'night', 'frogs', 'cicadas'] as const) {
      const g = this.ctx.createGain();
      g.gain.value = 0;
      g.connect(this.bus!);
      this.beds.set(k, g);
    }
    this.scheduleVoices();
  }

  private level(k: BedName): number {
    return this.beds.get(k)?.gain.value ?? 0;
  }

  private voice(layer: BedName, freqs: number[], opts: { type: OscillatorType; dur: number; gain: number; slide?: number }): void {
    const ctx = this.ctx;
    const bed = this.beds.get(layer);
    if (!ctx || !bed) return;
    const t = ctx.currentTime + 0.01;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = opts.type;
      const t0 = t + i * (opts.dur * 0.9);
      osc.frequency.setValueAtTime(f, t0);
      if (opts.slide) osc.frequency.exponentialRampToValueAtTime(f * opts.slide, t0 + opts.dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(opts.gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
      osc.connect(g).connect(bed);
      osc.start(t0);
      osc.stop(t0 + opts.dur + 0.05);
    });
    this.note(`bed-${layer}`);
  }

  private scheduleVoices(): void {
    const loop = (layer: BedName, minMs: number, maxMs: number, fire: () => void) => {
      const tick = () => {
        if (this.enabled && this.level(layer) > 0.01) fire();
        this.timers.push(window.setTimeout(tick, minMs + Math.random() * (maxMs - minMs)));
      };
      this.timers.push(window.setTimeout(tick, 400 + Math.random() * 1200));
    };
    loop('birds', 1400, 4200, () => {
      const base = 2400 + Math.random() * 1600;
      this.voice('birds', [base, base * 1.25, base * 0.9].slice(0, 2 + Math.floor(Math.random() * 2)), { type: 'sine', dur: 0.11, gain: 0.5, slide: 1.12 });
    });
    loop('night', 120, 260, () => this.voice('night', [4300, 4300], { type: 'sine', dur: 0.05, gain: 0.25 }));
    loop('frogs', 500, 1500, () => {
      const f = 150 + Math.random() * 90;
      this.voice('frogs', [f, f * 1.1, f], { type: 'square', dur: 0.09, gain: 0.18 });
    });
    loop('cicadas', 700, 1500, () => this.voice('cicadas', [5200, 5400, 5200, 5400, 5200], { type: 'sawtooth', dur: 0.05, gain: 0.05 }));
  }

  private clearTimers(): void {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
    this.musicVoiceTimer = 0;
  }

  /** Drive beds and the music track from the world. Cheap and idempotent: call every frame. */
  sync(args: {
    mapId: 'moontrail' | 'florida';
    weather: 'clear' | 'rain' | 'storm' | 'fog';
    timeOfDay: number;
    season: 'wet' | 'dry';
    nearWater: boolean;
  }): void {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const plan = ambiencePlan(args.mapId, args.weather, args.timeOfDay, args.season, args.nearWater);
    for (const k of BED_NAMES) {
      const next = plan.beds[k];
      if (Math.abs(next - this.bedTarget[k]) < 0.002) continue;
      this.bedTarget[k] = next;
      this.beds.get(k)?.gain.setTargetAtTime(next * 0.5, this.ctx.currentTime, 1.2);
    }
    if (this.musicWanted && plan.track !== this.musicTrack) void this.startMusic(plan.track);
  }

  private musicVoiceTimer = 0;

  async startMusic(track = 0): Promise<void> {
    this.musicWanted = true;
    if (!this.enabled || !this.unlocked) {
      this.musicTrack = track;
      return;
    }
    await this.ensure();
    if (!this.ctx || !this.bus) return;
    this.musicTrack = ((track % TRACKS.length) + TRACKS.length) % TRACKS.length;
    window.clearTimeout(this.musicVoiceTimer);
    const tr = TRACKS[this.musicTrack]!;
    const idx = this.musicTrack;
    const play = () => {
      if (this.musicTrack !== idx || !this.ctx || !this.bus) return;
      if (this.enabled) this.pad(tr.root, tr.scale);
      this.musicVoiceTimer = window.setTimeout(play, (tr.gap[0] + Math.random() * (tr.gap[1] - tr.gap[0])) * 1000);
    };
    play();
  }

  private pad(root: number, scale: number[]): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + 0.02;
    const degree = scale[Math.floor(Math.random() * scale.length)]!;
    const f = root * Math.pow(2, degree / 12) * (Math.random() < 0.25 ? 0.5 : 1);
    for (const [mul, gain] of [
      [1, 0.5],
      [2.005, 0.12],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f * mul;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 * gain, t + 1.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
      osc.connect(g).connect(this.bus!);
      osc.start(t);
      osc.stop(t + 5.7);
    }
    this.note(`music-${this.musicTrack}`);
  }

  private burst(o: { type: BiquadFilterType; freq: number; q?: number; dur: number; gain: number; delay?: number }): void {
    const ctx = this.ctx;
    if (!ctx || !this.bus) return;
    const t = ctx.currentTime + (o.delay ?? 0) + 0.001;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf();
    const f = this.filter(o.type, o.freq, o.q ?? 1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f).connect(g).connect(this.bus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + o.dur + 0.05);
  }

  private blip(freq: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx;
    if (!ctx || !this.bus) return;
    const t = ctx.currentTime + 0.001;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  footstep(surface: Surface = 'grass'): void {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastFoot < 180) return;
    this.lastFoot = now;
    const g = STEP_GAIN[surface];
    if (surface === 'grass') this.burst({ type: 'bandpass', freq: 1700, q: 0.9, dur: 0.11, gain: g });
    else if (surface === 'sand') this.burst({ type: 'lowpass', freq: 900, dur: 0.17, gain: g });
    else if (surface === 'stone') {
      this.burst({ type: 'highpass', freq: 2600, dur: 0.06, gain: g });
      this.blip(1500, 1100, 0.05, g * 0.3, 'triangle');
    } else if (surface === 'wood') {
      this.burst({ type: 'bandpass', freq: 420, q: 1.6, dur: 0.1, gain: g });
      this.blip(170, 95, 0.09, g * 0.8);
    } else this.burst({ type: 'bandpass', freq: 1200, q: 0.7, dur: 0.26, gain: g, delay: 0.005 });
    this.note(`step-${surface}`);
  }

  click(): void {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    this.blip(520, 760, 0.07, 0.12, 'triangle');
    this.note('ui-click');
  }

  /** Distant thunder: lightning flash first, the rumble comes later the farther it was. */
  thunder(distance: number): void {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const delay = Math.min(4, distance / 80);
    this.burst({ type: 'lowpass', freq: 220, q: 0.7, dur: 2.4, gain: Math.max(0.1, 0.5 - distance / 220), delay });
    this.blip(70, 38, 1.6, 0.18);
    this.note('thunder');
  }
}

/** CC0 ambience + music (procedural WAV loops under public/assets/audio). Starts only after first touch. */

type Bed = 'wind' | 'birds' | 'rain' | 'water' | 'night';

export class Ambience {
  private ctx: AudioContext | null = null;
  private beds = new Map<Bed, { src: AudioBufferSourceNode; gain: GainNode }>();
  private buffers = new Map<string, AudioBuffer>();
  private enabled = true;
  private master = 0.35;
  private musicSrc: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private musicIndex = 0;
  private unlocked = false;
  private lastFoot = 0;

  async ensure() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.unlocked = true;
  }

  setMaster(v: number) {
    this.master = Math.max(0, Math.min(1, v));
    for (const b of this.beds.values()) b.gain.gain.value = Math.min(0.6, b.gain.gain.value) * this.master;
    if (this.musicGain) this.musicGain.gain.value = 0.18 * this.master;
  }

  private async load(name: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(name)) return this.buffers.get(name)!;
    try {
      const res = await fetch(`./assets/audio/${name}.wav`);
      if (!res.ok) return null;
      const raw = await res.arrayBuffer();
      await this.ensure();
      const buf = await this.ctx!.decodeAudioData(raw.slice(0));
      this.buffers.set(name, buf);
      return buf;
    } catch {
      return null;
    }
  }

  private async startBed(name: Bed, volume: number) {
    if (!this.enabled || !this.unlocked) return;
    await this.ensure();
    const buf = await this.load(name);
    if (!buf || !this.ctx) return;
    this.stopBed(name);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = volume * this.master;
    src.connect(gain).connect(this.ctx.destination);
    src.start();
    this.beds.set(name, { src, gain });
  }

  private stopBed(name: Bed) {
    const b = this.beds.get(name);
    if (!b) return;
    try {
      b.src.stop();
    } catch {
      /* already stopped */
    }
    this.beds.delete(name);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) {
      for (const k of [...this.beds.keys()]) this.stopBed(k);
      this.stopMusic();
    }
  }

  /** Sync beds to weather / time of day. */
  async sync(weather: 'clear' | 'rain' | 'storm' | 'fog', timeOfDay: number) {
    if (!this.enabled || !this.unlocked) return;
    const day = timeOfDay > 0.22 && timeOfDay < 0.78;
    await this.startBed('wind', weather === 'storm' ? 0.55 : weather === 'fog' ? 0.2 : 0.28);
    await this.startBed('water', 0.12);
    if (day && (weather === 'clear' || weather === 'fog')) await this.startBed('birds', weather === 'fog' ? 0.1 : 0.22);
    else this.stopBed('birds');
    if (!day) await this.startBed('night', 0.2);
    else this.stopBed('night');
    if (weather === 'rain' || weather === 'storm') await this.startBed('rain', weather === 'storm' ? 0.5 : 0.32);
    else this.stopBed('rain');
  }

  async startMusic(track = 0) {
    if (!this.enabled || !this.unlocked) return;
    await this.ensure();
    const names = ['music1', 'music2', 'music3'];
    this.musicIndex = ((track % names.length) + names.length) % names.length;
    const buf = await this.load(names[this.musicIndex]!);
    if (!buf || !this.ctx) return;
    this.stopMusic();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.18 * this.master;
    src.connect(gain).connect(this.ctx.destination);
    src.start();
    this.musicSrc = src;
    this.musicGain = gain;
  }

  private stopMusic() {
    if (!this.musicSrc) return;
    try {
      this.musicSrc.stop();
    } catch {
      /* */
    }
    this.musicSrc = null;
    this.musicGain = null;
  }

  async footstep(surface: 'grass' | 'stone' | 'wood' = 'grass') {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastFoot < 280) return;
    this.lastFoot = now;
    const buf = await this.load(surface === 'stone' ? 'foot_stone' : surface === 'wood' ? 'foot_wood' : 'foot_grass');
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.28 * this.master;
    src.connect(gain).connect(this.ctx.destination);
    src.start();
  }

  async click() {
    if (!this.enabled || !this.unlocked) return;
    await this.ensure();
    const buf = await this.load('ui-click');
    if (!buf || !this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.4 * this.master;
    src.connect(gain).connect(this.ctx.destination);
    src.start();
  }
}

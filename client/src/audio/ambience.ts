/** Minimal CC0 ambience player (original WAV loops under public/assets/audio). */

type Bed = 'wind' | 'birds' | 'rain';

export class Ambience {
  private ctx: AudioContext | null = null;
  private beds = new Map<Bed, { src: AudioBufferSourceNode; gain: GainNode }>();
  private buffers = new Map<string, AudioBuffer>();
  private enabled = true;
  private master = 0.35;

  async ensure() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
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
    if (!this.enabled) return;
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
    }
  }

  /** Sync beds to weather / time of day. */
  async sync(weather: 'clear' | 'rain' | 'storm' | 'fog', timeOfDay: number) {
    if (!this.enabled) return;
    const day = timeOfDay > 0.22 && timeOfDay < 0.78;
    await this.startBed('wind', weather === 'storm' ? 0.55 : weather === 'fog' ? 0.2 : 0.28);
    if (day && (weather === 'clear' || weather === 'fog')) await this.startBed('birds', weather === 'fog' ? 0.1 : 0.22);
    else this.stopBed('birds');
    if (weather === 'rain' || weather === 'storm') await this.startBed('rain', weather === 'storm' ? 0.5 : 0.32);
    else this.stopBed('rain');
  }

  async click() {
    if (!this.enabled) return;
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

/**
 * Stub shared/ API until Claude ships the real game core.
 * Contract (do not invent alternate shapes — extend via docs/requests.md):
 *   const game = createGame({ seed, mapId, save })
 *   game.command({ type, ... })
 *   game.tick(dt)
 *   game.state  (read-only)
 *   game.events
 *   game.heightAt(x, z)
 */

export type MapId = 'moontrail' | 'florida';

export type GameCommand =
  | { type: 'move'; x: number; z: number; sprint?: boolean }
  | { type: 'look'; yaw: number; pitch: number }
  | { type: 'jump' }
  | { type: 'crouch'; on: boolean }
  | { type: 'action' }
  | { type: 'setCharacter'; id: 'jacqueline' | 'adam' }
  | { type: 'setCameraMode'; mode: 'third' | 'first' };

export type GameEvent =
  | { type: 'land'; soft: boolean }
  | { type: 'splash' }
  | { type: 'interact'; targetId: string }
  | { type: 'toast'; key: string };

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GameState {
  seed: number;
  mapId: MapId;
  timeOfDay: number;
  player: {
    id: 'jacqueline' | 'adam';
    position: Vec3;
    velocity: Vec3;
    yaw: number;
    pitch: number;
    grounded: boolean;
    crouching: boolean;
    sprinting: boolean;
    inWater: boolean;
    anim: string;
  };
  cameraMode: 'third' | 'first';
  camp: Vec3;
  lake: Vec3;
}

export interface Game {
  readonly state: GameState;
  readonly events: GameEvent[];
  heightAt(x: number, z: number): number;
  command(cmd: GameCommand): void;
  tick(dt: number): void;
  drainEvents(): GameEvent[];
}

export interface CreateGameOpts {
  seed?: number;
  mapId?: MapId;
  save?: unknown;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function noise2(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi * 374761 + zi * 668265 + seed);
  const b = hash((xi + 1) * 374761 + zi * 668265 + seed);
  const c = hash(xi * 374761 + (zi + 1) * 668265 + seed);
  const d = hash((xi + 1) * 374761 + (zi + 1) * 668265 + seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, z: number, seed: number): number {
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < 5; i++) {
    sum += noise2(x * freq, z * freq, seed + i * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export function createGame(opts: CreateGameOpts = {}): Game {
  const seed = opts.seed ?? 42;
  const mapId: MapId = opts.mapId ?? 'moontrail';
  const camp = { x: 0, y: 0, z: 0 };
  const lake = { x: 180, y: 0, z: -120 };

  const heightAt = (x: number, z: number): number => {
    const dx = x - lake.x;
    const dz = z - lake.z;
    const lakeDist = Math.hypot(dx, dz);
    const bowl = Math.max(0, 1 - lakeDist / 95);
    const rolling = (fbm(x * 0.004, z * 0.004, seed) - 0.5) * 28;
    const ridges = (fbm(x * 0.012 + 20, z * 0.012, seed + 3) - 0.5) * 10;
    const base = 8 + rolling + ridges;
    const waterCut = bowl * bowl * 14;
    return base - waterCut;
  };

  camp.y = heightAt(camp.x, camp.z);
  lake.y = heightAt(lake.x, lake.z) + 0.2;

  const state: GameState = {
    seed,
    mapId,
    timeOfDay: 0.38,
    player: {
      id: 'jacqueline',
      position: { x: camp.x, y: camp.y + 1.0, z: camp.z + 4 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0.12,
      grounded: true,
      crouching: false,
      sprinting: false,
      inWater: false,
      anim: 'idle',
    },
    cameraMode: 'third',
    camp: { ...camp },
    lake: { ...lake },
  };

  let moveX = 0;
  let moveZ = 0;
  let wantJump = false;
  const pending: GameEvent[] = [];

  const waterLevel = (() => {
    // Approximate shoreline height near lake center
    return heightAt(lake.x + 70, lake.z) - 1.5;
  })();

  const api: Game = {
    get state() {
      return state;
    },
    get events() {
      return pending;
    },
    heightAt,
    command(cmd) {
      switch (cmd.type) {
        case 'move':
          moveX = cmd.x;
          moveZ = cmd.z;
          state.player.sprinting = !!cmd.sprint && Math.hypot(cmd.x, cmd.z) > 0.2;
          break;
        case 'look':
          state.player.yaw = cmd.yaw;
          state.player.pitch = Math.max(-1.2, Math.min(1.2, cmd.pitch));
          break;
        case 'jump':
          wantJump = true;
          break;
        case 'crouch':
          state.player.crouching = cmd.on;
          break;
        case 'action':
          pending.push({ type: 'interact', targetId: 'world' });
          break;
        case 'setCharacter':
          state.player.id = cmd.id;
          break;
        case 'setCameraMode':
          state.cameraMode = cmd.mode;
          break;
      }
    },
    tick(dt) {
      const p = state.player;
      const groundedBefore = p.grounded;
      const speed =
        (p.crouching ? 1.6 : p.sprinting ? 6.4 : 3.8) *
        (p.id === 'jacqueline' ? 0.92 : 0.85);

      const inputLen = Math.hypot(moveX, moveZ);
      let ix = 0;
      let iz = 0;
      if (inputLen > 0.001) {
        ix = moveX / inputLen;
        iz = moveZ / inputLen;
      }

      const sin = Math.sin(p.yaw);
      const cos = Math.cos(p.yaw);
      const wishX = ix * cos + iz * sin;
      const wishZ = -ix * sin + iz * cos;

      p.velocity.x = wishX * speed * Math.min(1, inputLen);
      p.velocity.z = wishZ * speed * Math.min(1, inputLen);

      if (wantJump && p.grounded && !p.crouching) {
        p.velocity.y = 6.2;
        p.grounded = false;
      }
      wantJump = false;

      p.velocity.y -= 18 * dt;
      p.position.x += p.velocity.x * dt;
      p.position.z += p.velocity.z * dt;
      p.position.y += p.velocity.y * dt;

      // Soft world bounds 1600×1600 centered at 0
      const half = 800;
      p.position.x = Math.max(-half, Math.min(half, p.position.x));
      p.position.z = Math.max(-half, Math.min(half, p.position.z));

      const ground = heightAt(p.position.x, p.position.z);
      const foot = p.crouching ? 0.7 : 1.0;
      const waterY = Math.min(waterLevel, ground + 0.4);
      p.inWater = p.position.y < waterY + 0.6 && ground < waterLevel + 1.2;

      if (p.position.y <= ground + foot) {
        p.position.y = ground + foot;
        if (p.velocity.y < 0) p.velocity.y = 0;
        p.grounded = true;
        if (!groundedBefore) pending.push({ type: 'land', soft: Math.abs(p.velocity.y) < 2 });
      } else {
        p.grounded = false;
      }

      if (p.inWater && p.position.y < waterY + 0.35) {
        p.velocity.y *= 0.9;
        p.position.y = Math.max(p.position.y, waterY - 0.2);
      }

      const horiz = Math.hypot(p.velocity.x, p.velocity.z);
      if (!p.grounded && p.velocity.y < -0.5) p.anim = 'fall';
      else if (!p.grounded && p.velocity.y > 0.4) p.anim = 'jump';
      else if (p.inWater && horiz > 0.2) p.anim = 'swim';
      else if (p.crouching && horiz > 0.15) p.anim = 'crouch';
      else if (p.sprinting && horiz > 0.5) p.anim = 'sprint';
      else if (horiz > 2.5) p.anim = 'run';
      else if (horiz > 0.15) p.anim = 'walk';
      else p.anim = p.crouching ? 'crouch' : 'idle';

      state.timeOfDay = (state.timeOfDay + dt * 0.004) % 1;
    },
    drainEvents() {
      return pending.splice(0, pending.length);
    },
  };

  // Snap spawn to ground; face the lake for the G1 camp→lake run
  state.player.position.y = heightAt(state.player.position.x, state.player.position.z) + 1;
  state.player.yaw = Math.atan2(lake.x - state.player.position.x, lake.z - state.player.position.z);

  return api;
}

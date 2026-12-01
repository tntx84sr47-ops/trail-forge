/**
 * Stub shared/ API — same contract Claude will ship in shared/.
 * Extend only via docs/requests.md when shapes must change.
 */
import { HOTBAR_TOOLS, type ItemId } from './data/items';
import { RECIPES } from './data/recipes';
import { BUILDABLES, type BuildId, type BuildMat } from './data/buildables';

export type MapId = 'moontrail' | 'florida';
export type CameraMode = 'third' | 'first';
export type CharId = 'hero' | 'jacqueline';

export type GameCommand =
  | { type: 'move'; x: number; z: number; sprint?: boolean }
  | { type: 'look'; yaw: number; pitch: number }
  | { type: 'jump' }
  | { type: 'crouch'; on: boolean }
  | { type: 'action' }
  | { type: 'setCharacter'; id: CharId }
  | { type: 'setCameraMode'; mode: CameraMode }
  | { type: 'hotbar'; slot: number }
  | { type: 'aim'; on: boolean }
  | { type: 'fire' }
  | { type: 'craft'; recipeId: string }
  | { type: 'buildSelect'; id: BuildId | null }
  | { type: 'buildRotate' }
  | { type: 'buildPlace' }
  | { type: 'buildCancel' }
  | { type: 'setMat'; mat: BuildMat }
  | { type: 'mount' }
  | { type: 'dismount' }
  | { type: 'openPanel'; panel: PanelId | null }
  | { type: 'setQuality'; q: Quality }
  | { type: 'setFamily'; on: boolean }
  | { type: 'newGame'; mapId: MapId; character: CharId }
  | { type: 'exportSave' }
  | { type: 'toggleWard' }
  | { type: 'nativeAct'; act: 'trade' | 'hire' | 'gift' | 'care' | 'fight' | 'raid' }
  | { type: 'toggleCarryAdam' };

export type PanelId = 'inventory' | 'craft' | 'blueprints' | 'build' | 'journal' | 'album' | 'pause' | 'menu';
export type Quality = 'low' | 'medium' | 'high';

export type GameEvent =
  | { type: 'land'; soft: boolean }
  | { type: 'splash' }
  | { type: 'interact'; targetId: string }
  | { type: 'toast'; key: string; args?: Record<string, string | number> }
  | { type: 'capture'; animalId: string; zone: string; distance: number; score: number }
  | { type: 'chop'; x: number; z: number }
  | { type: 'build'; id: string }
  | { type: 'fx'; name: string; x: number; y: number; z: number }
  | { type: 'sound'; name: string };

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface InvStack {
  id: ItemId;
  qty: number;
}

export interface AnimalState {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: string;
  fear: number;
}

export interface HorseState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mounted: boolean;
  tamed: boolean;
}

export type NpcJob = 'wander' | 'gather' | 'build' | 'social' | 'rest' | 'hunt' | 'care' | 'home';

export interface NpcState {
  id: string;
  role: 'trader' | 'rancher' | 'child' | 'hunter' | 'elder' | 'migrant';
  mood: 'trade' | 'raid' | 'hire' | 'care' | 'idle';
  gender: 'f' | 'm';
  palette: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Village home they belong to (not the player camp). */
  homeX: number;
  homeZ: number;
  villageId: string;
  job: NpcJob;
  jobT: number;
  tx: number;
  tz: number;
  anim: 'idle' | 'walk' | 'work' | 'build' | 'fight';
  age: number; // seconds lived; children mature over time
  cool: number; // reproduction / build cooldown
  hp: number;
  maxHp: number;
  hostile: boolean;
  /** Seconds left following the player as a hired helper. */
  hiredT: number;
}

export interface PlacedBuild {
  uid: string;
  id: BuildId;
  mat: BuildMat;
  x: number;
  y: number;
  z: number;
  rot: number;
  open?: boolean;
  /** Built by native village AI — not player-owned. */
  native?: boolean;
}

export type ResourceKind = 'tree' | 'stone' | 'fiber' | 'scrap';

export interface ResourceNode {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  respawn: number;
}

export interface GameState {
  seed: number;
  mapId: MapId;
  timeOfDay: number;
  weather: 'clear' | 'rain' | 'storm';
  wind: number;
  quality: Quality;
  familyMode: boolean;
  localeReady: true;
  player: {
    id: CharId;
    position: Vec3;
    velocity: Vec3;
    yaw: number;
    pitch: number;
    grounded: boolean;
    crouching: boolean;
    sprinting: boolean;
    inWater: boolean;
    anim: string;
    aiming: boolean;
    mounted: boolean;
    slots: { shirt: string; pants: string; hair: string; accent: string };
  };
  cameraMode: CameraMode;
  camp: Vec3;
  lake: Vec3;
  hotbar: (ItemId | null)[];
  hotbarIndex: number;
  inventory: InvStack[];
  animals: AnimalState[];
  horses: HorseState[];
  npcs: NpcState[];
  builds: PlacedBuild[];
  build: {
    selected: BuildId | null;
    rot: number;
    mat: BuildMat;
    ghostX: number;
    ghostY: number;
    ghostZ: number;
    canPlace: boolean;
  };
  ward: { on: boolean; upkeepDays: number; radius: number };
  panel: PanelId | null;
  journal: string[];
  album: string[];
  saveCode: string;
  captureScore: number;
  nearNativeId: string | null;
  nearResourceId: string | null;
  resources: ResourceNode[];
  vitals: {
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    xp: number;
    xpToNext: number;
    level: number;
  };
  companion: {
    id: 'adam';
    x: number;
    y: number;
    z: number;
    yaw: number;
    carried: boolean;
    anim: string;
    helping: boolean;
  };
}

export interface Game {
  readonly state: GameState;
  readonly events: GameEvent[];
  heightAt(x: number, z: number): number;
  canPlace(id: BuildId, x: number, y: number, z: number, rot: number): { ok: boolean; reason?: string };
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

function addItem(inv: InvStack[], id: ItemId, qty: number) {
  const row = inv.find((r) => r.id === id);
  if (row) row.qty += qty;
  else inv.push({ id, qty });
}

function takeItem(inv: InvStack[], id: ItemId, qty: number): boolean {
  const row = inv.find((r) => r.id === id);
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) inv.splice(inv.indexOf(row), 1);
  return true;
}

export function createGame(opts: CreateGameOpts = {}): Game {
  const seed = opts.seed ?? 42;
  let mapId: MapId = opts.mapId ?? 'moontrail';
  const camp = { x: 0, y: 0, z: 0 };
  const lake = { x: 180, y: 0, z: -120 };

  const heightAt = (x: number, z: number): number => {
    const dx = x - lake.x;
    const dz = z - lake.z;
    const lakeDist = Math.hypot(dx, dz);
    const bowl = Math.max(0, 1 - lakeDist / 95);
    const rolling = (fbm(x * 0.004, z * 0.004, seed) - 0.5) * 28;
    const ridges = (fbm(x * 0.012 + 20, z * 0.012, seed + 3) - 0.5) * 10;
    const florida = mapId === 'florida' ? Math.sin(x * 0.01) * 2 + 1 : 0;
    const base = 8 + rolling + ridges + florida;
    return base - bowl * bowl * 14;
  };

  camp.y = heightAt(camp.x, camp.z);
  lake.y = heightAt(lake.x, lake.z) + 0.2;
  const waterLevel = heightAt(lake.x + 70, lake.z) - 1.5;

  const kindsMoon = ['deer', 'boar', 'wolf', 'elk', 'fox', 'rabbit', 'bird', 'fish', 'deer', 'fox', 'bird', 'rabbit'];
  const kindsFla = [
    'anolis',
    'iguana',
    'gecko',
    'alligator',
    'ibis',
    'heron',
    'pelican',
    'flamingo',
    'peacock',
    'manatee',
    'bird',
    'fish',
  ];

  const isBirdKind = (k: string) =>
    ['bird', 'ibis', 'heron', 'pelican', 'flamingo', 'peacock'].includes(k);
  const isWaterKind = (k: string) => k === 'fish' || k === 'manatee';
  const isCrocKind = (k: string) => k === 'crocodile' || k === 'alligator';

  function spawnFauna(mid: MapId): AnimalState[] {
    const kinds = mid === 'florida' ? kindsFla : kindsMoon;
    const landKinds = kinds.filter((k) => !isBirdKind(k) && !isWaterKind(k));
    const birdKinds = kinds.filter((k) => isBirdKind(k));
    const out: AnimalState[] = [];
    let id = 0;
    const push = (kind: string, x: number, z: number, yOff = 0, anim = 'walk') => {
      out.push({
        id: `a${id++}`,
        kind,
        x,
        y: heightAt(x, z) + yOff,
        z,
        yaw: Math.random() * Math.PI * 2,
        anim,
        fear: 0,
      });
    };

    // Land fauna around camp — ~1/3 of the old dense herds
    const landCount = 24;
    const faceLake = Math.atan2(lake.x - camp.x, lake.z - camp.z);
    for (let i = 0; i < landCount; i++) {
      // Bias ~65% into the lake-facing cone (what the spawn camera sees)
      const ang =
        i % 3 !== 0
          ? faceLake + (Math.random() - 0.5) * 1.6
          : (i / landCount) * Math.PI * 2 + (i % 5) * 0.17;
      const r = 10 + (i % 8) * 7 + (i % 3) * 3;
      const x = camp.x + Math.sin(ang) * r + ((i * 19) % 9) - 4;
      const z = camp.z + Math.cos(ang) * r + ((i * 23) % 7) - 3;
      push(landKinds[i % landKinds.length], x, z);
    }

    // Outer meadow herds
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 90 + Math.random() * 110;
      push(landKinds[i % landKinds.length], camp.x + Math.cos(ang) * r, camp.z + Math.sin(ang) * r);
    }

    // Bird flocks — fewer birds, still readable against the sky
    const flockCenters = [
      { x: camp.x + Math.sin(faceLake) * 22, z: camp.z + Math.cos(faceLake) * 22, n: 7 },
      { x: camp.x + Math.sin(faceLake + 0.8) * 30, z: camp.z + Math.cos(faceLake + 0.8) * 30, n: 6 },
      { x: camp.x + Math.sin(faceLake - 0.7) * 26, z: camp.z + Math.cos(faceLake - 0.7) * 26, n: 6 },
      { x: lake.x - 50, z: lake.z + 15, n: 7 },
    ];
    for (const flock of flockCenters) {
      for (let i = 0; i < flock.n; i++) {
        const ang = (i / flock.n) * Math.PI * 2;
        const r = 4 + (i % 5) * 2.2;
        const kind = birdKinds.length ? birdKinds[i % birdKinds.length] : mid === 'florida' ? 'ibis' : 'bird';
        push(kind, flock.x + Math.cos(ang) * r, flock.z + Math.sin(ang) * r, 2.2 + (i % 4) * 0.7, 'fly');
      }
    }

    // Lake fish / manatee school
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const r = 22 + (i % 5) * 10;
      const lx = lake.x + Math.cos(ang) * r;
      const lz = lake.z + Math.sin(ang) * r;
      const kind = mid === 'florida' && i % 5 === 0 ? 'manatee' : 'fish';
      out.push({
        id: `a${id++}`,
        kind,
        x: lx,
        y: heightAt(lx, lz) - 0.5,
        z: lz,
        yaw: ang,
        anim: 'swim',
        fear: 0,
      });
    }

    // Crocodiles lounging in a few reed-side shore pockets
    const crocBeds = [
      { ang: 0.35, n: 1 },
      { ang: 1.9, n: 1 },
      { ang: 3.4, n: 2 },
      { ang: 4.85, n: 1 },
    ];
    for (const bed of crocBeds) {
      for (let i = 0; i < bed.n; i++) {
        const ang = bed.ang + (i - bed.n / 2) * 0.12;
        const r = 90 + (i % 3) * 2.5;
        const x = lake.x + Math.cos(ang) * r;
        const z = lake.z + Math.sin(ang) * r;
        out.push({
          id: `a${id++}`,
          kind: mid === 'florida' && i % 2 === 0 ? 'alligator' : 'crocodile',
          x,
          y: heightAt(x, z),
          z,
          yaw: ang + Math.PI,
          anim: 'idle',
          fear: 0,
        });
      }
    }
    return out;
  }

  let npcSeq = 0;
  let nativeBuildSeq = 0;
  const NATIVE_CAP = 48;
  const VILLAGE_CAP = 16;

  function makeNpc(
    role: NpcState['role'],
    mood: NpcState['mood'],
    gender: 'f' | 'm',
    palette: number,
    x: number,
    z: number,
    homeX: number,
    homeZ: number,
    villageId: string,
    age = 120,
  ): NpcState {
    const id = `n${npcSeq++}`;
    const maxHp = role === 'child' ? 28 : role === 'hunter' ? 70 : role === 'elder' ? 45 : 55;
    return {
      id,
      role,
      mood,
      gender,
      palette,
      x,
      y: heightAt(x, z),
      z,
      yaw: Math.random() * Math.PI * 2,
      homeX,
      homeZ,
      villageId,
      job: 'wander',
      jobT: 0.4 + Math.random() * 1.8,
      tx: x + Math.sin(Math.random() * 6.28) * (4 + Math.random() * 8),
      tz: z + Math.cos(Math.random() * 6.28) * (4 + Math.random() * 8),
      anim: 'walk',
      age,
      cool: 8 + Math.random() * 20,
      hp: maxHp,
      maxHp,
      hostile: false,
      hiredT: 0,
    };
  }

  function spawnNatives(): NpcState[] {
    npcSeq = 0;
    nativeBuildSeq = 0;
    const roles: NpcState['role'][] = ['trader', 'rancher', 'hunter', 'elder', 'child', 'migrant', 'hunter', 'trader', 'rancher', 'elder'];
    const moods: NpcState['mood'][] = ['trade', 'hire', 'idle', 'care', 'care', 'trade', 'raid', 'hire', 'idle', 'trade'];
    const out: NpcState[] = [];
    const addVillage = (villageId: string, cx: number, cz: number, count: number, radius: number) => {
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + k * 0.15;
        const r = radius * (0.4 + (k % 4) * 0.18);
        const x = cx + Math.cos(ang) * r;
        const z = cz + Math.sin(ang) * r;
        const i = out.length;
        out.push(
          makeNpc(
            roles[i % roles.length],
            moods[i % moods.length],
            i % 2 === 0 ? 'f' : 'm',
            i % 4,
            x,
            z,
            cx,
            cz,
            villageId,
            roles[i % roles.length] === 'child' ? 20 + (i % 40) : 90 + (i % 80),
          ),
        );
      }
    };
    // Only a couple of greeters near the player camp — the real life is in villages
    addVillage('camp-edge', camp.x + 18, camp.z - 10, 3, 8);
    // Lakeside village (main community)
    addVillage('lakeside', lake.x - 75, lake.z + 8, 12, 18);
    // Meadow hunters / ranchers
    addVillage('meadow', camp.x + 48, camp.z - 36, 9, 14);
    // Ridge gatherers farther out
    addVillage('ridge', camp.x - 62, camp.z + 44, 8, 14);
    return out;
  }

  function seedVillageBuilds(): PlacedBuild[] {
    const out: PlacedBuild[] = [];
    const villages = [
      { x: lake.x - 75, z: lake.z + 8 },
      { x: camp.x + 48, z: camp.z - 36 },
      { x: camp.x - 62, z: camp.z + 44 },
    ];
    let u = 0;
    for (const v of villages) {
      const pieces: BuildId[] = ['foundation', 'wall', 'wall', 'crate', 'bed', 'pen', 'workbench'];
      for (let i = 0; i < pieces.length; i++) {
        const ang = (i / pieces.length) * Math.PI * 2;
        const r = 3 + (i % 3) * 2.2;
        out.push({
          uid: `nbseed${u++}`,
          id: pieces[i],
          mat: 'wood',
          x: v.x + Math.cos(ang) * r,
          y: heightAt(v.x + Math.cos(ang) * r, v.z + Math.sin(ang) * r),
          z: v.z + Math.sin(ang) * r,
          rot: ang,
          native: true,
        });
      }
    }
    nativeBuildSeq = u;
    return out;
  }

  const BUILD_CYCLE: BuildId[] = ['foundation', 'wall', 'crate', 'bed', 'workbench', 'pen', 'gate', 'roof'];

  function pickNativeJob(n: NpcState): NpcJob {
    if (n.role === 'child') return Math.random() < 0.55 ? 'wander' : 'social';
    if (n.role === 'elder') return Math.random() < 0.4 ? 'rest' : Math.random() < 0.5 ? 'social' : 'care';
    if (n.role === 'hunter') return Math.random() < 0.55 ? 'hunt' : Math.random() < 0.5 ? 'gather' : 'home';
    if (n.role === 'rancher') return Math.random() < 0.45 ? 'build' : Math.random() < 0.5 ? 'care' : 'wander';
    if (n.role === 'trader') return Math.random() < 0.4 ? 'social' : Math.random() < 0.5 ? 'gather' : 'wander';
    return Math.random() < 0.35 ? 'build' : Math.random() < 0.5 ? 'gather' : 'wander';
  }

  function nativeJobTarget(
    n: NpcState,
    job: NpcJob,
    resources: ResourceNode[],
    npcs: NpcState[],
  ): { x: number; z: number } {
    const ang = Math.random() * Math.PI * 2;
    if (job === 'home' || job === 'rest' || job === 'care') {
      return { x: n.homeX + Math.cos(ang) * (2 + Math.random() * 5), z: n.homeZ + Math.sin(ang) * (2 + Math.random() * 5) };
    }
    if (job === 'build') {
      const ring = 4 + Math.random() * 10;
      return { x: n.homeX + Math.cos(ang) * ring, z: n.homeZ + Math.sin(ang) * ring };
    }
    if (job === 'hunt') {
      const r = 18 + Math.random() * 28;
      return { x: n.homeX + Math.cos(ang) * r, z: n.homeZ + Math.sin(ang) * r };
    }
    if (job === 'gather') {
      const nearby = resources.filter((r) => r.hp > 0 && Math.hypot(r.x - n.homeX, r.z - n.homeZ) < 55);
      const node = nearby.length ? nearby[Math.floor(Math.random() * nearby.length)] : null;
      if (node) return { x: node.x + (Math.random() - 0.5) * 2, z: node.z + (Math.random() - 0.5) * 2 };
      return { x: n.homeX + Math.cos(ang) * 14, z: n.homeZ + Math.sin(ang) * 14 };
    }
    if (job === 'social') {
      const other = npcs.find((o) => o.villageId === n.villageId && o.id !== n.id);
      if (other) return { x: other.x + (Math.random() - 0.5), z: other.z + (Math.random() - 0.5) };
    }
    const r = 6 + Math.random() * 16;
    return { x: n.homeX + Math.cos(ang) * r, z: n.homeZ + Math.sin(ang) * r };
  }

  function spawnResources(): ResourceNode[] {
    const out: ResourceNode[] = [];
    let id = 0;
    const padR = 14; // keep spawn pad clear of stone / fiber / scrap piles
    const lakeR = 98;
    const add = (kind: ResourceKind, x: number, z: number, maxHp: number) => {
      out.push({
        id: `r${id++}`,
        kind,
        x,
        y: heightAt(x, z),
        z,
        hp: maxHp,
        maxHp,
        respawn: 0,
      });
    };
    const okGround = (x: number, z: number, allowNearCamp = false) => {
      if (Math.hypot(x - lake.x, z - lake.z) < lakeR) return false;
      if (!allowNearCamp && Math.hypot(x - camp.x, z - camp.z) < padR) return false;
      const y = heightAt(x, z);
      return y > 5.2 && y < 22;
    };
    /** Small scatter patch — like usual survival resource nodes, not one mountain. */
    const patch = (
      kind: ResourceKind,
      cx: number,
      cz: number,
      count: number,
      spread: number,
      maxHp: number,
      allowNearCamp = false,
    ) => {
      for (let i = 0; i < count; i++) {
        const a = (i / Math.max(1, count)) * Math.PI * 2 + i * 0.37;
        const d = (i % 3) * (spread * 0.35) + (i * 17) % 10 * 0.08;
        const x = cx + Math.cos(a) * d + (((i * 13) % 7) - 3) * 0.15;
        const z = cz + Math.sin(a) * d + (((i * 19) % 7) - 3) * 0.15;
        if (okGround(x, z, allowNearCamp)) add(kind, x, z, maxHp);
      }
    };

    const face = Math.atan2(lake.x - camp.x, lake.z - camp.z);

    // Trees near camp for early axe loop — half the old density
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const x = camp.x + Math.sin(ang) * 6.2;
      const z = camp.z + Math.cos(ang) * 6.2;
      if (okGround(x, z, true)) add('tree', x, z, 3);
    }
    for (let ring = 0; ring < 5; ring++) {
      const r = 12 + ring * 8;
      const n = Math.max(4, Math.floor((9 + ring * 3) / 2));
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + ring * 0.17;
        const jitter = ((i * 13) % 5) - 2;
        const x = camp.x + Math.sin(ang) * (r + jitter);
        const z = camp.z + Math.cos(ang) * (r + jitter);
        if (okGround(x, z, true)) add('tree', x, z, 3);
      }
    }
    for (let i = 0; i < 12; i++) {
      const ang = face + (Math.random() - 0.5) * 1.5;
      const r = 16 + Math.random() * 42;
      const x = camp.x + Math.sin(ang) * r;
      const z = camp.z + Math.cos(ang) * r;
      if (okGround(x, z, true)) add('tree', x, z, 3);
    }

    // Stone: many small boulder fields away from spawn (typical game layout)
    const stoneCenters: { x: number; z: number; n: number }[] = [];
    for (let ring = 0; ring < 5; ring++) {
      const r = 18 + ring * 14;
      const patches = 5 + ring;
      for (let i = 0; i < patches; i++) {
        const ang = (i / patches) * Math.PI * 2 + ring * 0.35;
        stoneCenters.push({
          x: camp.x + Math.cos(ang) * r + (((i * 11) % 5) - 2),
          z: camp.z + Math.sin(ang) * r + (((i * 7) % 5) - 2),
          n: 3 + (i % 3),
        });
      }
    }
    // Extra fields toward lake ridge + flanks + far wild
    for (let i = 0; i < 8; i++) {
      const ang = face + (i - 3.5) * 0.22;
      stoneCenters.push({
        x: camp.x + Math.sin(ang) * (32 + i * 5),
        z: camp.z + Math.cos(ang) * (32 + i * 5),
        n: 4 + (i % 2),
      });
    }
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.4;
      stoneCenters.push({
        x: camp.x + Math.cos(ang) * (70 + (i % 4) * 8),
        z: camp.z + Math.sin(ang) * (70 + (i % 4) * 8),
        n: 4,
      });
    }
    for (const c of stoneCenters) patch('stone', c.x, c.z, c.n, 2.4, 3);

    // Fiber meadows — scattered clumps (not on spawn pad)
    for (let c = 0; c < 14; c++) {
      const ang = face + c * 0.55 + (c % 3) * 0.2;
      const r = 16 + (c % 5) * 11 + (c > 8 ? 18 : 0);
      patch(
        'fiber',
        camp.x + Math.sin(ang) * r,
        camp.z + Math.cos(ang) * r,
        5 + (c % 3),
        2.8,
        2,
      );
    }
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      patch(
        'fiber',
        lake.x + Math.cos(ang) * 110,
        lake.z + Math.sin(ang) * 110,
        6,
        3.2,
        2,
      );
    }

    // Scrap wreck sites farther out — mixed loot points, not camp clutter
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.15;
      const r = 28 + (i % 5) * 9;
      patch(
        'scrap',
        camp.x + Math.cos(ang) * r,
        camp.z + Math.sin(ang) * r,
        2 + (i % 3),
        2.0,
        2,
      );
    }
    for (let i = 0; i < 6; i++) {
      patch(
        'scrap',
        camp.x + Math.sin(face + (i - 2.5) * 0.25) * (45 + i * 6),
        camp.z + Math.cos(face + (i - 2.5) * 0.25) * (45 + i * 6),
        3,
        2.2,
        2,
      );
    }

    // Mixed far nodes so the map has enough gather loops of every kind
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 1.1;
      const r = 55 + (i % 6) * 10;
      const cx = camp.x + Math.cos(ang) * r;
      const cz = camp.z + Math.sin(ang) * r;
      const kinds: ResourceKind[] = ['stone', 'fiber', 'scrap', 'tree'];
      const kind = kinds[i % kinds.length];
      patch(kind, cx, cz, kind === 'tree' ? 3 : 4, kind === 'stone' ? 2.6 : 3.0, kind === 'stone' ? 4 : 3, true);
    }

    return out;
  }

  const TOOL_FOR: Record<ResourceKind, ItemId> = {
    tree: 'axe',
    stone: 'pick',
    fiber: 'sickle',
    scrap: 'pick', // scrap piles share pick with stone outcrops
  };
  const DROP_FOR: Record<ResourceKind, { id: ItemId; base: number }> = {
    tree: { id: 'wood', base: 3 },
    stone: { id: 'stone', base: 2 },
    fiber: { id: 'fiber', base: 2 },
    scrap: { id: 'scrap', base: 2 },
  };
  const TOAST_FOR: Record<ResourceKind, string> = {
    tree: 'toast.wood',
    stone: 'toast.stone',
    fiber: 'toast.fiber',
    scrap: 'toast.scrap',
  };
  const ANIM_FOR: Record<ResourceKind, string> = {
    tree: 'swing_axe',
    stone: 'swing_pick',
    fiber: 'use_tool',
    scrap: 'use_tool',
  };

  const state: GameState = {
    seed,
    mapId,
    timeOfDay: 0.38,
    weather: 'clear',
    wind: 0.4,
    quality: 'high',
    familyMode: false,
    localeReady: true,
    player: {
      id: 'hero',
      position: { x: camp.x, y: camp.y + 1, z: camp.z + 4 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: Math.atan2(lake.x, lake.z - 4),
      pitch: 0.12,
      grounded: true,
      crouching: false,
      sprinting: false,
      inWater: false,
      anim: 'idle',
      aiming: false,
      mounted: false,
      slots: {
        shirt: '#9eb6d4',
        pants: '#7aa0c8',
        hair: '#1c1410',
        accent: '#e8b8c8',
      },
    },
    companion: {
      id: 'adam',
      x: camp.x + 1.2,
      y: camp.y,
      z: camp.z + 5.2,
      yaw: 0,
      carried: false,
      anim: 'idle',
      helping: false,
    },
    cameraMode: 'third',
    camp: { ...camp },
    lake: { ...lake },
    hotbar: [...HOTBAR_TOOLS],
    hotbarIndex: 0,
    inventory: [
      { id: 'wood', qty: 24 },
      { id: 'stone', qty: 12 },
      { id: 'fiber', qty: 16 },
      { id: 'hide', qty: 2 },
      { id: 'scrap', qty: 4 },
      { id: 'hammer', qty: 1 },
    ],
    animals: spawnFauna(mapId),
    resources: spawnResources(),
    horses: [
      { id: 'h1', x: camp.x + 12, y: heightAt(camp.x + 12, camp.z + 8), z: camp.z + 8, yaw: 0.5, mounted: false, tamed: true },
      { id: 'h2', x: camp.x - 14, y: heightAt(camp.x - 14, camp.z + 16), z: camp.z + 16, yaw: -0.7, mounted: false, tamed: false },
      { id: 'h3', x: camp.x + 22, y: heightAt(camp.x + 22, camp.z - 6), z: camp.z - 6, yaw: 1.1, mounted: false, tamed: false },
      { id: 'h4', x: camp.x - 8, y: heightAt(camp.x - 8, camp.z - 18), z: camp.z - 18, yaw: -0.2, mounted: false, tamed: false },
      { id: 'h5', x: camp.x + 5, y: heightAt(camp.x + 5, camp.z + 28), z: camp.z + 28, yaw: 2.2, mounted: false, tamed: false },
    ],
    npcs: spawnNatives(),
    builds: seedVillageBuilds(),
    build: {
      selected: null,
      rot: 0,
      mat: 'wood',
      ghostX: 0,
      ghostY: 0,
      ghostZ: 0,
      canPlace: false,
    },
    ward: { on: false, upkeepDays: 3, radius: 18 },
    panel: null, // P0.3: start in-world, no menu/trader overlay
    journal: ['journal.start'],
    album: [],
    saveCode: '',
    captureScore: 0,
    nearNativeId: null,
    nearResourceId: null,
    vitals: {
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      xp: 0,
      xpToNext: 40,
      level: 1,
    },
  };

  function gainXp(amount: number) {
    const v = state.vitals;
    v.xp += amount;
    while (v.xp >= v.xpToNext) {
      v.xp -= v.xpToNext;
      v.level += 1;
      v.xpToNext = Math.floor(36 + v.level * 18);
      v.maxHp = 100 + (v.level - 1) * 8;
      v.maxStamina = 100 + (v.level - 1) * 5;
      v.hp = v.maxHp;
      v.stamina = v.maxStamina;
      pending.push({ type: 'toast', key: 'toast.level_up', args: { level: v.level } });
    }
  }

  let moveX = 0;
  let moveZ = 0;
  let wantJump = false;
  let weatherT = 0;
  const pending: GameEvent[] = [];
  let uid = 1;

  const equipped = () => state.hotbar[state.hotbarIndex];

  function angerVillage(villageId: string, exceptId?: string) {
    for (const n of state.npcs) {
      if (n.villageId !== villageId) continue;
      n.mood = 'raid';
      if (n.id !== exceptId && n.role !== 'child' && Math.random() < 0.65) n.hostile = true;
    }
  }

  function playerMeleeDamage(): number {
    const tool = equipped();
    if (tool === 'axe' || tool === 'pick') return 18;
    if (tool === 'hammer') return 14;
    if (tool === 'sickle') return 10;
    if (tool === 'lasso' || tool === 'sling') return 8;
    return 6;
  }

  function lootNative(n: NpcState) {
    if (n.role === 'trader') {
      addItem(state.inventory, 'scrap', 2);
      addItem(state.inventory, 'fiber', 3);
      addItem(state.inventory, 'hide', 1);
    } else if (n.role === 'hunter') {
      addItem(state.inventory, 'meat', 2);
      addItem(state.inventory, 'hide', 2);
      addItem(state.inventory, 'wood', 1);
    } else if (n.role === 'rancher') {
      addItem(state.inventory, 'fiber', 2);
      addItem(state.inventory, 'meat', 1);
      addItem(state.inventory, 'wood', 2);
    } else {
      addItem(state.inventory, 'fiber', 2);
      addItem(state.inventory, 'stone', 1);
    }
  }

  function defeatNative(n: NpcState) {
    lootNative(n);
    gainXp(12);
    state.captureScore += 5;
    const idx = state.npcs.findIndex((x) => x.id === n.id);
    if (idx >= 0) state.npcs.splice(idx, 1);
    if (state.nearNativeId === n.id) state.nearNativeId = null;
    pending.push({ type: 'toast', key: 'toast.native_defeat', args: { role: n.role } });
    pending.push({ type: 'fx', name: 'gather', x: n.x, y: n.y + 1, z: n.z });
  }

  function hitNative(n: NpcState, dmg: number) {
    n.hostile = true;
    n.mood = 'raid';
    n.anim = 'fight';
    n.job = 'hunt';
    n.jobT = 8;
    n.hp = Math.max(0, n.hp - dmg);
    angerVillage(n.villageId, n.id);
    state.player.anim = 'swing_axe';
    state.vitals.stamina = Math.max(0, state.vitals.stamina - 5);
    if (n.hp <= 0) defeatNative(n);
    else pending.push({ type: 'toast', key: 'toast.native_hit', args: { hp: Math.ceil(n.hp) } });
  }

  const canPlace = (id: BuildId, x: number, _y: number, z: number, _rot: number) => {
    const def = BUILDABLES.find((b) => b.id === id);
    if (!def) return { ok: false, reason: 'unknown' };
    if (Math.hypot(x - state.camp.x, z - state.camp.z) > state.ward.radius + 8 && state.ward.on === false) {
      // allow near camp always
    }
    for (const b of state.builds) {
      if (Math.hypot(b.x - x, b.z - z) < 1.2) return { ok: false, reason: 'overlap' };
    }
    const h = heightAt(x, z);
    if (h < waterLevel + 0.5) return { ok: false, reason: 'water' };
    for (const [k, v] of Object.entries(def.cost)) {
      const have = state.inventory.find((i) => i.id === (k as ItemId))?.qty ?? 0;
      if (have < (v ?? 0)) return { ok: false, reason: 'cost' };
    }
    return { ok: true };
  };

  const api: Game = {
    get state() {
      return state;
    },
    get events() {
      return pending;
    },
    heightAt,
    canPlace,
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
        case 'action': {
          const tool = equipped();
          const p = state.player.position;
          const hiredNear = state.npcs.some(
            (n) => n.hiredT > 0 && Math.hypot(n.x - p.x, n.z - p.z) < 9,
          );
          const helpBonus =
            (state.companion.helping || !state.companion.carried ? 1 : 0) + (hiredNear ? 1 : 0);
          // Melee a nearby hostile (or any native if already fighting)
          {
            let bestN: NpcState | null = null;
            let bestD = 3.6;
            for (const n of state.npcs) {
              const d = Math.hypot(n.x - p.x, n.z - p.z);
              if (d < bestD && (n.hostile || state.nearNativeId === n.id)) {
                bestD = d;
                bestN = n;
              }
            }
            if (bestN && bestN.hostile) {
              hitNative(bestN, playerMeleeDamage());
              break;
            }
          }
          // Gather from nearest matching resource node in front/around player
          const gatherKinds = (Object.keys(TOOL_FOR) as ResourceKind[]).filter((k) => TOOL_FOR[k] === tool);
          if (gatherKinds.length) {
            // Pick prefers stone over scrap (camp scrap piles were stealing all hits)
            const kindPriority = (k: ResourceKind) => (k === 'stone' ? 0 : k === 'scrap' ? 2 : 1);
            let best: ResourceNode | null = null;
            let bestScore = Infinity;
            for (const n of state.resources) {
              if (n.hp <= 0) continue;
              if (!gatherKinds.includes(n.kind)) continue;
              const d = Math.hypot(n.x - p.x, n.z - p.z);
              if (d > 6.5) continue;
              const score = kindPriority(n.kind) * 100 + d;
              if (score < bestScore) {
                bestScore = score;
                best = n;
              }
            }
            if (!best) {
              pending.push({ type: 'toast', key: 'toast.gather_far' });
              state.player.anim = ANIM_FOR[gatherKinds[0]];
              break;
            }
            best.hp -= 1;
            const drop = DROP_FOR[best.kind];
            const qty = drop.base + helpBonus;
            addItem(state.inventory, drop.id, qty);
            gainXp(best.kind === 'tree' ? 4 : best.kind === 'stone' ? 5 : 3);
            state.vitals.stamina = Math.max(0, state.vitals.stamina - 4);
            const toastKey = helpBonus ? `${TOAST_FOR[best.kind]}_adam` : TOAST_FOR[best.kind];
            pending.push(
              { type: 'toast', key: toastKey, args: { qty } },
              { type: 'fx', name: 'gather', x: best.x, y: best.y + 1, z: best.z },
            );
            if (best.kind === 'tree') pending.push({ type: 'chop', x: best.x, z: best.z });
            if (best.hp <= 0) {
              best.respawn = 28 + hash(best.id.length * 17) * 22;
              pending.push({ type: 'toast', key: 'toast.gather_cleared' });
            }
            state.player.anim = ANIM_FOR[best.kind];
            state.companion.anim = 'help';
            state.companion.helping = true;
            state.nearResourceId = best.id;
            break;
          }
          if (tool === 'hammer') {
            // Hammer without scrap nearby opens build
            state.panel = 'build';
            state.build.selected = 'foundation';
          } else {
            pending.push({ type: 'interact', targetId: 'world' });
          }
          break;
        }
        case 'setCharacter':
          state.player.id = cmd.id === 'jacqueline' ? 'jacqueline' : 'hero';
          state.player.slots =
            state.player.id === 'hero'
              ? { shirt: '#9eb6d4', pants: '#7aa0c8', hair: '#1c1410', accent: '#e8b8c8' }
              : { shirt: '#3a3f45', pants: '#2c3340', hair: '#d8c48a', accent: '#d98aa8' };
          break;
        case 'toggleCarryAdam': {
          const c = state.companion;
          const d = Math.hypot(c.x - state.player.position.x, c.z - state.player.position.z);
          if (!c.carried && d > 3.2) {
            pending.push({ type: 'toast', key: 'toast.adam_far' });
            break;
          }
          c.carried = !c.carried;
          pending.push({ type: 'toast', key: c.carried ? 'toast.adam_carry' : 'toast.adam_down' });
          break;
        }
        case 'setCameraMode':
          state.cameraMode = cmd.mode;
          break;
        case 'hotbar':
          state.hotbarIndex = ((cmd.slot % 6) + 6) % 6;
          break;
        case 'aim':
          state.player.aiming = cmd.on && (equipped() === 'dart_rifle' || equipped() === 'net_gun');
          if (state.player.aiming) state.player.anim = equipped() === 'dart_rifle' ? 'aim_dart' : 'throw_net';
          break;
        case 'fire': {
          if (!state.player.aiming && equipped() !== 'lasso') break;
          const tool = equipped();
          const p = state.player;
          let best: AnimalState | null = null;
          let bestD = 40;
          for (const a of state.animals) {
            const d = Math.hypot(a.x - p.position.x, a.z - p.position.z);
            if (d < bestD) {
              bestD = d;
              best = a;
            }
          }
          if (tool === 'lasso') {
            const h = state.horses[0];
            if (h && Math.hypot(h.x - p.position.x, h.z - p.position.z) < 12) {
              h.tamed = true;
              state.player.anim = 'throw_lasso';
              pending.push({ type: 'toast', key: 'toast.lasso' });
            }
            break;
          }
          if (best) {
            const score = Math.max(5, Math.round(40 - bestD));
            state.captureScore += score;
            state.album.push(best.kind);
            addItem(state.inventory, 'meat', 1);
            addItem(state.inventory, 'hide', 1);
            gainXp(12 + Math.floor(score / 4));
            pending.push({
              type: 'capture',
              animalId: best.id,
              zone: mapId,
              distance: bestD,
              score,
            });
            pending.push({ type: 'toast', key: 'toast.capture', args: { score, kind: best.kind } });
            best.x += 80;
            best.z += 80;
            best.y = heightAt(best.x, best.z);
          } else {
            pending.push({ type: 'toast', key: 'toast.miss' });
          }
          state.player.aiming = false;
          break;
        }
        case 'craft': {
          const r = RECIPES.find((x) => x.id === cmd.recipeId);
          if (!r) break;
          for (const [k, v] of Object.entries(r.cost)) {
            if (!takeItem(state.inventory, k as ItemId, v ?? 0)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              return;
            }
          }
          addItem(state.inventory, r.output, r.qty);
          pending.push({ type: 'toast', key: 'toast.crafted' });
          break;
        }
        case 'buildSelect':
          state.build.selected = cmd.id;
          state.panel = cmd.id ? 'build' : state.panel;
          break;
        case 'buildRotate':
          state.build.rot = (state.build.rot + Math.PI / 2) % (Math.PI * 2);
          break;
        case 'buildPlace': {
          const b = state.build;
          if (!b.selected || !b.canPlace) {
            pending.push({ type: 'toast', key: 'toast.cant_place' });
            break;
          }
          const def = BUILDABLES.find((x) => x.id === b.selected)!;
          for (const [k, v] of Object.entries(def.cost)) takeItem(state.inventory, k as ItemId, v ?? 0);
          const placed: PlacedBuild = {
            uid: `b${uid++}`,
            id: b.selected,
            mat: b.mat,
            x: b.ghostX,
            y: b.ghostY,
            z: b.ghostZ,
            rot: b.rot,
            open: b.selected === 'door' ? false : undefined,
          };
          state.builds.push(placed);
          pending.push({ type: 'build', id: placed.uid }, { type: 'fx', name: 'place', x: placed.x, y: placed.y, z: placed.z });
          break;
        }
        case 'buildCancel':
          state.build.selected = null;
          break;
        case 'setMat':
          state.build.mat = cmd.mat;
          break;
        case 'mount': {
          const h = state.horses[0];
          if (!h?.tamed) break;
          if (Math.hypot(h.x - state.player.position.x, h.z - state.player.position.z) > 4) break;
          h.mounted = true;
          state.player.mounted = true;
          state.player.anim = 'ride_horse';
          break;
        }
        case 'dismount': {
          const h = state.horses[0];
          if (h) h.mounted = false;
          state.player.mounted = false;
          break;
        }
        case 'openPanel':
          state.panel = cmd.panel;
          break;
        case 'setQuality':
          state.quality = cmd.q;
          break;
        case 'setFamily':
          state.familyMode = cmd.on;
          break;
        case 'newGame':
          mapId = cmd.mapId;
          state.mapId = cmd.mapId;
          state.player.id = cmd.character === 'jacqueline' ? 'jacqueline' : 'hero';
          state.player.slots =
            state.player.id === 'hero'
              ? { shirt: '#9eb6d4', pants: '#7aa0c8', hair: '#1c1410', accent: '#e8b8c8' }
              : { shirt: '#3a3f45', pants: '#2c3340', hair: '#d8c48a', accent: '#d98aa8' };
          state.panel = null;
          state.animals = spawnFauna(mapId);
          state.npcs = spawnNatives();
          state.builds = seedVillageBuilds();
          state.resources = spawnResources();
          state.nearResourceId = null;
          state.vitals = {
            hp: 100,
            maxHp: 100,
            stamina: 100,
            maxStamina: 100,
            xp: 0,
            xpToNext: 40,
            level: 1,
          };
          state.companion.carried = false;
          state.companion.x = state.player.position.x + 1.2;
          state.companion.z = state.player.position.z + 1.2;
          state.companion.y = heightAt(state.companion.x, state.companion.z);
          state.companion.anim = 'idle';
          state.journal = ['journal.start'];
          pending.push({ type: 'toast', key: 'toast.new_game' });
          break;
        case 'exportSave':
          state.saveCode = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, score: state.captureScore, map: state.mapId }))));
          pending.push({ type: 'toast', key: 'toast.saved' });
          break;
        case 'toggleWard':
          if (!state.ward.on) {
            if (!takeItem(state.inventory, 'scrap', 2)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            state.ward.on = true;
            pending.push({ type: 'toast', key: 'toast.ward_on' });
          } else {
            state.ward.on = false;
          }
          break;
        case 'nativeAct': {
          const n = state.npcs.find((x) => x.id === state.nearNativeId);
          if (!n) break;
          if (cmd.act === 'fight') {
            hitNative(n, playerMeleeDamage());
            break;
          }
          if (cmd.act === 'raid') {
            // Smash-and-grab: steal goods, enrage the village
            n.hostile = true;
            n.mood = 'raid';
            angerVillage(n.villageId);
            lootNative(n);
            gainXp(6);
            state.vitals.stamina = Math.max(0, state.vitals.stamina - 8);
            // Chance the target fights back immediately
            if (n.role !== 'child') {
              state.vitals.hp = Math.max(1, state.vitals.hp - (8 + Math.floor(Math.random() * 10)));
              n.anim = 'fight';
              n.tx = state.player.position.x;
              n.tz = state.player.position.z;
            }
            // Loot a nearby native crate/build if any
            const crate = state.builds.find(
              (b) => b.native && (b.id === 'crate' || b.id === 'workbench') && Math.hypot(b.x - n.x, b.z - n.z) < 10,
            );
            if (crate) {
              addItem(state.inventory, 'scrap', 1);
              addItem(state.inventory, 'wood', 2);
              const bi = state.builds.indexOf(crate);
              if (bi >= 0) state.builds.splice(bi, 1);
            }
            pending.push({ type: 'toast', key: 'toast.native_raid' });
            state.player.anim = 'swing_axe';
            break;
          }
          if (n.hostile) {
            pending.push({ type: 'toast', key: 'toast.native_hostile' });
            break;
          }
          if (cmd.act === 'trade') {
            // Wood/scrap for hides & fiber — traders give better deals
            const payWood = n.role === 'trader' ? 1 : 2;
            const payScrap = n.role === 'trader' ? 0 : 0;
            if (!takeItem(state.inventory, 'wood', payWood)) {
              pending.push({ type: 'toast', key: 'toast.native_need_wood' });
              break;
            }
            if (payScrap && !takeItem(state.inventory, 'scrap', payScrap)) {
              addItem(state.inventory, 'wood', payWood); // refund
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            addItem(state.inventory, 'fiber', n.role === 'trader' ? 4 : 2);
            addItem(state.inventory, 'hide', n.role === 'hunter' ? 2 : 1);
            if (n.role === 'trader') addItem(state.inventory, 'meat', 1);
            if (n.role === 'rancher') addItem(state.inventory, 'seed_fiber', 2);
            n.mood = 'trade';
            n.cool = Math.max(n.cool, 3);
            pending.push({ type: 'toast', key: 'toast.native_trade' });
          } else if (cmd.act === 'hire') {
            if (n.role === 'child' || n.role === 'elder') {
              pending.push({ type: 'toast', key: 'toast.native_no_hire' });
              break;
            }
            if (!takeItem(state.inventory, 'scrap', 1) && !takeItem(state.inventory, 'meat', 1)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            n.mood = 'hire';
            n.hostile = false;
            n.hiredT = 75;
            n.job = 'social';
            n.jobT = 75;
            n.tx = state.player.position.x + Math.sin(state.player.yaw) * 2.2;
            n.tz = state.player.position.z + Math.cos(state.player.yaw) * 2.2;
            pending.push({ type: 'toast', key: 'toast.native_hire' });
          } else if (cmd.act === 'gift') {
            if (!takeItem(state.inventory, 'meat', 1) && !takeItem(state.inventory, 'fiber', 2)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            n.mood = 'care';
            n.hostile = false;
            // Gifts can calm a wary village a bit
            for (const o of state.npcs) {
              if (o.villageId === n.villageId && o.mood === 'raid' && Math.random() < 0.4) o.mood = 'idle';
            }
            pending.push({ type: 'toast', key: 'toast.native_gift' });
          } else {
            n.mood = 'care';
            pending.push({ type: 'toast', key: 'toast.native_care' });
          }
          break;
        }
      }
    },
    tick(dt) {
      const p = state.player;
      weatherT += dt;
      if (weatherT > 45) {
        weatherT = 0;
        state.weather = state.weather === 'clear' ? (Math.random() > 0.5 ? 'rain' : 'storm') : 'clear';
      }
      state.wind = 0.25 + Math.sin(state.timeOfDay * 6) * 0.2;
      state.timeOfDay = (state.timeOfDay + dt * 0.0035) % 1;

      // ghost build
      if (state.build.selected) {
        const dist = 3.5;
        const gx = p.position.x + Math.sin(p.yaw) * dist;
        const gz = p.position.z + Math.cos(p.yaw) * dist;
        const snap = BUILDABLES.find((b) => b.id === state.build.selected)?.snap ?? 2;
        state.build.ghostX = Math.round(gx / snap) * snap;
        state.build.ghostZ = Math.round(gz / snap) * snap;
        state.build.ghostY = heightAt(state.build.ghostX, state.build.ghostZ);
        state.build.canPlace = canPlace(
          state.build.selected,
          state.build.ghostX,
          state.build.ghostY,
          state.build.ghostZ,
          state.build.rot,
        ).ok;
      }

      // Vitals: stamina fuels sprint; regen when walking/idle; soft HP threats
      const v = state.vitals;
      const moving = Math.hypot(moveX, moveZ) > 0.15;
      if (p.sprinting && moving && !p.mounted) {
        if (v.stamina > 0) v.stamina = Math.max(0, v.stamina - 18 * dt);
        else p.sprinting = false;
      } else {
        v.stamina = Math.min(v.maxStamina, v.stamina + (moving ? 8 : 16) * dt);
      }
      if (p.inWater) v.stamina = Math.max(0, v.stamina - 4 * dt);
      v.hp = Math.min(v.maxHp, v.hp + (p.crouching ? 2.5 : 0.6) * dt);

      const speedMul = p.mounted ? 1.85 : state.companion.carried ? 0.9 : 1;
      const canSprint = p.sprinting && v.stamina > 1;
      const speed =
        (p.crouching ? 1.6 : canSprint ? 6.4 : 3.8) * speedMul * (p.aiming ? 0.55 : 1);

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

      if (wantJump && p.grounded && !p.crouching && !p.mounted) {
        p.velocity.y = 6.2;
        p.grounded = false;
      }
      wantJump = false;
      p.velocity.y -= 18 * dt;
      p.position.x += p.velocity.x * dt;
      p.position.z += p.velocity.z * dt;
      p.position.y += p.velocity.y * dt;
      const half = 800;
      p.position.x = Math.max(-half, Math.min(half, p.position.x));
      p.position.z = Math.max(-half, Math.min(half, p.position.z));

      const ground = heightAt(p.position.x, p.position.z);
      const foot = p.crouching ? 0.7 : 1.0;
      p.inWater = ground < waterLevel + 1.2 && p.position.y < waterLevel + 1.0;
      if (p.position.y <= ground + foot) {
        p.position.y = ground + foot;
        if (p.velocity.y < 0) p.velocity.y = 0;
        p.grounded = true;
      } else p.grounded = false;

      if (p.mounted) {
        const h = state.horses[0];
        if (h) {
          h.x = p.position.x;
          h.z = p.position.z;
          h.y = ground;
          h.yaw = p.yaw;
        }
      }

      // fauna wander
      for (const a of state.animals) {
        a.yaw += (hash(a.id.length + state.timeOfDay * 10) - 0.5) * dt * 1.5;
        const bird = isBirdKind(a.kind);
        const water = isWaterKind(a.kind);
        const croc = isCrocKind(a.kind);
        const spd = (bird ? 3.4 : water ? 1.1 : croc ? 0.55 : 0.85) + a.fear;
        a.x += Math.sin(a.yaw) * spd * dt;
        a.z += Math.cos(a.yaw) * spd * dt;
        if (water) {
          const dx = a.x - lake.x;
          const dz = a.z - lake.z;
          if (Math.hypot(dx, dz) > 88) a.yaw += Math.PI * 0.5;
          a.y = heightAt(lake.x + 40, lake.z) - 0.6;
        } else if (croc) {
          // Stay on the wet shore fringe near reed beds
          const dx = a.x - lake.x;
          const dz = a.z - lake.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 88 || dist > 102) {
            const ang = Math.atan2(dz, dx);
            a.x = lake.x + Math.cos(ang) * 94;
            a.z = lake.z + Math.sin(ang) * 94;
            a.yaw = ang + Math.PI;
          }
          a.y = heightAt(a.x, a.z);
        } else if (bird) {
          // keep altitude low enough to sit in the third-person frame
          a.y = heightAt(a.x, a.z) + 3.2 + Math.sin(state.timeOfDay * 40 + a.id.length) * 0.8;
          const dx = a.x - camp.x;
          const dz = a.z - camp.z;
          if (Math.hypot(dx, dz) > 120) a.yaw = Math.atan2(-(a.x - (camp.x + Math.sin(Math.atan2(lake.x, lake.z)) * 25)), -(a.z - (camp.z + Math.cos(Math.atan2(lake.x, lake.z)) * 25)));
        } else {
          a.y = heightAt(a.x, a.z);
        }
        const d = Math.hypot(a.x - p.position.x, a.z - p.position.z);
        a.fear = !bird && !water && !croc && d < 14 ? 2.5 : Math.max(0, a.fear - dt);
        a.anim = bird ? 'fly' : water ? 'swim' : croc ? (d < 10 ? 'walk' : 'idle') : a.fear > 0.2 ? 'run' : 'walk';
      }

      // Native village life: walk, work, build, socialize, reproduce — away from clinging to the player
      let near: string | null = null;
      const nativeBuilds = state.builds.filter((b) => b.native).length;
      for (const n of state.npcs) {
        n.age += dt;
        n.cool = Math.max(0, n.cool - dt);
        n.jobT -= dt;

        // Children grow into migrants / ranchers
        if (n.role === 'child' && n.age > 90) {
          n.role = Math.random() < 0.5 ? 'migrant' : 'rancher';
          n.mood = 'idle';
        }

        if (n.jobT <= 0) {
          n.job = pickNativeJob(n);
          n.jobT = 2.5 + Math.random() * 6;
          const t = nativeJobTarget(n, n.job, state.resources, state.npcs);
          n.tx = t.x;
          n.tz = t.z;
        }

        const dx = n.tx - n.x;
        const dz = n.tz - n.z;
        const dist = Math.hypot(dx, dz);
        const working = n.job === 'gather' || n.job === 'build' || n.job === 'hunt' || n.job === 'care';
        if (dist > 0.55) {
          const spd = n.role === 'child' ? 1.35 : n.role === 'elder' ? 0.85 : n.job === 'hunt' ? 1.7 : 1.25;
          n.yaw = Math.atan2(dx, dz);
          n.x += Math.sin(n.yaw) * spd * dt;
          n.z += Math.cos(n.yaw) * spd * dt;
          n.anim = 'walk';
        } else {
          // Arrived — do the job in place
          if (n.job === 'build' && n.cool <= 0 && nativeBuilds < 42) {
            const bid = BUILD_CYCLE[nativeBuildSeq % BUILD_CYCLE.length];
            nativeBuildSeq++;
            state.builds.push({
              uid: `nb${nativeBuildSeq}`,
              id: bid,
              mat: bid === 'furnace' ? 'stone' : 'wood',
              x: n.x + (Math.random() - 0.5) * 1.2,
              y: heightAt(n.x, n.z),
              z: n.z + (Math.random() - 0.5) * 1.2,
              rot: (Math.floor(Math.random() * 4) * Math.PI) / 2,
              native: true,
            });
            n.cool = 14 + Math.random() * 18;
            n.anim = 'build';
            n.jobT = 2.5;
          } else if (working) {
            n.anim = n.job === 'build' ? 'build' : 'work';
            // Light gather pressure near village resources
            if (n.job === 'gather' && Math.random() < dt * 0.35) {
              const node = state.resources.find(
                (r) => r.hp > 0 && Math.hypot(r.x - n.x, r.z - n.z) < 3.2,
              );
              if (node) {
                node.hp = Math.max(0, node.hp - 1);
                if (node.hp <= 0) node.respawn = 35 + Math.random() * 40;
              }
            }
          } else {
            n.anim = 'idle';
            n.yaw += Math.sin(state.timeOfDay * 6 + n.palette) * dt * 0.5;
          }
        }

        // Hired helpers shadow the player and assist gathers
        if (n.hiredT > 0) {
          n.hiredT = Math.max(0, n.hiredT - dt);
          if (n.hiredT <= 0) {
            n.mood = 'idle';
            n.job = 'home';
            n.tx = n.homeX;
            n.tz = n.homeZ;
            pending.push({ type: 'toast', key: 'toast.native_hire_end' });
          } else {
            const side = (n.palette % 2 === 0 ? 1 : -1) * 2.1;
            n.tx = p.position.x + Math.cos(p.yaw) * side - Math.sin(p.yaw) * 2.4;
            n.tz = p.position.z - Math.sin(p.yaw) * side - Math.cos(p.yaw) * 2.4;
            n.job = 'social';
            n.jobT = Math.max(n.jobT, 2);
            // Help chip away at the player's gather target
            if (state.nearResourceId && Math.random() < dt * 0.55) {
              const node = state.resources.find((r) => r.id === state.nearResourceId && r.hp > 0);
              if (node && Math.hypot(node.x - n.x, node.z - n.z) < 8) {
                node.hp = Math.max(0, node.hp - 1);
                n.anim = 'work';
                if (node.hp <= 0) node.respawn = 28 + Math.random() * 20;
              }
            }
          }
        } else if (n.hostile && n.role !== 'child') {
          // Hostile natives chase and strike the player
          n.tx = p.position.x;
          n.tz = p.position.z;
          n.job = 'hunt';
          n.jobT = Math.max(n.jobT, 3);
          const pd = Math.hypot(n.x - p.position.x, n.z - p.position.z);
          if (pd < 2.1) {
            n.anim = 'fight';
            state.vitals.hp = Math.max(0, state.vitals.hp - 11 * dt);
            if (state.vitals.hp <= 0) {
              state.vitals.hp = 1;
              // Soft fail: knock player home instead of permadeath
              p.position.x = state.camp.x;
              p.position.z = state.camp.z + 4;
              p.position.y = heightAt(p.position.x, p.position.z) + 1;
              pending.push({ type: 'toast', key: 'toast.native_routed' });
            }
          }
        } else {
          // Stay loosely bound to their village (don't follow the player)
          const homeDist = Math.hypot(n.x - n.homeX, n.z - n.homeZ);
          if (homeDist > 48) {
            n.job = 'home';
            n.jobT = 6;
            n.tx = n.homeX;
            n.tz = n.homeZ;
          }
        }

        n.y = heightAt(n.x, n.z);
        const d = Math.hypot(n.x - p.position.x, n.z - p.position.z);
        if (d < 4.5) near = n.id;
      }

      // Reproduction: pair of adults in the same village → new child (capped)
      if (state.npcs.length < NATIVE_CAP && Math.random() < dt * 0.08) {
        const byVillage = new Map<string, NpcState[]>();
        for (const n of state.npcs) {
          if (n.role === 'child' || n.cool > 0) continue;
          const list = byVillage.get(n.villageId) ?? [];
          list.push(n);
          byVillage.set(n.villageId, list);
        }
        for (const [vid, adults] of byVillage) {
          if (state.npcs.filter((n) => n.villageId === vid).length >= VILLAGE_CAP) continue;
          const males = adults.filter((n) => n.gender === 'm');
          const females = adults.filter((n) => n.gender === 'f');
          if (!males.length || !females.length) continue;
          const m = males[Math.floor(Math.random() * males.length)];
          const f = females[Math.floor(Math.random() * females.length)];
          if (Math.hypot(m.x - f.x, m.z - f.z) > 8) continue;
          const ang = Math.random() * Math.PI * 2;
          const child = makeNpc(
            'child',
            'care',
            Math.random() < 0.5 ? 'f' : 'm',
            (m.palette + f.palette) % 4,
            f.x + Math.cos(ang) * 1.2,
            f.z + Math.sin(ang) * 1.2,
            f.homeX,
            f.homeZ,
            vid,
            0,
          );
          child.job = 'wander';
          child.anim = 'idle';
          m.cool = 55;
          f.cool = 55;
          state.npcs.push(child);
          break;
        }
      }
      state.nearNativeId = near;

      // Resource respawn + proximity prompt for equipped tool
      let nearRes: string | null = null;
      const tool = equipped();
      let nearScore = Infinity;
      const kindPriority = (k: ResourceKind) => (k === 'stone' ? 0 : k === 'scrap' ? 2 : 1);
      for (const n of state.resources) {
        if (n.hp <= 0) {
          n.respawn -= dt;
          if (n.respawn <= 0) {
            n.hp = n.maxHp;
            n.y = heightAt(n.x, n.z);
          }
          continue;
        }
        n.y = heightAt(n.x, n.z);
        if (TOOL_FOR[n.kind] !== tool) continue;
        const d = Math.hypot(n.x - p.position.x, n.z - p.position.z);
        if (d > 7.5) continue;
        const score = kindPriority(n.kind) * 100 + d;
        if (score < nearScore) {
          nearScore = score;
          nearRes = n.id;
        }
      }
      state.nearResourceId = nearRes;

      const horiz = Math.hypot(p.velocity.x, p.velocity.z);
      if (p.mounted) p.anim = horiz > 0.4 ? 'ride_horse' : 'ride_horse';
      else if (p.aiming) p.anim = equipped() === 'dart_rifle' ? 'aim_dart' : 'throw_net';
      else if (!p.grounded && p.velocity.y < -0.5) p.anim = 'fall';
      else if (!p.grounded && p.velocity.y > 0.4) p.anim = 'jump';
      else if (p.inWater && horiz > 0.2) p.anim = 'swim';
      else if (p.crouching && horiz > 0.15) p.anim = 'crouch';
      else if (p.sprinting && horiz > 0.5) p.anim = 'sprint';
      else if (horiz > 2.5) p.anim = 'run';
      else if (horiz > 0.15) p.anim = 'walk';
      else if (!['swing_axe', 'swing_pick', 'use_tool', 'throw_lasso', 'interact'].includes(p.anim))
        p.anim = p.crouching ? 'crouch' : 'idle';

      if (state.ward.on) state.ward.upkeepDays = Math.max(0, state.ward.upkeepDays - dt / 120);

      // Adam companion: carry on shoulders OR follow + help with same work
      const c = state.companion;
      if (c.carried) {
        c.x = p.position.x;
        c.z = p.position.z;
        c.y = p.position.y;
        c.yaw = p.yaw;
        c.anim = 'idle';
        c.helping = false;
      } else {
        const dx = p.position.x - c.x;
        const dz = p.position.z - c.z;
        const dist = Math.hypot(dx, dz);
        c.yaw = Math.atan2(dx, dz);
        if (dist > 1.4) {
          const spd = p.sprinting ? 5.8 : 3.6;
          c.x += (dx / dist) * spd * dt;
          c.z += (dz / dist) * spd * dt;
          c.anim = p.sprinting ? 'sprint' : dist > 3 ? 'run' : 'walk';
        } else if (!c.helping) {
          c.anim = 'idle';
        }
        c.y = heightAt(c.x, c.z);
        // stay helping briefly while player works
        if (c.helping) {
          if (['swing_axe', 'swing_pick', 'use_tool'].includes(p.anim)) {
            c.anim = 'help';
            c.yaw = p.yaw;
            // stand beside player
            c.x = p.position.x + Math.cos(p.yaw) * 0.9;
            c.z = p.position.z - Math.sin(p.yaw) * 0.9;
            c.y = heightAt(c.x, c.z);
          } else {
            c.helping = false;
          }
        }
      }
    },
    drainEvents() {
      return pending.splice(0, pending.length);
    },
  };

  state.player.position.y = heightAt(state.player.position.x, state.player.position.z) + 1;
  return api;
}

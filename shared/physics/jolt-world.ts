/**
 * WORLD W-A3 (Physics P1): the one adapter around JoltPhysics.js (MIT, 1.1.2). Every Jolt object created here is
 * destroyed here: callers only see plain numbers, so nothing leaks WASM memory. The same file runs in the browser
 * (behind ?phys=1) and in Node (the room server), so host, guests and server can share one collision model.
 *
 * Tier: authoritative collision only — hero / NPC capsules (CharacterVirtual) against a terrain heightfield and static
 * colliders (houses, trees, rocks). Dynamic bodies (felled logs, buoyancy) come in P2 on the same world.
 *
 * Coordinates are the game's: x / z on the ground, y up, metres. Static colliders sit with their base on y.
 */
type J = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- the Jolt module is large; typed at the API edge

const LAYER_STATIC = 0;
const LAYER_MOVING = 1;
const NUM_LAYERS = 2;

let joltPromise: Promise<J> | null = null;
let joltModule: J | null = null;
/** Loads the WASM once per process (browser tab or Node server). */
export function loadJolt(): Promise<J> {
  joltPromise ??= import('jolt-physics/wasm-compat')
    .then((m) => (m.default as unknown as () => Promise<J>)())
    .then((J) => (joltModule = J));
  return joltPromise;
}
/** True once loadJolt() has finished: createPhysWorldSync may then be used. */
export function joltLoaded(): boolean {
  return joltModule !== null;
}

export interface CharacterState {
  x: number;
  y: number;
  z: number;
  /** On walkable ground (not sliding, not in the air). */
  onGround: boolean;
}

export interface PhysWorld {
  /**
   * Terrain as an n×n heightfield sampled from `heightAt`, cell metres apart, with its min corner at (x0, z0).
   * n is rounded up to a multiple of 4 (Jolt's block size). Returns an id for removeBody (to slide the window).
   */
  addHeightfield(x0: number, z0: number, cell: number, n: number, heightAt: (x: number, z: number) => number): number;
  /** Upright cylinder, base at y (houses as their footprint circle, tree trunks). */
  addStaticCylinder(x: number, y: number, z: number, radius: number, height: number): number;
  /** Axis-aligned box rotated by yaw about y, base at y. */
  addStaticBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw?: number): number;
  addStaticSphere(x: number, y: number, z: number, radius: number): number;
  removeBody(id: number): void;
  /** A walking capsule (radius, total height), feet at (x, y, z). */
  addCharacter(id: string, x: number, y: number, z: number, radius?: number, height?: number): void;
  removeCharacter(id: string): void;
  /**
   * Moves a character for dt seconds with the wanted horizontal velocity (m/s); gravity, slopes, steps and sliding
   * along walls are Jolt's. jumpV > 0 adds an upward speed if on the ground. Returns the new feet position.
   */
  moveCharacter(id: string, vx: number, vz: number, dt: number, jumpV?: number): CharacterState;
  /** Teleport (respawn, travel): no sweep. */
  setCharacterPosition(id: string, x: number, y: number, z: number): void;
  /** Steps dynamic bodies (none in P1; kept so P2 plugs in without API change). */
  step(dt: number): void;
  readonly bodyCount: number;
  dispose(): void;
}

interface Char {
  cv: J;
  vy: number;
}

export async function createPhysWorld(maxBodies = 4096): Promise<PhysWorld> {
  return buildWorld(await loadJolt(), maxBodies);
}

/** The same world without waiting, once joltLoaded() (a server room that must step physics from tick 0). */
export function createPhysWorldSync(maxBodies = 4096): PhysWorld {
  if (!joltModule) throw new Error('Jolt not loaded yet (await loadJolt())');
  return buildWorld(joltModule, maxBodies);
}

function buildWorld(Jolt: J, maxBodies: number): PhysWorld {
  const own: J[] = []; // long-lived Jolt objects destroyed on dispose (in reverse order)
  const keep = <T>(o: T): T => {
    own.push(o);
    return o;
  };

  const settings = new Jolt.JoltSettings();
  settings.mMaxBodies = maxBodies;
  settings.mMaxBodyPairs = maxBodies * 2;
  settings.mMaxContactConstraints = maxBodies;
  const pairs = new Jolt.ObjectLayerPairFilterTable(NUM_LAYERS);
  pairs.EnableCollision(LAYER_STATIC, LAYER_MOVING);
  pairs.EnableCollision(LAYER_MOVING, LAYER_MOVING);
  const bpStatic = new Jolt.BroadPhaseLayer(0);
  const bpMoving = new Jolt.BroadPhaseLayer(1);
  const bpi = new Jolt.BroadPhaseLayerInterfaceTable(NUM_LAYERS, 2);
  bpi.MapObjectToBroadPhaseLayer(LAYER_STATIC, bpStatic);
  bpi.MapObjectToBroadPhaseLayer(LAYER_MOVING, bpMoving);
  settings.mObjectLayerPairFilter = pairs;
  settings.mBroadPhaseLayerInterface = bpi;
  settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpi, 2, pairs, NUM_LAYERS);
  const jolt = new Jolt.JoltInterface(settings);
  Jolt.destroy(settings); // the interface took ownership of the filters
  Jolt.destroy(bpStatic);
  Jolt.destroy(bpMoving);
  const system = jolt.GetPhysicsSystem();
  const bodies = system.GetBodyInterface();

  const gravity = keep(new Jolt.Vec3(0, -9.81, 0));
  const upd = keep(new Jolt.ExtendedUpdateSettings());
  upd.mStickToFloorStepDown = new Jolt.Vec3(0, -0.5, 0);
  upd.mWalkStairsStepUp = new Jolt.Vec3(0, 0.45, 0);
  const bpFilter = keep(new Jolt.DefaultBroadPhaseLayerFilter(jolt.GetObjectVsBroadPhaseLayerFilter(), LAYER_MOVING));
  const objFilter = keep(new Jolt.DefaultObjectLayerFilter(jolt.GetObjectLayerPairFilter(), LAYER_MOVING));
  const bodyFilter = keep(new Jolt.BodyFilter());
  const shapeFilter = keep(new Jolt.ShapeFilter());
  const tmpV = keep(new Jolt.Vec3(0, 0, 0));
  const tmpR = keep(new Jolt.RVec3(0, 0, 0));
  const identity = keep(Jolt.Quat.prototype.sIdentity());

  const ids = new Map<number, J>(); // our id → BodyID
  let nextId = 1;
  const chars = new Map<string, Char>();

  const addStatic = (shape: J, x: number, y: number, z: number, rot: J = identity): number => {
    tmpR.Set(x, y, z);
    const bcs = new Jolt.BodyCreationSettings(shape, tmpR, rot, Jolt.EMotionType_Static, LAYER_STATIC);
    const body = bodies.CreateBody(bcs);
    Jolt.destroy(bcs);
    const bid = body.GetID();
    bodies.AddBody(bid, Jolt.EActivation_DontActivate);
    const id = nextId++;
    ids.set(id, bid);
    return id;
  };
  const shapeOf = (ss: J): J => {
    const res = ss.Create();
    const sh = res.Get();
    sh.AddRef(); // the body keeps its own ref; ours is released when the result goes
    Jolt.destroy(res);
    Jolt.destroy(ss);
    return sh;
  };

  const world: PhysWorld = {
    addHeightfield(x0, z0, cell, n, heightAt) {
      const N = Math.max(8, Math.ceil(n / 4) * 4);
      const ss = new Jolt.HeightFieldShapeSettings();
      ss.mOffset = new Jolt.Vec3(0, 0, 0);
      ss.mScale = new Jolt.Vec3(cell, 1, cell);
      ss.mSampleCount = N;
      ss.mBlockSize = 4;
      ss.mHeightSamples.resize(N * N);
      const hs = new Float32Array(Jolt.HEAPF32.buffer, Jolt.getPointer(ss.mHeightSamples.data()), N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hs[j * N + i] = heightAt(x0 + i * cell, z0 + j * cell);
      const sh = shapeOf(ss);
      const id = addStatic(sh, x0, 0, z0);
      sh.Release();
      return id;
    },
    addStaticCylinder(x, y, z, radius, height) {
      const sh = shapeOf(new Jolt.CylinderShapeSettings(height / 2, radius, Math.min(0.05, radius * 0.5)));
      const id = addStatic(sh, x, y + height / 2, z);
      sh.Release();
      return id;
    },
    addStaticBox(x, y, z, hx, hy, hz, yaw = 0) {
      const half = new Jolt.Vec3(hx, hy, hz);
      const sh = shapeOf(new Jolt.BoxShapeSettings(half, Math.min(0.05, hx, hy, hz)));
      Jolt.destroy(half);
      const axis = new Jolt.Vec3(0, 1, 0);
      const q = Jolt.Quat.prototype.sRotation(axis, yaw);
      const id = addStatic(sh, x, y + hy, z, q);
      Jolt.destroy(axis);
      Jolt.destroy(q);
      sh.Release();
      return id;
    },
    addStaticSphere(x, y, z, radius) {
      const sh = shapeOf(new Jolt.SphereShapeSettings(radius));
      const id = addStatic(sh, x, y, z);
      sh.Release();
      return id;
    },
    removeBody(id) {
      const bid = ids.get(id);
      if (!bid) return;
      bodies.RemoveBody(bid);
      bodies.DestroyBody(bid);
      ids.delete(id);
    },
    addCharacter(id, x, y, z, radius = 0.35, height = 1.8) {
      world.removeCharacter(id);
      const half = Math.max(0.05, height / 2 - radius);
      const cap = new Jolt.CapsuleShapeSettings(half, radius);
      const off = new Jolt.Vec3(0, half + radius, 0); // feet at the body origin
      const rts = new Jolt.RotatedTranslatedShapeSettings(off, identity, cap);
      const sh = shapeOf(rts);
      Jolt.destroy(off);
      const cs = new Jolt.CharacterVirtualSettings();
      cs.mShape = sh;
      cs.mMaxSlopeAngle = (50 * Math.PI) / 180;
      cs.mCharacterPadding = 0.02;
      cs.mPenetrationRecoverySpeed = 1;
      cs.mPredictiveContactDistance = 0.1;
      const plane = new Jolt.Plane(Jolt.Vec3.prototype.sAxisY(), -radius); // supporting volume: lower sphere
      cs.mSupportingVolume = plane;
      tmpR.Set(x, y, z);
      const cv = new Jolt.CharacterVirtual(cs, tmpR, identity, system);
      Jolt.destroy(plane);
      Jolt.destroy(cs);
      sh.Release();
      chars.set(id, { cv, vy: 0 });
    },
    removeCharacter(id) {
      const c = chars.get(id);
      if (!c) return;
      Jolt.destroy(c.cv);
      chars.delete(id);
    },
    moveCharacter(id, vx, vz, dt, jumpV = 0) {
      const c = chars.get(id);
      if (!c) return { x: 0, y: 0, z: 0, onGround: false };
      const grounded = c.cv.GetGroundState() === Jolt.EGroundState_OnGround;
      if (grounded) c.vy = jumpV > 0 ? jumpV : 0;
      else c.vy = Math.max(-40, c.vy - 9.81 * dt);
      tmpV.Set(vx, c.vy, vz);
      c.cv.SetLinearVelocity(tmpV);
      c.cv.ExtendedUpdate(dt, gravity, upd, bpFilter, objFilter, bodyFilter, shapeFilter, jolt.GetTempAllocator());
      const p = c.cv.GetPosition();
      return { x: p.GetX(), y: p.GetY(), z: p.GetZ(), onGround: c.cv.GetGroundState() === Jolt.EGroundState_OnGround };
    },
    setCharacterPosition(id, x, y, z) {
      const c = chars.get(id);
      if (!c) return;
      tmpR.Set(x, y, z);
      c.cv.SetPosition(tmpR);
      c.vy = 0;
    },
    step(dt) {
      if (dt > 0) jolt.Step(Math.min(dt, 1 / 15), 1);
    },
    get bodyCount() {
      return ids.size;
    },
    dispose() {
      for (const id of [...chars.keys()]) world.removeCharacter(id);
      for (const id of [...ids.keys()]) world.removeBody(id);
      while (own.length) Jolt.destroy(own.pop());
      Jolt.destroy(jolt);
    },
  };
  return world;
}

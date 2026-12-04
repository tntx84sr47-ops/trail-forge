/** Online mode (protocol v2): the local Game object becomes a view of the server world.
    Commands go to the server (movement is also predicted here), the state is linked from snap/frames. No DOM/THREE. */
import { SLICE_KEYS, type Game, type GameCommand, type GameEvent } from '../../../shared/index.ts';
import type { NetEvent, TfClient } from './tf-client';
import { linkReplica, reconcile, routeOf, serverBodyFrom, trackServerBody, type Any, type ServerBody } from './replica';

export const NET_WORLD_KEY = 'tf_net_world';
export interface NetWorld {
  seed: number;
  mapId: 'moontrail' | 'florida';
  worldV?: 1 | 2;
}

export function readNetWorld(store: Pick<Storage, 'getItem'> | undefined = typeof sessionStorage !== 'undefined' ? sessionStorage : undefined): NetWorld | null {
  try {
    const raw = store?.getItem(NET_WORLD_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as NetWorld;
    return Number.isFinite(j.seed) && (j.mapId === 'moontrail' || j.mapId === 'florida') ? j : null;
  } catch {
    return null;
  }
}

const MOVE_MIN_MS = 60;
const LOOK_MIN_MS = 100;
const LOOK_EPS = 0.03;

export interface OnlineSimOpts {
  now?: () => number;
  /** Shown when a guest tries something only the room host can do (placing buildings). */
  hostOnlyToast?: () => void;
  /** Return false when the snapshot belongs to another world (seed/map) so the caller can reload into it. */
  accept?: (base: Any) => boolean;
}

export class OnlineSim {
  active = false;
  me = '';
  srv: ServerBody = { x: 0, y: 0, z: 0, yaw: 0 };
  /** Diagnostics for tests. */
  stats = { frames: 0, pulls: 0, snaps: 0, sent: 0, events: 0 };
  private events: GameEvent[] = [];
  private readonly now: () => number;
  private rawCommand: Game['command'];
  private rawTick: Game['tick'];
  private rawDrain: Game['drainEvents'];
  private moveSent = { x: 0, z: 0, sprint: false, at: -1e9 };
  private moveWant: { x: number; z: number; sprint: boolean } | null = null;
  private lookSent = { yaw: 0, pitch: 0, at: -1e9 };
  private lookWant: { yaw: number; pitch: number } | null = null;

  private readonly game: Game;
  private readonly net: TfClient;
  private readonly opts: OnlineSimOpts;

  constructor(game: Game, net: TfClient, opts: OnlineSimOpts = {}) {
    this.game = game;
    this.net = net;
    this.opts = opts;
    this.now = opts.now ?? (() => performance.now());
    this.rawCommand = game.command.bind(game);
    this.rawTick = game.tick.bind(game);
    this.rawDrain = game.drainEvents.bind(game);
    game.command = (cmd, pid) => this.command(cmd, pid);
    game.tick = (dt) => this.tick(dt);
    game.drainEvents = () => this.drain();
    net.on((e) => this.onNet(e));
  }

  get isHost(): boolean {
    return !!this.net.room && this.net.room.host === this.me;
  }

  private onNet(e: NetEvent): void {
    if (e.k === 'snap') this.start();
    else if (e.k === 'frame' && this.active) this.onFrame(e.frame);
    else if (e.k === 'events' && this.active) {
      for (const ev of e.list as GameEvent[]) this.events.push(ev);
      this.stats.events += e.list.length;
    }
  }

  start(): void {
    const base = this.net.base;
    const me = this.net.playerId;
    if (!base || !me || !base.slices || !base.players?.[me]) return;
    if (this.opts.accept && !this.opts.accept(base)) return;
    this.me = me;
    this.active = true;
    this.stats.snaps++;
    const body = serverBodyFrom(base, me);
    if (body) this.srv = body;
    const p = this.game.state.player;
    if (body) {
      p.position.x = body.x;
      p.position.y = body.y;
      p.position.z = body.z;
      p.yaw = body.yaw;
    }
    this.link();
    this.followDialogPanel();
  }

  stop(): void {
    this.active = false;
  }

  private link(): void {
    linkReplica(this.game.state, this.net.base as Any, this.me, SLICE_KEYS);
  }

  /** The server opens/closes dialogs through its own panel field, which stays local here. */
  private followDialogPanel(): void {
    const st = this.game.state;
    if (st.dialog && st.panel !== 'dialog') st.panel = 'dialog';
    else if (!st.dialog && st.panel === 'dialog') st.panel = null;
  }

  private onFrame(frame: Parameters<typeof trackServerBody>[1]): void {
    const base = this.net.base as Any;
    if (!base) return;
    const st = this.game.state;
    const pre = { x: st.player.position.x, y: st.player.position.y, z: st.player.position.z, yaw: st.player.yaw, vx: st.player.velocity?.x ?? 0, vz: st.player.velocity?.z ?? 0 };
    trackServerBody(this.srv, frame, base, this.me);
    this.link();
    const p = st.player;
    const r = reconcile(pre, this.srv);
    p.position.x = r.x;
    p.position.z = r.z;
    p.position.y = r.snapped ? this.srv.y : pre.y;
    p.yaw = pre.yaw;
    if (p.velocity) {
      p.velocity.x = pre.vx;
      p.velocity.z = pre.vz;
    }
    if (r.snapped || r.x !== pre.x || r.z !== pre.z) this.stats.pulls++;
    this.stats.frames++;
    this.followDialogPanel();
  }

  private send(cmd: GameCommand): void {
    if (this.net.sendCmd(cmd as unknown as Record<string, unknown>)) this.stats.sent++;
  }

  private command(cmd: GameCommand, pid?: string): boolean {
    if (!this.active || pid !== undefined) return this.rawCommand(cmd, pid);
    switch (routeOf(cmd.type)) {
      case 'local':
        if (cmd.type === 'openPanel' && this.game.state.dialog && cmd.panel !== 'dialog') this.send({ type: 'dialogClose' });
        return this.rawCommand(cmd);
      case 'both':
        if (cmd.type === 'move') this.moveWant = { x: cmd.x, z: cmd.z, sprint: !!cmd.sprint };
        else if (cmd.type === 'look') this.lookWant = { yaw: cmd.yaw, pitch: cmd.pitch };
        else this.send(cmd);
        return this.rawCommand(cmd);
      case 'build':
        if (this.isHost) this.send(cmd);
        return this.rawCommand(cmd);
      default:
        if (cmd.type === 'buildPlace' && !this.isHost) {
          this.opts.hostOnlyToast?.();
          return false;
        }
        this.send(cmd);
        return true;
    }
  }

  private tick(dt: number): void {
    if (!this.active) {
      this.rawTick(dt);
      return;
    }
    this.flushStreams();
    this.game.playerTick(dt);
  }

  /** Movement and look are streamed at a bounded rate; a stop is always sent at once. */
  private flushStreams(): void {
    const t = this.now();
    const m = this.moveWant;
    if (m) {
      const changed = Math.abs(m.x - this.moveSent.x) > 0.04 || Math.abs(m.z - this.moveSent.z) > 0.04 || m.sprint !== this.moveSent.sprint;
      const stop = m.x === 0 && m.z === 0 && (this.moveSent.x !== 0 || this.moveSent.z !== 0);
      if (changed && (stop || t - this.moveSent.at >= MOVE_MIN_MS)) {
        this.send({ type: 'move', x: m.x, z: m.z, sprint: m.sprint });
        this.moveSent = { x: m.x, z: m.z, sprint: m.sprint, at: t };
      }
    }
    const l = this.lookWant;
    if (l && t - this.lookSent.at >= LOOK_MIN_MS && (Math.abs(l.yaw - this.lookSent.yaw) > LOOK_EPS || Math.abs(l.pitch - this.lookSent.pitch) > LOOK_EPS)) {
      this.send({ type: 'look', yaw: l.yaw, pitch: l.pitch });
      this.lookSent = { yaw: l.yaw, pitch: l.pitch, at: t };
    }
  }

  private drain(): GameEvent[] {
    if (!this.active) return this.rawDrain();
    this.rawDrain();
    return this.events.splice(0);
  }
}

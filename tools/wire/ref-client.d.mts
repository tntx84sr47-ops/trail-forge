export interface RefResult {
  playerId: string;
  code: string;
  tick: number;
  frames: number;
  poses: number;
  events: number;
  acked: boolean;
  members: number;
  keys: string[];
  players: number;
  state: unknown;
}
export interface RefOpts {
  url?: string;
  code?: string;
  name?: string;
  room?: string;
  profile?: 'adult' | 'child';
  char?: 'hero' | 'jacqueline';
  tier?: 'full' | 'lite';
  frames?: number;
  timeoutMs?: number;
  log?: (s: string) => void;
}
export function applyFrame(state: unknown, f: { set?: [string, unknown][]; del?: string[] }): unknown;
export function runRefClient(opts?: RefOpts): Promise<RefResult>;

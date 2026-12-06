/**
 * C-B1 — mob brains on behaviour trees (mistreevous via bt.ts).
 *
 * Stage b: the main mode step of the B1 state machine as a tree, built from the same MODE_STEPS the switch in mobs.ts
 * calls, so a room gives bit-identical results either way (tests/c-b1-brain.test.ts). Flee / stagger / sleep / light
 * fear, tactic `pre` hooks and Family rules (calm bar, stamina only, rest) stay in tickMobs and rules.ts, so Family and
 * Classic stay non-violent whatever a tree says. Off by default: `ensureCombat(state).bt = ['touched_wolf']` turns it
 * on per mob id. New behaviour is added here as branches, not as more switch cases.
 */
import { makeBrain, type Brain } from "./bt.ts";
import { MODE_STEPS as S, type ModeCtx } from "./mobs.ts";

export const MOB_TREE = `root {
  selector {
    sequence {
      condition [InMode, "idle"]
      action [HomeStep]
      selector {
        action [NoticeSeen]
        condition [WalkingHome]
        action [Prowl]
        action [Wander]
      }
    }
    sequence {
      condition [InMode, "notice"]
      action [Notice]
    }
    sequence {
      condition [InMode, "approach"]
      selector {
        action [Leash]
        action [DropLost]
        action [TacticHold]
        action [WindUp]
        action [Chase]
      }
    }
    sequence {
      condition [InMode, "telegraph"]
      action [Telegraph]
    }
    sequence {
      condition [InMode, "attack"]
      action [Attack]
    }
    sequence {
      condition [InMode, "recover"]
      action [Recover]
    }
  }
}`;

let brain: Brain<ModeCtx> | null = null;

/** The shared mob brain (built on first use; one instance serves every mob: the tree keeps no state between ticks). */
export function mobBrain(): Brain<ModeCtx> {
  return (brain ??= makeBrain<ModeCtx>(
    MOB_TREE,
    {
      conditions: {
        InMode: (x, mode) => x.m.mode === mode,
        WalkingHome: (x) => x.busy,
      },
      actions: {
        HomeStep: (x) => S.homeStep(x),
        NoticeSeen: (x) => S.noticeSeen(x),
        Prowl: (x) => S.prowl(x),
        Wander: (x) => S.wander(x),
        Notice: (x) => S.notice(x),
        Leash: (x) => S.leash(x),
        DropLost: (x) => S.dropLost(x),
        TacticHold: (x) => S.tacticHold(x),
        WindUp: (x) => S.windUp(x),
        Chase: (x) => S.chase(x),
        Telegraph: (x) => S.telegraph(x),
        Attack: (x) => S.attack(x),
        Recover: (x) => S.recover(x),
      },
    },
    // No lotto / wait nodes yet; when they come, draw from the room rng stream, not Math.random.
    (x) => ((x.c.seq * 2654435761) >>> 0) / 4294967296,
    (x) => x.dt,
  ));
}

export function brainStep(x: ModeCtx): void {
  mobBrain().step(x);
}

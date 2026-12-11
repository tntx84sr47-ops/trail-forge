// HIST-NPC-INTELLIGENCE: review only, source 0f4b4d414f34faf1ab20c9f2eb82df5fa09a809e. Exact helper extraction with TS annotations removed.
const pins={
  "shared/npc-hold.ts": "1c2e1c8d2fe8409b4b1017eaa1b3d7a85c029a3a",
  "shared/world/village-day.ts": "4977bb029b04d18dc140b83cd88668ce20debe56",
  "shared/villages/brain.ts": "a69de805559d6bd0d49ce6c5f119dfdbdf458f80",
  "shared/villages/sim.ts": "a38ec95e0a4cc34269b83cce7a45ad1287820e4d",
  "tests/npc-hold.test.ts": "bc7794396467404e480785f9636423ffffccc583",
  "tests/world-villager-brain.test.ts": "77d5a653c80ef948d792829ad39c13a0fda89638",
  "shared/create-game.ts": "9effcf407e10c38614e8799fbc83a49b6905ae78"
};
const order=["Busy","DayErrand","Child","Elder","Carry","Build","Guard","Fisher","Food","Gather","Trade","Rest","Idle"];
const isKeeper=n=>typeof n.shopKeep==='string'&&n.shopKeep!=='';
const isAbed=n=>typeof n.taskTargetId==='string'&&n.taskTargetId.startsWith('day:abed:');
const HOLD_STAND_M = 3;
/** The longest hold one command can ask for (s): a stuck or missing release never freezes a villager for good. */
const HOLD_MAX_S = 30;

/** `npcHold` command: true when the villager took it. Hostile, knocked-out, hired, child and shopkeeper villagers never hold.
 *  `seconds <= 0` releases a held villager at the next tick (the line ended early or the scene was skipped). */
function npcHoldCommand(state,id,seconds) {
  const n = state.npcs?.find((x) => x.id === id);
  if (!n || !Number.isFinite(seconds)) return false;
  if (seconds <= 0) {
    if (n.hold === undefined) return false;
    n.hold = 1e-6;
    return true;
  }
  if (n.hostile || n.knockedOutT > 0 || n.hiredT > 0 || n.role === 'child' || n.profession === 'child' || isKeeper(n)) return false;
  n.hold = Math.min(HOLD_MAX_S, seconds);
  return true;
}

/**
 * One near tick of a held villager (call only when `n.hold !== undefined`).
 *  'stand' = within reach of the hero, facing them: the caller returns;
 *  'walk'  = target set 3 m from the hero, the caller's normal walking code takes the step;
 *  'done'  = released: idle with no errand, the council gives the next one (back to work).
 */
function npcHoldStep(n,state,dt) {
  const left = (n.hold ?? 0) - dt;
  if (!(left > 0)) {
    n.hold = undefined;
    n.taskKind = 'idle';
    n.taskTargetId = null;
    n.workT = 0;
    n.tx = n.x;
    n.tz = n.z;
    return 'done';
  }
  n.hold = left;
  n.taskKind = 'idle';
  n.taskTargetId = null;
  n.workT = 0;
  const p = state.player.position;
  const dx = n.x - p.x;
  const dz = n.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d <= HOLD_STAND_M + 0.7) { // the walking code stops 0.6 m short of its target: 3.6 m counts as arrived
    n.tx = n.x;
    n.tz = n.z;
    n.yaw = Math.atan2(-dx, -dz);
    n.anim = 'idle';
    return 'stand';
  }
  const k = HOLD_STAND_M / d;
  n.tx = p.x + dx * k;
  n.tz = p.z + dz * k;
  return 'walk';
}

function candidateCommand(state,id,seconds) {
  const n = state.npcs?.find((x) => x.id === id);
  if (!n || !Number.isFinite(seconds)) return false;
  if (seconds <= 0) {
    if (n.hold === undefined) return false;
    n.hold = 1e-6;
    return true;
  }
  if (n.hostile || n.knockedOutT > 0 || n.hiredT > 0 || n.role === 'child' || n.profession === 'child' || isKeeper(n)) return false;
  if (isAbed(n)) return false;
  n.hold = Math.min(HOLD_MAX_S, seconds);
  return true;
}


const clone=o=>JSON.parse(JSON.stringify(o));
const world=n=>({npcs:[n],player:{position:{x:0,z:0}}});
let cases=0,legacyAbedAccepted=0,candidateAbedAccepted=0,fail=0,cargoAccepted=0;
for(const role of ['adult','child','elder'])for(const profession of ['farmer','child','elder','guard'])for(const hostile of [false,true])for(const hiredT of [0,1])for(const knockedOutT of [0,1])for(const keeper of [false,true])for(const abed of [false,true])for(const cargo of [null,{wood:2}])for(const seconds of [1,10,30,60]){
 const n={id:'n1',role,profession,hostile,hiredT,knockedOutT,shopKeep:keeper?'shop':undefined,taskTargetId:abed?'day:abed:h1':'r1',cargo,x:3,z:0,tx:3,tz:0,workT:0};
 const a=clone(n),b=clone(n);const x=npcHoldCommand(world(a),'n1',seconds),y=candidateCommand(world(b),'n1',seconds);
 cases++;if(abed&&x)legacyAbedAccepted++;if(abed&&y)candidateAbedAccepted++;if(cargo&&x)cargoAccepted++;
 if(y!==(x&&!abed)|| (y&&b.hold!==Math.min(30,seconds)))fail++;
}
const sleep={id:'n1',role:'adult',profession:'farmer',hostile:false,hiredT:0,knockedOutT:0,taskTargetId:'day:abed:h1',x:3,z:0,tx:3,tz:0,workT:0};
npcHoldCommand(world(sleep),'n1',10);const sleptStep=npcHoldStep(sleep,world(sleep),.05);
let expiryCases=0;for(const seconds of [1,5,10,30,60])for(const dt of [.05,.1,.5,1,2]){
 const n={...sleep,hold:undefined,taskTargetId:'r1'};candidateCommand(world(n),'n1',seconds);let elapsed=0;while(n.hold!==undefined&&elapsed<40){npcHoldStep(n,world(n),dt);elapsed+=dt;}expiryCases++;if(n.hold!==undefined||elapsed>Math.min(30,seconds)+dt+.0001)fail++;
}
const result={pins,order,cases,legacyAbedAccepted,candidateAbedAccepted,cargoAccepted,expiryCases,fail,sleepStep:sleptStep,sleepMarkerAfter:sleep.taskTargetId};console.log(JSON.stringify(result,null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;

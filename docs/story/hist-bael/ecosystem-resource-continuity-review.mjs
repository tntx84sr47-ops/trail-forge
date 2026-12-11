// HIST-ECOSYSTEM resource continuity review. Source e552b75cd3696c30fa0ef5df8f9db0795d77f064. Review only.
// Fresh seeded resource fixture, not a real game export/import. Candidate applies sparse deltas to surviving canonical seeded nodes.
const pins={
  "shared/create-game.ts": "9effcf407e10c38614e8799fbc83a49b6905ae78",
  "shared/save.ts": "b9cf11e80c6045b27a4669d0592633932f463505",
  "shared/world/logs.ts": "98f6eb5a2200086fbe47503854ce4b597d36328d",
  "shared/villages/sim.ts": "a38ec95e0a4cc34269b83cce7a45ad1287820e4d",
  "data/plants.json": "7f6d81b3163e90be5f136b8e6fbfef16d7b9b3a3",
  "data/animals.json": "b2dc9f801ad8fa7dffbe0f88643b8a60ee6fdd2f"
};
const hp={"tree":12,"stone":10,"fiber":6,"scrap":6};
const clone=x=>JSON.parse(JSON.stringify(x));
function base(kind){return {id:'seed:'+kind,kind,hp:hp[kind],maxHp:hp[kind],respawn:0,x:10,y:0,z:10};}
function step(n,dt){if(n.hp<=0){n.respawn-=dt;if(n.respawn<=0){n.hp=n.maxHp;n.y=0;}}} // source respawn branch; fixture flat terrain
function sparse(n){return n.hp!==n.maxHp||n.respawn>0?{id:n.id,kind:n.kind,hp:n.hp,respawn:Math.max(0,n.respawn)}:null;}
function restore(n,d){if(!d||d.id!==n.id||d.kind!==n.kind)return false;if(!Number.isFinite(d.hp)||d.hp<0||d.hp>n.maxHp||!Number.isFinite(d.respawn)||d.respawn<0)return false;n.hp=d.hp;n.respawn=d.respawn;return true;}
let cases=0,baselineMismatch=0,candidateMismatch=0,continuityChecks=0,fail=0;
for(const kind of Object.keys(hp))for(let damage=0;damage<=hp[kind];damage++)for(const delay of [28,35,50,64])for(const elapsed of [0,1,15,27,28,34,35,49,50,63,64,70]){
 const a=base(kind);a.hp-=damage;if(a.hp===0)a.respawn=delay;step(a,elapsed);const fresh=base(kind),candidate=base(kind);const d=sparse(a);if(d)restore(candidate,clone(d));cases++;
 const equivalent=(a,b)=>a.hp===b.hp&&(a.hp>0||Math.max(0,a.respawn)===Math.max(0,b.respawn));
 if(!equivalent(a,fresh))baselineMismatch++;if(!equivalent(a,candidate)){candidateMismatch++;fail++;}
 for(const dt of [0.05,1,2,30,70]){const x=clone(a),y=clone(candidate);step(x,dt);step(y,dt);continuityChecks++;if(!equivalent(x,y))fail++;}
}
let invalid=0;for(const d of [{hp:NaN,respawn:1},{hp:-1,respawn:1},{hp:999,respawn:1},{hp:0,respawn:Infinity},{hp:0,respawn:-1},{hp:0,respawn:1,id:'other'},{hp:0,respawn:1,kind:'stone'}]){const n=base('tree');if(!restore(n,{id:n.id,kind:n.kind,...d})&&n.hp===n.maxHp)invalid++;else fail++;}
console.log(JSON.stringify({pins,cases,baselineMismatch,candidateMismatch,continuityChecks,invalid,fail},null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;

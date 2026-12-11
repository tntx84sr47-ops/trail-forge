// HIST-DYNAMIC-EVENTS review-only. Source main eb7f5c1149c57f01d252fda420f2c4a0b332918d.
// seasons 3c5157d8dac028bd8fec91c228129fde8eb3b6e5; building 70a8488c2ded48c618571aadf9537c4bf26c6b9e; create-game 3afa35b42d825b4d216e518b8d3f46e56134cd8e.
// Copied season/photo/weather sub-blocks; weather fixture omits surrounding tick, season update, lightning,
// actual RNG, guards, persistence and world-authority. No actual game or historical clock asserted.
// Large dt diagnostic is synthetic: actual step bounds unknown; no live timing defect claimed.
const DAY_SEC=120,SEASON_DAYS=6;
function seasonFor(mapId,simTime) {
  if (mapId !== 'florida') return 'dry';
  const day = Math.floor(simTime / DAY_SEC);
  return Math.floor(day / SEASON_DAYS) % 2 === 0 ? 'wet' : 'dry';
}

function stormBoost(season) {
  return season === 'wet' ? 0.25 : -0.2;
}

function photoTarget(animals,px,pz,yaw,maxDist=32,halfAngle=.62) {
  let best = null;
  let bestD = Infinity;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  for (const a of animals) {
    const dx = a.x - px;
    const dz = a.z - pz;
    const d = Math.hypot(dx, dz);
    if (d > maxDist || d < 0.5) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d)));
    if (ang <= halfAngle && d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

function weatherStep(state,weatherT,dt,rng){
 weatherT += dt;
 if (weatherT > 45) {
        weatherT = 0;
        const tod = state.timeOfDay;
        const afternoon = tod > 0.45 && tod < 0.7;
        if (state.mapId === 'florida') {
          const wetBoost = stormBoost(state.season);
          if (state.weather === 'clear' && afternoon && rng.next() > 0.35 - wetBoost)
            state.weather = rng.next() > 0.5 ? 'storm' : 'rain';
          else if (state.weather !== 'clear' && rng.next() > 0.4) {
            if (state.weather === 'rain' || state.weather === 'storm') state.rainbowT = 18;
            state.weather = 'clear';
          } else if (state.weather === 'clear' && rng.next() > 0.85) state.weather = 'fog';
        } else {
          const prev = state.weather;
          state.weather = state.weather === 'clear' ? (rng.next() > 0.5 ? 'rain' : 'storm') : 'clear';
          if (prev !== 'clear' && state.weather === 'clear') state.rainbowT = 12;
        }
      }
      state.wind = 0.25 + Math.sin(state.timeOfDay * 6) * 0.2 + (state.weather === 'storm' ? 0.35 : 0);
      state.timeOfDay = (state.timeOfDay + dt * 0.0035) % 1;
      if (state.rainbowT > 0) state.rainbowT = Math.max(0, state.rainbowT - dt);
 return weatherT;
}

function run(){
 const cases=[];const add=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 let total=0,pass=0;for(let i=0;i<7200;i++){total++;if(seasonFor("florida",i)===seasonFor("florida",i+1440)&&seasonFor("moontrail",i)==="dry")pass++;}
 for(const [t,e] of [[0,"wet"],[719.999,"wet"],[720,"dry"],[1439.999,"dry"],[1440,"wet"]])add("season boundary "+t,seasonFor("florida",t)===e);
 add("boost values",stormBoost("wet")===.25&&stormBoost("dry")===-.2);
 const a={x:0,z:10,id:"front"},b={x:0,z:5,id:"near"},c={x:0,z:-2,id:"behind"};
 add("nearest in cone",photoTarget([a,c,b],0,0,0)===b);
 add("behind not selected",photoTarget([c],0,0,0)===null);
 add("max distance boundary",photoTarget([{x:0,z:32}],0,0,0)!==null);
 add("outside range",photoTarget([{x:0,z:32.01}],0,0,0)===null);
 add("too close",photoTarget([{x:0,z:.49}],0,0,0)===null);
 const state=()=>({mapId:"moontrail",weather:"clear",timeOfDay:.5,season:"dry",rainbowT:0});
 const rng=()=>({n:0,next(){this.n++;return .8;}});
 let x=state(),r=rng(),t=weatherStep(x,0,45,r);
 add("strict weather boundary",x.weather==="clear"&&t===45&&r.n===0);
 t=weatherStep(x,t,1,r);add("weather changes after boundary",x.weather==="rain"&&t===0&&r.n===1);
 let y=state(),r2=rng();let t2=0;for(let i=0;i<92;i++)t2=weatherStep(y,t2,1,r2);
 let z=state(),r3=rng();let t3=weatherStep(z,0,92,r3);
 add("large dt partition changes number of weather transitions",y.weather==="clear"&&z.weather==="rain"&&r2.n===1&&r3.n===1&&t2===0&&t3===0,true);
 add("economic vs visual day distinct",Math.abs(1/.0035-DAY_SEC)>100,true);
 add("nonfinite season input not validated",seasonFor("florida",NaN)==="dry",true);
 return {cases,periodSamples:total,periodPassed:pass,seasonSeconds:DAY_SEC*SEASON_DAYS,visualDaySeconds:1/.0035};
}
const result=run();console.log(JSON.stringify(result,null,2));if(result.cases.some(x=>!x.pass)||result.periodSamples!==result.periodPassed)process.exitCode=1;

// HIST-IMMERSIVE-WORLD: source 5957fea2f3abced38f1e2c89c3da9cfe4044ddf2, review only. Active seconds, not historical chronology.
const pins={
  "shared/world-climate.ts": "48023e35b1c6051c90b5d970533f1754ee3b9ced",
  "shared/world/village-day.ts": "4977bb029b04d18dc140b83cd88668ce20debe56",
  "shared/create-game.ts": "9effcf407e10c38614e8799fbc83a49b6905ae78",
  "shared/save.ts": "b9cf11e80c6045b27a4669d0592633932f463505"
};
const DAYLIGHT_SECONDS=10800,NIGHT_SECONDS=3600;
const SLEEP_FROM=.86,SLEEP_TO=.17,DUSK_FROM=.78,DAWN_TO=.27,NOON_FROM=.44,NOON_TO=.56,MEAL_LEN=.07;
function advanceSkyClock(phase,dt,settings) {
  const day=settings?.daylightSeconds??DAYLIGHT_SECONDS,night=settings?.nightSeconds??NIGHT_SECONDS,cycle=day+night;
  const p = ((phase % 1) + 1) % 1;
  const fromDawn = ((p - .25) % 1 + 1) % 1;
  const elapsed = fromDawn < .5
    ? fromDawn * 2 * day
    : day + (fromDawn - .5) * 2 * night;
  const next = ((elapsed + Math.max(0, dt)) % cycle);
  const nextPhase = next < day
    ? .25 + next / (2 * day)
    : .75 + (next - day) / (2 * night);
  return nextPhase % 1;
}


function dayPhase(tod) {
  const t = ((tod % 1) + 1) % 1;
  if (t >= SLEEP_FROM || t < SLEEP_TO) return 'night';
  if (t >= DUSK_FROM) return 'dusk';
  if (t < DAWN_TO) return 'dawn';
  if (t >= NOON_FROM && t < NOON_TO + MEAL_LEN) return 'noon';
  return 'day';
}


const circ=(a,b)=>Math.abs(((a-b+1.5)%1)-.5);
let checks=0,fail=0;
const phases={};for(let i=0;i<14400;i++){const p=advanceSkyClock(.25,i);const kind=dayPhase(p);phases[kind]=(phases[kind]??0)+1;checks++;if(!Number.isFinite(p)||p<0||p>=1)fail++;}
for(let i=0;i<720;i++)for(const dt of [0,1,60,600,3600,10800,14400]){const p=i/720,a=advanceSkyClock(p,dt),b=advanceSkyClock(advanceSkyClock(p,dt*.37),dt*.63);checks++;if(circ(a,b)>1e-10)fail++;}
let cases=0,phaseLoss=0,weatherLoss=0,candidateMismatch=0;
for(let i=0;i<720;i++)for(const weather of ['clear','rain','storm','fog']){const state={timeOfDay:i/720,weather};const fresh={timeOfDay:.38,weather:'clear'};const candidate={...fresh,...JSON.parse(JSON.stringify(state))};cases++;if(circ(state.timeOfDay,fresh.timeOfDay)>1e-10)phaseLoss++;if(state.weather!==fresh.weather)weatherLoss++;if(candidate.weather!==state.weather||circ(candidate.timeOfDay,state.timeOfDay)>1e-10){candidateMismatch++;fail++;}}
console.log(JSON.stringify({pins,checks,phases,cases,phaseLoss,weatherLoss,candidateMismatch,fail},null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;

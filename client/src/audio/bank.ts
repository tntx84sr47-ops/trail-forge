import {animalSound,instrumentSound} from './instruments';
import {materialSound,finish} from './material';
import {dryFoley} from './bank/foley';
import {ferryBell} from './bank/bell';
/** Original, deterministic PCM synthesis (CC0); no third-party samples. */
export type Recipe = readonly [seconds: number, frequency: number, endFrequency: number, noise: number, notes?: readonly number[]];
export const SOUNDS = {
  'hit-wood':[.22,160,65,.65], 'hit-stone':[.15,710,460,.55], 'hit-metal':[.26,1250,870,.25], 'hit-grass':[.24,1700,550,.9], 'hit-water':[.36,520,140,.88],
  'tree-fall':[1.5,120,42,.85], 'craft-workbench':[.16,430,180,.42], 'craft-furnace':[.32,180,90,.85], 'craft-campfire':[.36,850,320,.95],
  'craft':[.48,440,440,.02,[0,4,7,12]], 'queue-full':[.27,330,220,.03], 'queue-cancel':[.22,480,220,.08],
  'build':[.24,180,75,.45], 'build-complete':[.55,392,392,.08,[0,4,7]], 'demolish':[.46,170,50,.78],
  'door-open':[.38,260,480,.38], 'door-close':[.22,200,70,.55], 'door-lock':[.14,890,440,.35], 'chest':[.35,320,140,.40],
  'animal-deer':[.35,160,120,.65], 'animal-bird':[.32,2300,2900,.03,[0,4,2]], 'animal-ibis':[.35,420,220,.18],
  'animal-heron':[.30,510,290,.42], 'animal-pelican':[.26,210,110,.45], 'animal-flamingo':[.45,330,230,.30],
  'animal-peacock':[.40,650,470,.14], 'animal-spoonbill':[.24,430,210,.40], 'animal-crane':[.55,620,850,.10],
  'animal-osprey':[.35,1700,1100,.10], 'animal-frog':[.36,110,150,.28,[0,2,0]], 'animal-cricket':[.14,3800,3200,.08,[0,0]], 'animal-owl':[.55,420,280,.35], 'animal-crocodile':[.5,350,140,.94],
  'animal-lizard':[.24,1500,700,.95], 'animal-manatee':[.42,300,100,.9], 'animal-wolf':[1.3,230,320,.03],
  'animal-small':[.22,420,280,.65], 'animal-fear':[.27,600,330,.18], 'capture':[.72,523,523,.02,[0,4,7,12]],
  'dart':[.19,1600,350,.6], 'net':[.33,800,150,.78], 'lasso':[.40,1000,230,.62],
  'jump':[.16,160,320,.25], 'land-soft':[.18,150,70,.55], 'land-hard':[.32,110,48,.70],
  'splash':[.50,610,160,.92], 'water-exit':[.35,180,590,.85], 'swim':[.34,280,120,.82],
  'eat':[.28,220,90,.73], 'drink':[.40,430,190,.72], 'hurt':[.23,410,160,.05],
  'level-up':[.85,392,392,.02,[0,2,4,7,12]], 'skill-point':[.42,587,587,.02,[0,4,7]], 'goal':[.60,440,440,.04,[0,7,12]],
  'hoof-grass':[.20,140,70,.52], 'hoof-sand':[.21,120,60,.75], 'hoof-stone':[.15,520,180,.32],
  'hoof-wood':[.18,270,100,.25], 'hoof-water':[.28,340,100,.9], 'hoof-mud':[.24,110,50,.82],
  'horse-mount':[.28,270,100,.65], 'horse-snort':[.48,170,95,.83],
  'horse-dash':[.55,90,420,.88],
  // G201: living-mount feed / hurt stings (PCM; horse-* gains via soundGain)
  'horse-feed':[.34,200,95,.68],
  'horse-hurt':[.30,360,140,.2],
  'ui-click':[.085,520,760,.02], 'ui-open':[.15,330,550,.02], 'ui-close':[.15,550,330,.02],
  'ui-tab':[.095,660,780,.02], 'ui-error':[.23,330,240,.03], 'ui-toast':[.20,440,550,.03], 'pickup':[.16,660,990,.02],
  'queue-empty':[.18,260,360,.06], 'roof-rain':[.24,330,120,.92], 'thunder':[2.4,55,32,.96],
  'step-grass':[.16,140,75,.85], 'step-sand':[.19,120,65,.90], 'step-stone':[.12,400,170,.48],
  'step-wood':[.16,240,85,.40], 'step-water':[.25,350,120,.92], 'step-mud':[.22,100,55,.82],
  'travel':[.62,330,330,.1,[0,2,7]], 'music-pad-day':[5.5,261.63,261.63,0],
  'music-pad-night':[5.5,220,220,0], 'music-pad-rain':[5.5,196,196,0],
  'music-pad-warm':[5.5,261.63,261.63,0], 'music-pad-water':[5.5,293.66,293.66,0],
  'music-pad-focus':[5.5,220,220,0], 'music-pad-sunset':[5.5,233.08,233.08,0], 'music-pad-tension':[5.5,146.83,146.83,.03],
  'music-melody':[1.4,440,440,.01], 'music-percussion':[.24,135,65,.72],
  'bed-night':[.18,3100,2800,.05,[0,0]], 'bed-cicadas':[.4,4100,3950,.5],
  'low-hp-heartbeat':[.9,65,52,.2],
  // G164 diegetic spots (loop-ish one-shots, ambience bus)
  'spot-fire':[1.2,90,160,.92],
  'spot-village':[.55,280,220,.35,[0,2,0]],
  'spot-shore':[1.4,380,140,.88],
  // G173 telegraph language by shape (short SFX stings)
  'tele-circle':[.42,180,90,.55],
  'tele-cone':[.36,620,280,.28,[0,5]],
  'tele-strip':[.55,140,420,.62],
  // G202: seasonal liveops toast (soft chime, not generic ui-toast)
  'seasonal-chime':[.55,392,523,.04,[0,4,7]],
  // G205: trade-pack load / deliver (travel fantasy)
  'pack-load':[.38,220,120,.55],
  'pack-deliver':[.62,392,523,.05,[0,4,7,12]],
  // G207: soft villager hello when they wave (quiet foley)
  'npc-greet':[.28,380,260,.12,[0,3]],
  // G209: abandon haul (soft undo thud)
  'pack-cancel':[.32,180,90,.45],
  // G216: approach zone / deliver-ready travel fantasy
  'pack-near':[.36,300,180,.18,[0,5]],
  'pack-ready':[.48,392,523,.05,[0,4,7]],
  // WORLD W6: Lakeside ferry hand bell (modal bronze bell, 3 strokes; play positionally)
  'ferry-bell':[2.2,880,880,0],
} as const satisfies Record<string,Recipe>;
export type SoundName=keyof typeof SOUNDS;
export const SOUND_NAMES=Object.keys(SOUNDS) as SoundName[];
export const PEAK_LIMIT=10**(-12/20);
export function soundPriority(n:SoundName):number {
  if(n==='capture'||n==='level-up'||n==='hurt'||n==='craft'||n==='tree-fall')return 4;
  if(n==='low-hp-heartbeat'||n.startsWith('ui-')||n.startsWith('step-')||n.startsWith('hoof-')||n.startsWith('animal-')||n.startsWith('music-')||n.startsWith('bed-'))return 1;
  return 2;
}
export function soundGain(n:SoundName):number {
  // G160: pad/bed/hoof were whisper-quiet under the compressor; raise presence without changing PCM peaks
  // G345/G480/G522/G570/G600/G622/G642/G678/G708/G738/G768/G798/G828: low-HP heartbeat presence under compressor (still soft)
  if(n==='low-hp-heartbeat')return .64;
  // G342/G481/G521/G570/G600/G622/G642/G678/G708/G738/G768/G798/G828: thunder sting presence under compressor
  if(n==='thunder')return .72;
  // G479/G561: horse dash whoosh presence
  if(n==='horse-dash')return .94;
  // G299/G478/G520/G569/G632/G671: telegraph stings a notch louder for phone combat readability
  if(n==='tele-circle'||n==='tele-cone'||n==='tele-strip')return .94;
  // G220/G500/G558: haul approach stings a notch above default SFX so near/ready reads on phone
  if(n==='pack-near'||n==='pack-ready')return .96;
  // G235/G489/G561: villager wave hello a bit louder under the compressor (WORLD N3)
  if(n==='npc-greet')return .94;
  // G236/G488/G559: seasonal liveops toast chime presence on phone
  if(n==='seasonal-chime')return .96;
  // G238/G502/G560: pack load/deliver travel fantasy presence
  if(n==='pack-load'||n==='pack-deliver')return .96;
  // G239/G508/G580/G783: abandon haul undo thud presence (match craft/eat)
  if(n==='pack-cancel')return .98;
  // G241/G242/G501/G561: living-mount feed/hurt above generic horse-*
  if(n==='horse-feed'||n==='horse-hurt')return .94;
  // G244/G561: mount/dismiss thud presence (edge mount + toast.horse_dismiss)
  if(n==='horse-mount')return .94;
  // G245/G561: summon / living-warn snort presence (toast.horse_summon + warn edge)
  if(n==='horse-snort')return .94;
  // G273/G578/G732/G762: quest goal / skill ding presence on phone (match capture)
  if(n==='goal'||n==='skill-point')return .98;
  // G275/G578/G732/G762: net/lasso capture sting presence (above throw tools)
  if(n==='capture')return .98;
  // G276/G582/G783: level-up fanfare presence on phone (above goal/capture tier)
  if(n==='level-up')return 1;
  // G277/G278/G511/G599/G732/G762: net / lasso / dart throw presence (pairs with capture)
  if(n==='net'||n==='lasso'||n==='dart')return .96;
  // G280/G579/G783: craft complete presence (pairs with craft haptic; match capture)
  if(n==='craft')return .98;
  // G281/G579/G783: tree-fall thud presence (pairs with tree haptic; match craft)
  if(n==='tree-fall')return .98;
  // G283/G512/G529/G582/G783: build-complete chime presence (above place thud + craft tier)
  if(n==='build-complete')return 1;
  // G284/G529/G598/G742/G772: world pickup ping presence
  if(n==='pickup')return .96;
  // G287/G579/G783: player hurt sting presence (match craft)
  if(n==='hurt')return .98;
  // G288/G509/G580/G783: eat / drink toast presence (match craft)
  if(n==='eat'||n==='drink')return .98;
  // G289/G579/G783: demolish crash presence (match craft)
  if(n==='demolish')return .98;
  // G290/G512/G529/G592/G742/G772: place-build thud presence (above pickup)
  if(n==='build')return .98;
  // G292/G581/G783: travel sting presence (region arrive; match goal)
  if(n==='travel')return .98;
  // G293/G510/G580/G783: door / chest furniture presence (match craft)
  if(n==='door-open'||n==='door-close'||n==='door-lock'||n==='chest')return .98;
  // G294/G490/G588/G822: water splash / exit presence
  if(n==='splash'||n==='water-exit')return .96;
  // G295/G491/G589/G822: jump / hard land presence
  if(n==='jump'||n==='land-hard')return .96;
  // G297/G492/G590/G822: craft queue full / cancel presence (match jump tier)
  if(n==='queue-full'||n==='queue-cancel'||n==='queue-empty')return .96;
  // G298/G471/G589/G822: soft land / swim stroke presence (match hard-land tier)
  if(n==='land-soft'||n==='swim')return .96;
  // G300/G581/G783: ui-error denial presence (locked/need/bag-full; match goal)
  if(n==='ui-error')return .98;
  // G305/G519/G591/G832: gather hit wood/stone/metal presence (pairs with hit haptic)
  if(n==='hit-wood'||n==='hit-stone'||n==='hit-metal')return .94;
  // G306/G461/G462/G519/G591/G832: soft-surface / water hit presence (above hard materials)
  if(n==='hit-grass'||n==='hit-water')return .96;
  // G307/G472/G579/G783: station craft cues presence (pairs with craft haptic; match craft)
  if(n==='craft-workbench'||n==='craft-furnace'||n==='craft-campfire')return .98;
  // G314/G497/G581/G783: UI chrome click/open/close/tab presence (match ui-error/goal)
  if(n==='ui-click'||n==='ui-open'||n==='ui-close'||n==='ui-tab')return .98;
  // G315/G498/G531/G608/G638/G668/G698/G728/G758/G789/G818: roof rain ambience presence under compressor
  if(n==='roof-rain')return .92;
  // G351/G531/G608/G638/G668/G698/G728/G758/G789/G818: village spot a notch above other diegetic spots
  if(n==='spot-village')return .92;
  // G394/G538/G609/G639/G669/G699/G729/G759/G790/G819: shore spot a notch above generic diegetic spots
  if(n==='spot-shore')return .9;
  // G404/G538/G609/G639/G669/G699/G729/G759/G790/G819: campfire spot a notch above generic diegetic spots
  if(n==='spot-fire')return .9;
  // G318/G550/G628/G661/G700/G730/G760/G791/G820: diegetic spot ambience presence under compressor
  if(n.startsWith('spot-'))return .84;
  // G460/G539/G551/G618/G640/G680/G710/G748/G778/G808: bed cicadas a notch above bed-night floor
  if(n==='bed-cicadas')return .92;
  // G319/G551/G618/G640/G680/G710/G748/G778/G808: night bed cicada/chirp presence under compressor
  if(n.startsWith('bed-'))return .88;
  // G352/G541/G601/G651/G688/G718/G740/G770/G800/G830: tension pad above day/night pads for combat readability
  if(n==='music-pad-tension')return .8;
  // G359/G548/G602/G652/G689/G719/G741/G771/G801/G831: warm/sunset pads a notch above day floor
  if(n==='music-pad-warm'||n==='music-pad-sunset')return .76;
  // G372/G548/G602/G652/G689/G719/G741/G771/G801/G831: focus/water/rain pads a notch above day floor
  if(n==='music-pad-focus'||n==='music-pad-water'||n==='music-pad-rain')return .76;
  // G403/G548/G602/G652/G689/G719/G741/G771/G801/G831: night pad a notch above day floor (campfire travel)
  if(n==='music-pad-night')return .76;
  // G453/G549/G602/G652/G689/G719/G741/G771/G801/G831: day pad a hair above generic pad floor (travel readability)
  if(n==='music-pad-day')return .74;
  // G320/G482/G530/G568/G621/G641/G679/G709/G739/G769/G799/G829: music melody / percussion above pad floor
  if(n==='music-melody'||n==='music-percussion')return .86;
  // G353/G542/G610/G650/G681/G711/G749/G779/G809: fear call above fauna floor
  if(n==='animal-fear')return .94;
  // G380/G542/G610/G650/G681/G711/G749/G779/G809: wolf howl above fauna floor (night travel fantasy)
  if(n==='animal-wolf')return .94;
  // G393/G542/G610/G650/G681/G711/G749/G779/G809: crocodile growl above fauna floor
  if(n==='animal-crocodile')return .94;
  // G413/G540b/G610/G650/G681/G711/G749/G779/G809: frog croak a notch above forest fauna (shore night)
  if(n==='animal-frog')return .92;
  // G414/G540b/G610/G650/G681/G711/G749/G779/G809: manatee call a notch above forest fauna (calm water)
  if(n==='animal-manatee')return .92;
  // G424/G540b/G610/G650/G681/G711/G749/G779/G809: osprey cry a notch above forest fauna (coast travel)
  if(n==='animal-osprey')return .92;
  // G432/G540b/G610/G650/G681/G711/G749/G779/G809: crane call a notch above forest fauna (wetland)
  if(n==='animal-crane')return .92;
  // G433/G540b/G610/G650/G681/G711/G749/G779/G809: heron call a notch above forest fauna (shore)
  if(n==='animal-heron')return .92;
  // G434/G540b/G610/G650/G681/G711/G749/G779/G809: peacock call a notch above forest fauna (village)
  if(n==='animal-peacock')return .92;
  // G442/G540b/G610/G650/G681/G711/G749/G779/G809: flamingo call a notch above forest fauna (wetland)
  if(n==='animal-flamingo')return .92;
  // G443/G540b/G610/G650/G681/G711/G749/G779/G809: pelican call a notch above forest fauna (shore)
  if(n==='animal-pelican')return .92;
  // G444/G540b/G610/G650/G681/G711/G749/G779/G809: ibis call a notch above forest fauna (marsh)
  if(n==='animal-ibis')return .92;
  // G448/G540b/G610/G650/G681/G711/G749/G779/G809: spoonbill call a notch above forest fauna (marsh)
  if(n==='animal-spoonbill')return .92;
  // G449/G540/G619/G648/G681/G711/G749/G779/G809: lizard rustle a notch above fauna floor
  if(n==='animal-lizard')return .9;
  // G450/G540/G619/G648/G681/G711/G749/G779/G809: bird chirp a notch above fauna floor
  if(n==='animal-bird')return .9;
  // G454/G540/G619/G648/G681/G711/G749/G779/G809: deer call a notch above fauna floor (forest travel)
  if(n==='animal-deer')return .9;
  // G499/G552/G620/G649/G682/G712/G750/G780/G810: animal-small a notch above fauna floor
  if(n==='animal-small')return .88;
  // G323/G562/G630/G670: fauna call presence under compressor
  if(n.startsWith('animal-'))return .76;
  // G324/G518/G611/G658/G690/G720/G751/G781/G811: footstep presence above hoof floor (mounted stays quieter)
  if(n.startsWith('step-'))return .88;
  // G337/G571/G629/G662/G701/G731/G761/G792/G821: music pads a notch louder under the compressor (leads stay above)
  if(n.startsWith('music-pad-'))return .7;
  // G338/G528/G611/G659/G691/G721/G752/G782/G812: hoof presence under compressor (still below step + living-mount specials)
  if(n.startsWith('hoof-'))return .86;
  // G341/G532/G612/G660/G692/G722/G752/G782/G812: generic horse-* floor above hoof (specials stay louder via early returns)
  if(n.startsWith('horse-'))return .88;
  // G193/G572: presence pass 2 — pads/spots/beds a notch louder under the compressor
  if(n.startsWith('music-'))return .5;
  // G631/G672/G702/G802: default toast / untagged SFX floor under compressor
  return .9;
}
export function synthesize(name:SoundName,variant:number,rate=24000):Float32Array {
  const [seconds,frequency,endFrequency,noise,notes]=SOUNDS[name] as Recipe;
  if(name==='ferry-bell')return ferryBell(seconds,frequency,variant,rate);
  const foley=dryFoley(name,seconds,variant,rate);if(foley)return foley;
  const material=materialSound(name,seconds,variant,rate);if(material)return material;
  const animal=animalSound(name,seconds,variant,rate);if(animal)return animal;
  const instrument=instrumentSound(name,seconds,frequency,variant,rate,notes);if(instrument)return instrument;
  const out=new Float32Array(Math.ceil(seconds*rate));
  let seed=(variant+1)*76543;
  for(let i=0;i<name.length;i++)seed=Math.imul(seed^name.charCodeAt(i),16777619);
  let phase=0,low=0;
  const slow=name.startsWith('music-pad-')||name==='animal-wolf'||name==='thunder';
  const count=notes?.length??1;
  for(let i=0;i<out.length;i++){
    const t=i/rate,p=i/(out.length-1);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const white=seed/2147483648-1;
    low+=(white-low)*Math.min(.85,Math.max(.006,frequency/rate*4));
    const step=Math.min(count-1,Math.floor(p*count)),q=p*count-step;
    const f=frequency*Math.pow(endFrequency/frequency,p)*Math.pow(2,(notes?.[step]??0)/12)*(1+(variant-1)*.024);
    phase+=2*Math.PI*f/rate;
    const attack=Math.min(1,t/(slow?.6:.018)),release=Math.min(1,(seconds-t)/(slow?1.5:.045));
    const env=attack*release*(slow?1:Math.exp(-2.8*p))*(count>1?Math.min(1,q*18,(1-q)*7):1);
    const tone=Math.sin(phase)+.17*Math.sin(2*phase)+.06*Math.sin(3*phase);
    let texture=low*.8+(white-low)*.12;
    if(name==='tree-fall')texture*=.35+.65*Math.exp(-Math.pow((p-.68)*8,2));
    if(name==='eat'||name==='drink'||name==='animal-frog')texture*=.45+.55*Math.abs(Math.sin(t*36));
    const v=env*((1-noise)*tone+noise*texture*3);
    out[i]=v;
  }
  return finish(out,rate,.035);
}

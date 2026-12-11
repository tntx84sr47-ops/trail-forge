// Optional offline localized speech rhythm. Existing actor sample and morph geometry are unchanged.
export function buildLocalizedTracks(scenes,asset,actorSample,buildTracks,lang){
 if(!["ru","en"].includes(lang))throw Error("unsupported locale");
 const base=buildTracks(scenes,asset,actorSample);
 const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 // Orthographic vowel-group proxy, not a pronunciation dictionary or audio alignment.
 const vowel=lang==="ru"?/[аеёиоуыэюя]/giu:/[aeiouy]+/gi;
 const punctuation=/([,.!?…;:—–]+)/gu;
 function plan(line){
  if(typeof line[lang]!=="string"||!line[lang].trim())throw Error("missing canonical text");
  const pieces=line[lang].split(punctuation);const phrases=[];
  for(let i=0;i<pieces.length;i+=2){const text=pieces[i].trim();if(!text)continue;const mark=pieces[i+1]||"";const syllables=Math.max(1,(text.match(vowel)||[]).length);
   const pause=/[!?…]/u.test(mark)?.30:/[.]/u.test(mark)?.24:/[—–;:]/u.test(mark)?.22:mark?.14:0;
   phrases.push({text,mark,syllables,pause});}
  if(!phrases.length)throw Error("empty plan");
  const start=line.at+.10,end=line.end-.10,total=end-start;
  if(total<=.2)throw Error("line too short");
  const pauseSum=phrases.slice(0,-1).reduce((n,p)=>n+p.pause,0);
  const pauseScale=pauseSum?Math.min(1,total*.24/pauseSum):1;
  const voiced=total-pauseSum*pauseScale;const units=phrases.reduce((n,p)=>n+p.syllables,0);
  let now=start;return phrases.map((p,i)=>{const a=now,b=i===phrases.length-1?end:a+voiced*p.syllables/units;now=b+p.pause*pauseScale;return {...p,start:a,end:b};});
 }
 for(let j=0;j<base.tracks.length;j++){
  const tr=base.tracks[j],s=scenes[j];
  const lines=s.lines.filter(l=>l.speaker==="Папа").map(l=>({at:l.at,end:l.end,phrases:plan(l)}));
  const keys=new Set(tr.times);
  for(const l of lines)for(const p of l.phrases){keys.add(Math.fround(p.start));keys.add(Math.fround(p.end));}
  const times=[...keys].sort((a,b)=>a-b),weights=[];
  for(const t of times){
   const blink=Math.fround(Math.min(1,Math.max(0,actorSample("hero-cinematic","resident",t,"listen","neutral",0,0).blink*smooth(t/.4)*smooth((s.duration-t)/.4))));
   let mouth=0;
   const p=lines.flatMap(l=>l.phrases).find(p=>t>Math.fround(p.start)&&t<Math.fround(p.end));
   if(p){
    const elapsed=t-p.start,dur=p.end-p.start;
    const edge=Math.min(.11,dur*.22);
    const phase=Math.min(1,Math.max(0,elapsed/dur));
    // Pulse per approximate vowel group, with a soft speech floor and phrase fades.
    const cycle=phase*p.syllables, pulse=Math.sin(Math.PI*(cycle-Math.floor(cycle)))**2;
    mouth=(.065+.445*pulse)*smooth(elapsed/edge)*smooth((dur-elapsed)/edge);
   }
   weights.push(blink,blink,Math.fround(mouth));
  }
  Object.assign(tr,{times,weights,reducedWeights:Array(weights.length).fill(0),phrases:lines});
 }
 return {...base,locale:lang,method:"orthographic phrase and vowel-group rhythm; no audio alignment"};
}

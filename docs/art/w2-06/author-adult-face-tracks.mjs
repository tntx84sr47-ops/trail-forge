// Offline adult face animation authoring only; no runtime hook, no child assets.
export function buildTracks(scenes,asset,actorSample){
 const names=["eye-left-closure","eye-right-closure","mouth-open"];
 const m=asset.meshes.findIndex(m=>JSON.stringify(m.extras?.targetNames)===JSON.stringify(names));
 if(m<0||asset.meshes[m].primitives.length!==1||asset.meshes[m].primitives[0].targets.length!==3)throw Error("exact facial morph contract required");
 const nodes=asset.nodes.map((n,i)=>n.mesh===m?i:-1).filter(i=>i>=0);
 if(nodes.length!==1)throw Error("ambiguous head");
 const out=[];
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 for(const s of scenes){
  const times=[],weights=[],reducedWeights=[];
  const father=s.lines.filter(l=>l.speaker==="Папа");
  // Include all exact line boundaries plus a 60 Hz sample grid.
  const ts=new Set([0,s.duration]);for(let i=0;i<=Math.floor(s.duration*60);i++)ts.add(i/60);
  for(const l of father){ts.add(l.at);ts.add(l.end);}
  for(const t of [...ts].sort((a,b)=>a-b)){
   if(times.length&&Math.fround(t)<=times.at(-1))continue;
   times.push(Math.fround(t));
   const edge=smooth(t/.4)*smooth((s.duration-t)/.4);
   const line=father.find(l=>t>=l.at&&t<l.end);
   const p=actorSample("hero-cinematic","resident",t,line?"talk":"listen","neutral",0,0);
   const blink=Math.max(0,Math.min(1,p.blink*edge));
   const mouth=line?Math.max(0,Math.min(.55,p.mouth*2.3*smooth((t-line.at)/.18)*smooth((line.end-t)/.18))):0;
   weights.push(Math.fround(blink),Math.fround(blink),Math.fround(mouth));
   reducedWeights.push(0,0,0);
  }
  out.push({id:s.id,node:nodes[0],duration:s.duration,lines:father.map(l=>({at:l.at,end:l.end})),times,weights,reducedWeights});
 }
 return {names,tracks:out};
}

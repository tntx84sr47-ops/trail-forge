/** Deterministic branched tree geometry recipes, metres; no runtime RNG or terrain mutation. */
export const SPEC={
  "oak": {
    "height": 7.8,
    "radius": 0.43,
    "spread": 3.6,
    "branches": 8,
    "root": 1.65,
    "bark": 7823435,
    "leaf": [
      3956791,
      5667143,
      7902291
    ],
    "kind": "broad"
  },
  "pine": {
    "height": 10.5,
    "radius": 0.32,
    "spread": 2.2,
    "branches": 10,
    "root": 1.1,
    "bark": 7951420,
    "leaf": [
      3296828,
      4613705,
      6651994
    ],
    "kind": "conifer"
  },
  "birch": {
    "height": 8.4,
    "radius": 0.21,
    "spread": 2.1,
    "branches": 7,
    "root": 0.77,
    "bark": 12367265,
    "leaf": [
      5863488,
      7903821,
      10201952
    ],
    "kind": "broad"
  },
  "cypress": {
    "height": 9.3,
    "radius": 0.4,
    "spread": 2.4,
    "branches": 8,
    "root": 1.7,
    "bark": 7626836,
    "leaf": [
      4548423,
      6325076,
      9280350
    ],
    "kind": "wet"
  },
  "palm": {
    "height": 8.7,
    "radius": 0.24,
    "spread": 2.5,
    "branches": 10,
    "root": 0.6,
    "bark": 10127727,
    "leaf": [
      4944449,
      7509831,
      10333790
    ],
    "kind": "palm"
  }
};
function rng(seed){let x=(seed|0)||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
function coneTop(k){return k==='conifer'?.96:.83;}
export function treeBlueprint(species,age='mature',seed=42,detail='near'){
 const s=SPEC[species];if(!s)throw Error('species');
 const a=age==='young'?.58:age==='ancient'?1.26:1,old=age==='ancient',r=rng(seed),h=s.height*a,rad=s.radius*a*(old?1.25:1),spread=s.spread*a;
 const near=detail==='near',bark=[],crowns=[],leaves=[];
 const v=(x,y,z)=>[x,y,z],taper=(p,q,r0,r1)=>bark.push({a:p,b:q,r0,r1});
 const n=near?7:4,curve=(t)=>v(Math.sin(t*1.8)*rad*(s.kind==='palm'?2.1:.7),h*t,Math.sin(t*3)*rad*.5);
 const trunkTop=s.kind==='palm'?1:s.kind==='conifer'?.96:.82;
 for(let i=0;i<n;i++){const t=i/n*trunkTop,u=(i+1)/n*trunkTop;taper(curve(t),curve(u),rad*(1-t*.9),rad*(1-u*.9));}
 if(s.kind!=='palm')for(let i=0;i<(near?7:4);i++){
  const ang=i*2.399963+r()*.3,L=s.root*a*(.65+r()*.4);
  const p=v(Math.cos(ang)*rad*.58,rad*.9,Math.sin(ang)*rad*.58),m=v(Math.cos(ang)*L*.55,rad*.24,Math.sin(ang)*L*.55),q=v(Math.cos(ang)*L,.025,Math.sin(ang)*L);
  taper(p,m,rad*.52,rad*.20);if(near)taper(m,q,rad*.20,.018);
 }
 if(s.kind==='palm'){
  const p=curve(1);
  for(let i=0;i<(near?12:7);i++){const ang=i*2.399963+r()*.25,L=spread*(.76+r()*.22);leaves.push({a:p,b:v(p[0]+Math.cos(ang)*L*.5,p[1]+L*.24,p[2]+Math.sin(ang)*L*.5),c:v(p[0]+Math.cos(ang)*L,p[1]-L*.32,p[2]+Math.sin(ang)*L),width:L*.19,color:i%3});}
 }else{
  const count=near?s.branches:Math.ceil(s.branches*.6);
  for(let i=0;i<count;i++){
   const ang=i*2.399963+r()*.35,cone=s.kind==='conifer',t=cone?.29+.62*i/count:.46+.31*i/count,origin=curve(t);
   const L=spread*(cone?(1-t*.8):(.65+r()*.28)),y=origin[1]+h*(cone?.05:.13+r()*.07);
   const m=v(origin[0]+Math.cos(ang)*L*.48,origin[1]+(y-origin[1])*.5,origin[2]+Math.sin(ang)*L*.48),q=v(origin[0]+Math.cos(ang)*L,y,origin[2]+Math.sin(ang)*L);
   taper(origin,m,rad*(.32-t*.12),rad*.15);taper(m,q,rad*.15,.02);
   const size=spread*(cone?.38:.45)*(1-t*.22);
   crowns.push({at:q,size:[size*(1+r()*.25),size*(cone?.95:.72),size],color:i%3});
   if(near){const f=v(q[0]+Math.cos(ang+.95)*size*.60,q[1]+size*.48,q[2]+Math.sin(ang+.95)*size*.60);taper(m,f,rad*.09,.015);crowns.push({at:f,size:[size*.75,size*.60,size*.75],color:(i+1)%3});}
  }
  crowns.push({at:curve(coneTop(s.kind)),size:[spread*.48,spread*.44,spread*.48],color:2});
 }
 return {species,age,detail,height:h,bark,crowns,leaves,palette:{bark:s.bark,leaf:s.leaf}};
}

/** Encoded RGB tile means for review only, not perceptual colorimetry. */
export function frameTileRGB({width:w,height:h,channels:c,pixels:p}){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8||![3,4].includes(c)||!(p instanceof Uint8Array)||p.length!==w*h*c)throw Error('Invalid color frame');
 const sums=new Float64Array(192),counts=new Uint32Array(64);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*c,t=Math.floor(y*8/h)*8+Math.floor(x*8/w);
  if(c===4&&p[i+3]!==255)throw Error('Nonopaque color frame');
  for(let k=0;k<3;k++)sums[3*t+k]+=p[i+k];counts[t]++;
 }
 return Array.from(counts,(n,t)=>Array.from({length:3},(_,k)=>sums[3*t+k]/n));
}
const round=x=>Math.round(x*1e6)/1e6;
export function compareTileChroma(a,b){
 if(![a,b].every(x=>Array.isArray(x)&&x.length===64&&x.every(t=>Array.isArray(t)&&t.length===3&&t.every(v=>Number.isFinite(v)&&v>=0&&v<=255))))throw Error('Invalid RGB tiles');
 const rgb=[0,0,0],opponent=[0,0];let total=0,peak=0,peakTile=0;
 for(let i=0;i<64;i++){
  const [r,g,bl]=b[i].map((v,k)=>v-a[i][k]);
  rgb[0]+=r;rgb[1]+=g;rgb[2]+=bl;
  const rg=r-g,bg=bl-g,m=Math.max(Math.abs(rg),Math.abs(bg));
  opponent[0]+=rg;opponent[1]+=bg;total+=m;
  if(m>peak){peak=m;peakTile=i;}
 }
 return {meanSignedRGB:rgb.map(v=>round(v/64)),meanSignedOpponent:opponent.map(v=>round(v/64)),meanOpponentMaxDelta:round(total/64),maxOpponentDelta:round(peak),maxOpponentTile:peak===0?null:peakTile};
}

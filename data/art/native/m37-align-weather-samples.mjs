/** Monotone one-to-one alignment: maximize pairs, then minimize total time offset.
 * Input is the already validated manual sequence frame metadata. */
const phase=x=>x===0?0:x===1?2:1;
export function alignWeatherSamples(a,b,{timeTolerance=.075,phaseTolerance=.025}={}){
 if(![a,b].every(x=>Array.isArray(x)&&x.length<=120)||![timeTolerance,phaseTolerance].every(x=>Number.isFinite(x)&&x>=0))throw Error('Invalid alignment bounds');
 for(const frames of [a,b])for(let i=0;i<frames.length;i++){
  const f=frames[i];if(!Number.isFinite(f?.sim_seconds)||f.sim_seconds<0||!Number.isFinite(f.weather_mix)||f.weather_mix<0||f.weather_mix>1||(i>0&&(f.sim_seconds<frames[i-1].sim_seconds||f.weather_mix<frames[i-1].weather_mix)))throw Error('Invalid alignment frame order');
 }
 const n=a.length,m=b.length,cols=m+1,len=(n+1)*cols;
 const count=new Uint16Array(len),cost=new Float64Array(len),choice=new Uint8Array(len);
 const at=(i,j)=>i*cols+j;
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){
  const p=at(i,j),skipA=at(i+1,j),skipB=at(i,j+1),next=at(i+1,j+1);
  let c=count[skipA],v=cost[skipA],op=1;
  const better=(nc,nv)=>nc>c||(nc===c&&nv<v-1e-12);
  if(better(count[skipB],cost[skipB])){c=count[skipB];v=cost[skipB];op=2;}
  const d=Math.abs(a[i].sim_seconds-b[j].sim_seconds);
  if(phase(a[i].weather_mix)===phase(b[j].weather_mix)&&d<=timeTolerance+1e-12&&Math.abs(a[i].weather_mix-b[j].weather_mix)<=phaseTolerance+1e-12){
   const nc=count[next]+1,nv=cost[next]+d;
   if(better(nc,nv)||(nc===c&&Math.abs(nv-v)<=1e-12)){c=nc;v=nv;op=3;}
  }
  count[p]=c;cost[p]=v;choice[p]=op;
 }
 const pairs=[];let i=0,j=0;
 while(i<n&&j<m){const op=choice[at(i,j)];if(op===3){pairs.push([i,j]);i++;j++;}else if(op===1)i++;else j++;}
 const used=new Set(pairs.map(p=>p[0]));
 return {pairs,unmatched:a.flatMap((_,k)=>used.has(k)?[]:[k]),totalOffsetSeconds:cost[0]};
}

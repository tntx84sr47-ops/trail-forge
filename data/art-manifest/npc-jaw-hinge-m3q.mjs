// M3q: fit a sagittal rigid jaw pivot to the existing mouth morph.
// The selected anchors are procedural lower-face landmarks, not anatomical proof.
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function jawTopology(h){
 const map=new Map(),p=[],groups=[],ids=[],adj=[];
 for(let i=0;i<h.p.length;i+=3){const q=h.p.slice(i,i+3),key=q.join(',');if(!map.has(key)){map.set(key,p.length);p.push(q);groups.push([]);adj.push(new Set());}const k=map.get(key);groups[k].push(i/3);ids.push(k);}
 const edges=new Map();for(let i=0;i<h.ix.length;i+=3){const q=h.ix.slice(i,i+3).map(j=>ids[j]);for(let j=0;j<3;j++){const a=q[j],b=q[(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(',');edges.set(key,(edges.get(key)||0)+1);adj[a].add(b);adj[b].add(a);}}
 const boundary=new Set([...edges].filter(([_,n])=>n===1).flatMap(([k])=>k.split(',').map(Number)));
 const anchors=p.map((q,i)=>({p:q,d:h.d[2].slice(groups[i][0]*3,groups[i][0]*3+3),i})).filter(v=>v.p[1]<-.059&&v.p[1]>-.095&&v.p[2]>.15&&v.d[1]<-.025);
 if(anchors.length<30||!boundary.size)throw Error('unexpected jaw topology');return {p,groups,ids,adj,boundary,anchors};
}
export function fitJaw(top){
 const q=top.anchors,n=q.length,avg=f=>q.reduce((s,v)=>s+f(v),0)/n,c=[avg(v=>v.p[1]),avg(v=>v.p[2])],t=[avg(v=>v.p[1]+v.d[1]),avg(v=>v.p[2]+v.d[2])];let aa=0,bb=0;
 for(const {p,d} of q){const x=p[1]-c[0],y=p[2]-c[1],u=p[1]+d[1]-t[0],v=p[2]+d[2]-t[1];aa+=x*u+y*v;bb+=x*v-y*u;}
 const angle=Math.atan2(bb,aa),co=Math.cos(angle),si=Math.sin(angle),ty=t[0]-(co*c[0]-si*c[1]),tz=t[1]-(si*c[0]+co*c[1]),det=(1-co)**2+si**2;
 if(det<1e-8)throw Error('degenerate hinge');
 return {angle,hinge:[0,((1-co)*ty-si*tz)/det,(si*ty+(1-co)*tz)/det]};
}
export function rotateJaw(p,fit,w=1){if(!Number.isFinite(w)||w<0||w>1)throw Error('invalid weight');const y=p[1]-fit.hinge[1],z=p[2]-fit.hinge[2],a=fit.angle*w,c=Math.cos(a),s=Math.sin(a);return [p[0],fit.hinge[1]+c*y-s*z,fit.hinge[2]+s*y+c*z];}
export function jawError(head,top,fit){let sum=0,max=0;for(const {p,i} of top.anchors){const d=head.d[2].slice(top.groups[i][0]*3,top.groups[i][0]*3+3),q=rotateJaw(p,fit),e=Math.hypot(...q.map((x,j)=>x-p[j]-d[j]));sum+=e*e;max=Math.max(max,e);}return {rmse:Math.sqrt(sum/top.anchors.length),max};}
export function jawCandidate(base,top,fit,{strength=.65,rings=5,neckRings=4}={}){
 if(!Number.isFinite(strength)||strength<0||strength>1||!Number.isInteger(rings)||rings<1||rings>10||!Number.isInteger(neckRings)||neckRings<1||neckRings>10)throw Error('invalid jaw options');
 function distance(seeds,limit){const d=new Map([...seeds].map(i=>[i,0])),q=[...d.keys()];for(let j=0;j<q.length;j++){const i=q[j],n=d.get(i);if(n>=limit)continue;for(const k of top.adj[i])if(!d.has(k)){d.set(k,n+1);q.push(k);}}return d;}
 const ad=distance(top.anchors.map(x=>x.i),rings),nd=distance(top.boundary,neckRings),d=base.d.map(v=>v.slice());
 for(let i=0;i<top.p.length;i++){const p=top.p[i],q=rotateJaw(p,fit),f=strength*smooth(1-(ad.get(i)??rings)/rings),neck=smooth((nd.get(i)??neckRings)/neckRings);for(const j of top.groups[i])for(let k=0;k<3;k++){const at=j*3+k,old=base.d[2][at];d[2][at]=Math.fround(neck*(old+(q[k]-p[k]-old)*f));}}
 return {...base,d};
}
export function boundaryError(h,top){return Math.max(...[...top.boundary].map(i=>Math.hypot(...h.d[2].slice(top.groups[i][0]*3,top.groups[i][0]*3+3))));}

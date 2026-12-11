import {buildOar} from './marine16-geometry.mjs';
import {marine25Bearing} from './marine25-bearing.mjs';
import {marine27Pose} from './marine27-pose.mjs';
// Rowboat-only shorter inboard loom. Preserve blade, shaft around the pivot and collar.
// Separate review geometry; NOT compatible with old grip IK without retargeting.
export function marine27ShortOar(kind){
 const m=buildOar('mid');if(kind==='ferry')return marine25Bearing(m);
 if(kind!=='rowboat')throw Error('kind');
 const scale=.70,P=m.positions.slice(),N=[];
 for(let i=1;i<P.length;i+=3)if(P[i]>0)P[i]*=scale;
 for(let i=0;i<P.length;i+=9){const a=P.slice(i,i+3),b=P.slice(i+3,i+6),c=P.slice(i+6,i+9),u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);for(let k=0;k<3;k++)N.push(...n.map(x=>x/l));}
 const U=[];for(let i=0;i<P.length;i+=3)U.push(P[i],P[i+1]);
 return marine25Bearing({...m,positions:P,normals:N,uv:U,sockets:{...m.sockets,grip:[0,.69*scale,0]}});
}
export function marine27ShortPose(args){
 const p=marine27Pose(args,1),length=args.kind==='rowboat'?.69*.70:.69;
 return {...p,grip:p.pivot.map((x,i)=>x-length*p.direction[i]),gripLength:length};
}

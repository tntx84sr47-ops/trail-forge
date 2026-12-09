import {axisTriangleDistance} from './marine24-sweep.mjs';
// Conservative circumscribed radial envelope of the existing oar, split by axial interval.
// Axial positive points toward blade. A rejection is a potential contact, not exact mesh collision.
export const marine25Zones=Object.freeze([[-.78,-.64,.036],[-.64,-.024,.029],[-.024,.024,.044],[.024,.65,.029],[.65,.78,.044],[.78,1.4,.115]]);
export function marine25Prepare(mesh){
 let start=0;const triangles=[];for(const [tag,count] of Object.entries(mesh.tags)){for(let i=start;i<start+count;i++){const p=[0,3,6].map(k=>mesh.positions.slice(i*9+k,i*9+k+3)),c=[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3),r=Math.max(...p.map(v=>Math.hypot(...v.map((x,k)=>x-c[k]))));triangles.push({tag,p,c,r});}start+=count;}return triangles;
}
export function marine25Envelope(triangles,pose,{bearing=true}={}){
 const p=pose.pivot,d=pose.direction,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((v,i)=>v-b[i]),ax=v=>dot(sub(v,p),d);
 function clip(poly,limit,sign){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(ax(a)-limit)*sign,db=(ax(b)-limit)*sign;if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}return out;}
 let min=.01;const tags=new Set();let intersections=0,examined=0;
 for(const t of triangles){const v=sub(t.c,p),a=dot(v,d),rad=Math.sqrt(Math.max(0,dot(v,v)-a*a));
  for(const [lo,hi,radius] of marine25Zones){const r=!bearing&&lo===-.024?.029:radius;if(a+t.r<lo||a-t.r>hi||rad-t.r>r+.01)continue;
   const poly=clip(clip(t.p,lo,1),hi,-1);if(poly.length<3)continue;examined++;
   let dist=Infinity;for(let j=1;j<poly.length-1;j++)dist=Math.min(dist,axisTriangleDistance(p,d,[poly[0],poly[j],poly[j+1]]));
   const clearance=dist-r;min=Math.min(min,clearance);if(clearance< -1e-8){tags.add(t.tag);intersections++;}
  }
 }
 return {ok:intersections===0,min,intersections,tags:[...tags].sort(),examined};
}

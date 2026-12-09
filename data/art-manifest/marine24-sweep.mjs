// Exact projected triangle distance to infinite shaft axis; offline socket-only check.
export function axisTriangleDistance(pivot,direction,tri){
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),proj=p=>{const a=sub(p,pivot),t=dot(a,direction);return a.map((x,i)=>x-t*direction[i]);},p=tri.map(proj),u=sub(p[1],p[0]),v=sub(p[2],p[0]),a=dot(u,u),b=dot(u,v),c=dot(v,v),d=-dot(p[0],u),e=-dot(p[0],v),det=a*c-b*b;
 if(det>1e-18){const s=(d*c-b*e)/det,t=(a*e-b*d)/det;if(s>=0&&t>=0&&s+t<=1)return 0;}
 let min=Infinity;for(let j=0;j<3;j++){const a=p[j],b=p[(j+1)%3],v=sub(b,a),d=dot(v,v),t=d>1e-18?Math.max(0,Math.min(1,-dot(a,v)/d)):0;min=Math.min(min,Math.hypot(...a.map((x,i)=>x+t*v[i])));}return min;
}
export function auditMarine24Sweep(mesh,pose){
 const p=pose.pivot,d=pose.direction,part=mesh.fittings.find(f=>f.kind==="socket"&&f.pivot.every((x,i)=>Math.abs(x-p[i])<1e-9));if(!part)throw Error("pivot mismatch");
 let min=Infinity,axial=0;for(let i=part.start;i<part.start+part.count;i++){const tri=[0,3,6].map(j=>mesh.positions.slice(i*9+j,i*9+j+3));for(const v of tri)axial=Math.max(axial,Math.abs(v.reduce((s,x,k)=>s+(x-p[k])*d[k],0)));min=Math.min(min,axisTriangleDistance(p,d,tri));}
 // Conservative infinite axis test, valid shaft radius because socket lies entirely in straight shaft interval.
 return {minAxis:min,clearance:min-.029,axial,ok:axial<=.64&&min>=.029};
}

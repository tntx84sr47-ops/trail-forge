// Exact tagged mesh probes. Offline review only.
export function auditDeck(m){
 let offset=0,groups={};for(const [tag,n] of Object.entries(m.tags)){groups[tag]=m.positions.slice(offset*9,(offset+n)*9);offset+=n;}
 const deck=groups.deck,rails=groups.rails;
 function height(P,x,z){let max=-Infinity;for(let i=0;i<P.length;i+=9){const a=P.slice(i,i+3),b=P.slice(i+3,i+6),c=P.slice(i+6,i+9),u=[b[0]-a[0],b[2]-a[2]],v=[c[0]-a[0],c[2]-a[2]],w=[x-a[0],z-a[2]],d=u[0]*v[1]-u[1]*v[0];if(Math.abs(d)<1e-10)continue;const s=(w[0]*v[1]-w[1]*v[0])/d,t=(u[0]*w[1]-u[1]*w[0])/d;if(s>=-1e-9&&t>=-1e-9&&s+t<=1+1e-9)max=Math.max(max,a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]));}return max;}
 const boxes=[];for(let i=0;i<rails.length;i+=108){const b=rails.slice(i,i+108),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let j=0;j<b.length;j++) {min[j%3]=Math.min(min[j%3],b[j]);max[j%3]=Math.max(max[j%3],b[j]);}boxes.push({p:b,min,max,x:(min[0]+max[0])/2,z:(min[2]+max[2])/2});}
 const posts=boxes.filter(b=>b.min[1]<.4),tops=boxes.filter(b=>b.min[1]>.6).flatMap(b=>b.p);
 const report=posts.map(b=>{let samples=0,supported=0;for(const dx of [-.03,-.015,0,.015,.03])for(const dz of [-.03,-.015,0,.015,.03]){samples++;if(Math.abs(height(deck,b.x+dx,b.z+dz)-.35)<1e-8)supported++;}return {x:b.x,z:b.z,supported,samples,embed:.35-b.min[1],rail:height(tops,b.x,b.z)>.73};});
 const slots=Object.entries(m.sockets).filter(([k])=>!k.startsWith("oar")).map(([id,[x,y,z]])=>({id,y,deck:height(deck,x,z)}));
 return {posts:report,slots,triangles:m.positions.length/9};
}

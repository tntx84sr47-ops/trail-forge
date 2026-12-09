// Software z-buffer visibility of actual body, globe and lid triangles in head-local review.
export function eyeVisibility(mesh,eye,{viewYaw=0,viewPitch=0,size=64}={}){
 const a=eye.anchor,R=a.radius,origin=a.center,head=mesh.bones[a.head].pos,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/Math.hypot(...a)),axis=unit(a.axis.map((v,i)=>v+a.right[i]*Math.tan(viewYaw)+a.up[i]*Math.tan(viewPitch))),right=unit(cross(a.up,axis)),up=cross(axis,right),depth=new Float64Array(size*size),label=new Uint8Array(size*size);depth.fill(-Infinity);
 function draw(p,indices,kind,offset){const pp=[];for(let i=0;i<p.length;i+=3){const v=p.slice(i,i+3).map((x,k)=>x+offset[k]-origin[k]);pp.push([size/2+dot(v,right)*size/(R*2.5),size/2-dot(v,up)*size/(R*2.5),dot(v,axis)]);}
 for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3).map(j=>pp[j]),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-12)continue;const xmin=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),xmax=Math.min(size-1,Math.ceil(Math.max(a[0],b[0],c[0]))),ymin=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),ymax=Math.min(size-1,Math.ceil(Math.max(a[1],b[1],c[1])));
 for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-8)continue;const z=u*a[2]+v*b[2]+w*c[2],j=y*size+x;if(z>depth[j]){depth[j]=z;label[j]=kind;}}
 }}
 draw(mesh.positions,mesh.indices,1,[0,0,0]);for(const q of eye.parts)draw(eye.positions,eye.indices.slice(q.start*3,(q.start+q.count)*3),q.name==="globe"?2:3,head);
 return {size,labels:label,globe:label.reduce((s,v)=>s+(v===2),0),lid:label.reduce((s,v)=>s+(v===3),0),body:label.reduce((s,v)=>s+(v===1),0)};
}

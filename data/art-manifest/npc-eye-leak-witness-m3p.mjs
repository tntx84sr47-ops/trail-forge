// M3p: identify the actual frontmost facial triangle at sampled visible-eye pixels.
function raster(p,ix,min,max,n){
 const z=new Float64Array(n*n),face=new Int32Array(n*n);z.fill(-Infinity);face.fill(-1);
 const dx=(max[0]-min[0])/n,dy=(max[1]-min[1])/n;
 for(let k=0;k<ix.length;k+=3){const [a,b,c]=ix.slice(k,k+3).map(i=>p.slice(i*3,i*3+3)),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-14)continue;
 const lx=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-min[0])/dx-.5)),hx=Math.min(n-1,Math.floor((Math.max(a[0],b[0],c[0])-min[0])/dx-.5)),ly=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-min[1])/dy-.5)),hy=Math.min(n-1,Math.floor((Math.max(a[1],b[1],c[1])-min[1])/dy-.5));
 for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){const X=min[0]+(x+.5)*dx,Y=min[1]+(y+.5)*dy,u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/den,v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-9)continue;const d=u*a[2]+v*b[2]+w*c[2],i=y*n+x;if(d>z[i]){z[i]=d;face[i]=k/3;}}
 }return {z,face};
}
export function leakWitnesses(head,eye,weights,{resolution=128,epsilon=1e-6}={}){
 if(!Number.isInteger(resolution)||resolution<8||resolution>256||weights.length!==head.d.length||weights.some(w=>!Number.isFinite(w)||w<0||w>1))throw Error('invalid witness settings');
 const p=head.p.map((x,i)=>head.d.reduce((s,d,k)=>s+d[i]*weights[k],x)),min=[0,1].map(j=>Math.min(...eye.p.filter((_,i)=>i%3===j))),max=[0,1].map(j=>Math.max(...eye.p.filter((_,i)=>i%3===j)));
 const a=raster(eye.p,eye.ix,min,max,resolution),b=raster(p,head.ix,min,max,resolution),witnesses=[];
 let covered=0;for(let i=0;i<a.z.length;i++){if(!Number.isFinite(a.z[i]))continue;covered++;if(a.z[i]>b.z[i]+epsilon)witnesses.push({pixel:i,headFace:b.face[i],eyeFace:a.face[i],depthGap:a.z[i]-b.z[i]});}
 return {covered,witnesses};
}
export function witnessGrid(head,eyes,gazeEye,cameraView,gazeGrid,cameraGrid,resolution=128){
 const rows=[];for(const {eye,pivot} of eyes)for(const gaze of gazeGrid){const moved=gazeEye(eye,pivot,...gaze);for(const cam of cameraGrid){const q=cameraView(head,moved,...cam),w=leakWitnesses(q.head,q.eye,[1,1,0],{resolution});rows.push({side:Math.sign(pivot[0]),gaze,cam,...w});}}return rows;
}

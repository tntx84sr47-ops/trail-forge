// M3n orthographic front-view visibility proxy. Not engine render or eye collision.
function frontDepth(p,ix,min,max,n){
 const z=new Float64Array(n*n);z.fill(-Infinity);const dx=(max[0]-min[0])/n,dy=(max[1]-min[1])/n;
 for(let k=0;k<ix.length;k+=3){const [a,b,c]=ix.slice(k,k+3).map(i=>p.slice(i*3,i*3+3)),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-14)continue;
 const loX=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-min[0])/dx-.5)),hiX=Math.min(n-1,Math.floor((Math.max(a[0],b[0],c[0])-min[0])/dx-.5)),loY=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-min[1])/dy-.5)),hiY=Math.min(n-1,Math.floor((Math.max(a[1],b[1],c[1])-min[1])/dy-.5));
 for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){const X=min[0]+(x+.5)*dx,Y=min[1]+(y+.5)*dy,u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/den,v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-9)continue;const d=u*a[2]+v*b[2]+w*c[2],i=y*n+x;z[i]=Math.max(z[i],d);}
 }return z;
}
export function eyeVisibility(head,eye,weights,{resolution=64,epsilon=1e-6}={}){
 if(!Number.isInteger(resolution)||resolution<8||resolution>256||weights.length!==head.d.length||weights.some(w=>!Number.isFinite(w)||w<0||w>1))throw Error('invalid visibility settings');
 const p=head.p.map((x,i)=>head.d.reduce((s,d,k)=>s+d[i]*weights[k],x)),min=[0,1].map(j=>Math.min(...eye.p.filter((_,i)=>i%3===j))),max=[0,1].map(j=>Math.max(...eye.p.filter((_,i)=>i%3===j)));
 const a=frontDepth(eye.p,eye.ix,min,max,resolution),b=frontDepth(p,head.ix,min,max,resolution);
 let covered=0,visible=0,ties=0;for(let i=0;i<a.length;i++){if(!Number.isFinite(a[i]))continue;covered++;if(a[i]>b[i]+epsilon)visible++;else if(Math.abs(a[i]-b[i])<=epsilon)ties++;}
 return {covered,visible,ties,fraction:covered?visible/covered:0};
}

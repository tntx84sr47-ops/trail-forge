// M4a: fit outer rim depth while preserving the axial shell thickness.
// Sampled projected eye envelope; no guaranteed continuous or between-vertex clearance.
export function fitShellRim(shell,rest,landmarks,eyeViews,{strength=1,margin=.0005,columns=24,rows=6,decay=1}={}){
 if(![strength,margin,decay].every(Number.isFinite)||strength<0||strength>1||margin<0||decay<0||decay>1||!Number.isInteger(columns)||columns<4||!Number.isInteger(rows)||rows<2||landmarks.length<2||!eyeViews.length)throw Error('invalid rim fit settings');
 const interp=(x,ps)=>{let i=0;while(i<ps.length-2&&x>ps[i+1][0])i++;const a=ps[i],b=ps[i+1],t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));return a[1]+t*(b[1]-a[1]);};
 const tris=eyeViews.flatMap(e=>e.ix.reduce((a,_,i)=>{if(i%3===0)a.push(e.ix.slice(i,i+3).map(j=>e.p.slice(j*3,j*3+3)));return a;},[]));
 function depth(x,y){let z=-Infinity;for(const [a,b,c] of tris){const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-15)continue;const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/det,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/det,w=1-u-v;if(Math.min(u,v,w)>=-1e-9)z=Math.max(z,u*a[2]+v*b[2]+w*c[2]);}return z;}
 const out={...shell};for(const [k,jj] of [['upper',0],['lower',1]]){const m=shell[k],r=rest[k],p=m.p.slice(),ps=landmarks.map(a=>[Math.abs(a[jj][0]),a[jj][2]]).sort((a,b)=>a[0]-b[0]);if(m.layerSize!==(columns+1)*(rows+1)||r.layerSize!==m.layerSize)throw Error('shell dimensions differ');
 for(let i=0;i<=columns;i++){const a=i*(rows+1),x=p[a*3],target=interp(Math.abs(x),ps),offset=Math.min(0,target-r.p[(r.layerSize+a)*3+2])*strength*(1-decay*shell.blink);for(let j=0;j<=rows;j++){const n=a+j,k0=n*3,k1=(m.layerSize+n)*3,z=p[k0+2],desired=z+offset*(1-j/rows)**2,floor=depth(x,p[k0+1])+margin;const dz=Math.max(desired,floor)-z;p[k0+2]+=dz;p[k1+2]+=dz;}}out[k]={...m,p};}return out;
}
export function rimDepthError(shell,landmarks,{columns=24,rows=6}={}){
 const errors=[];for(const [u,l] of landmarks)for(const [v,m] of [[u,shell.upper],[l,shell.lower]]){let best=Infinity,d=0;for(let i=0;i<=columns;i++){const j=(m.layerSize+i*(rows+1))*3,x=m.p[j];if(Math.abs(x-v[0])<best){best=Math.abs(x-v[0]);d=m.p[j+2]-v[2];}}errors.push(d);}
 return {errors,max:Math.max(...errors.map(Math.abs)),rms:Math.sqrt(errors.reduce((s,x)=>s+x*x,0)/errors.length)};
}

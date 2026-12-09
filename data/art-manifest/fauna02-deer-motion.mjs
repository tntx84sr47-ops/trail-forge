// Deer-specific in-place locomotion; visual only. Root movement is external to these clips.
export function deerPose(mesh,clip,phase){
 const cfg={walk:{period:1.12,stride:.56,duty:.68,lift:.13,bob:.014,offset:[.5,0,.25,.75]},trot:{period:.70,stride:.83,duty:.52,lift:.20,bob:.022,offset:[.5,0,0,.5]},idle:{period:3.2,stride:0,duty:1,lift:0,bob:.008,offset:[0,0,0,0]},alert:{period:2.8,stride:0,duty:1,lift:0,bob:.006,offset:[0,0,0,0]},graze:{period:4,stride:0,duty:1,lift:0,bob:.006,offset:[0,0,0,0]}}[clip];if(!cfg||!Number.isFinite(phase))throw Error("clip/phase");const tau=2*Math.PI,p=((phase%1)+1)%1,move=cfg.stride>0,rootY=move?cfg.bob*Math.cos(2*tau*p)-(clip==="trot"?.064:.031):cfg.bob*Math.sin(tau*p);
 const angles=mesh.bones.map(()=>0),targets=[],smooth=x=>x*x*(3-2*x),dist=(a,b)=>Math.hypot(a[1]-b[1],a[2]-b[2]),angle=(dy,dz)=>Math.atan2(-dz,-dy);
 for(let i=0;i<mesh.legs.length;i++){
 const l=mesh.legs[i],q=(p+cfg.offset[i])%1,stance=q<cfg.duty,ss=stance?q/cfg.duty:(q-cfg.duty)/(1-cfg.duty),travel=cfg.stride*cfg.duty;
 // Stance travels backwards at constant speed relative to a moving body. Swing is smooth and elevated.
 const z=l.ankle[2]+travel*(stance?.5-ss:-.5+smooth(ss)-((1-cfg.duty)/cfg.duty)*(ss*(1-ss)*(1-2*ss))),lift=stance?0:cfg.lift*Math.pow(Math.sin(Math.PI*ss),2),y=l.ankle[1]+lift;
 const A=l.hip,B=l.knee,C=l.ankle,L1=dist(A,B),L2=dist(B,C),dy=y-(A[1]+rootY),dz=z-A[2],d=Math.hypot(dy,dz),cl=Math.max(Math.abs(L1-L2)+1e-6,Math.min(L1+L2-1e-6,d)),uy=dy/d,uz=dz/d;
 const along=(L1*L1-L2*L2+cl*cl)/(2*cl),off=Math.sqrt(Math.max(0,L1*L1-along*along)),bend=l.type==="front"?1:-1;
 const ky=uy*along+uz*off*bend,kz=uz*along-uy*off*bend,ey=uy*cl,ez=uz*cl;
 const a=angle(ky,kz),b=angle(ey-ky,ez-kz),a0=angle(B[1]-A[1],B[2]-A[2]),b0=angle(C[1]-B[1],C[2]-B[2]);
 angles[l.upper]=a-a0;angles[l.lower]=(b-b0)-angles[l.upper];angles[l.hoof]=-(angles[l.upper]+angles[l.lower]);
 targets.push({leg:i,stance,phase:q,position:[C[0],y,z],solved:[C[0],A[1]+rootY+ey,A[2]+ez],error:Math.abs(cl-d),lift});
 }
 // Quiet alert, feed and ear/tail motion. Grazing is a lowered-head study, not mouth-ground validated.
 const id=name=>mesh.bones.findIndex(b=>b.name===name);
 if(clip==="graze"){const blend=.5-.5*Math.cos(tau*p);angles[id("neck")]=1.1*blend;angles[id("head")]=.32*blend;}
 else {angles[id("neck")]=(clip==="alert"?-.09:-.025)+.035*Math.sin(tau*p);angles[id("head")]=.025*Math.cos(tau*p);}
 angles[id("tail")]=.11*Math.sin(tau*p+.4);angles[id("earL")]=.07*Math.sin(tau*p*2);angles[id("earR")]=.06*Math.cos(tau*p*2);
 return {clip,phase:p,period:cfg.period,speed:cfg.stride/cfg.period,rootY,angles,targets};
}
export function deerSkin(mesh,pose){
 const transforms=[];const rot=(v,a)=>[v[0],v[1]*Math.cos(a)-v[2]*Math.sin(a),v[1]*Math.sin(a)+v[2]*Math.cos(a)];
 for(let i=0;i<mesh.bones.length;i++){const b=mesh.bones[i],parent=b.parent;if(parent<0){transforms.push({p:[0,pose.rootY,0],a:pose.angles[i]});continue;}const t=transforms[parent],delta=b.pos.map((v,j)=>v-mesh.bones[parent].pos[j]),v=rot(delta,t.a);transforms.push({p:v.map((x,j)=>x+t.p[j]),a:t.a+pose.angles[i]});}
 const positions=[],normals=[];for(let i=0;i<mesh.positions.length/3;i++){const p=mesh.positions.slice(i*3,i*3+3),n=mesh.normals.slice(i*3,i*3+3),out=[0,0,0],nn=[0,0,0];for(let j=0;j<4;j++){const k=mesh.joints[i*4+j],w=mesh.weights[i*4+j];if(!w)continue;const tr=transforms[k],v=rot(p.map((x,q)=>x-mesh.bones[k].pos[q]),tr.a),nr=rot(n,tr.a);for(let q=0;q<3;q++){out[q]+=(v[q]+tr.p[q])*w;nn[q]+=nr[q]*w;}}positions.push(...out);const l=Math.hypot(...nn);normals.push(...nn.map(x=>x/l));}
 return {positions,normals,transforms};
}

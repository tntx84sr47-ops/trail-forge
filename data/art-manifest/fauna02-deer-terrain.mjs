// FAUNA-02B sagittal terrain motion. Visual study only; metres +Y up +Z forward.
export function deerRunConfig(mode){const cfg={walk:{period:1.12,stride:.56,duty:.68,lift:.13,drop:.031,bob:.014,offset:[.5,0,.25,.75]},trot:{period:.70,stride:.83,duty:.52,lift:.20,drop:.064,bob:.022,offset:[.5,0,0,.5]},gallop:{period:.52,stride:1.22,duty:.34,lift:.20,drop:.065,bob:.02,offset:[.12,0,.55,.43]}}[mode];if(!cfg)throw Error("gait");return cfg;}
export function deerTerrainPose(mesh,mode,phase,{worldZ=0,height=()=>0,lead=1,config=null,contactPlan=null}={}){
 if(!Number.isFinite(phase)||!Number.isFinite(worldZ)||![-1,1].includes(lead))throw Error("pose inputs"); const c=config??deerRunConfig(mode),run=c.run??(mode==="gallop"?1:0),p=((phase%1)+1)%1,tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),rot=(dy,dz,a)=>[dy*Math.cos(a)-dz*Math.sin(a),dy*Math.sin(a)+dz*Math.cos(a)],ang=(dy,dz)=>Math.atan2(-dz,-dy),dist=(a,b)=>Math.hypot(a[1]-b[1],a[2]-b[2]),get=(x,z)=>{let h=height(x,z);if(!Number.isFinite(h))throw Error("terrain nonfinite");return h;};
 const angles=mesh.bones.map(()=>0),targets=[],floor=get(0,worldZ),spine=mesh.bones.findIndex(b=>b.name==="spine"),pivot=mesh.bones[spine].pos;
 // Bounded sagittal tilt; no roll, yaw or lateral stepping. Ground is continuous heightfield.
 const slope=(get(0,worldZ+.35)-get(0,worldZ-.35))/.70;
 const pitch=clamp(-Math.atan(slope)*.40,-.12,.12)+run*.025*Math.sin(tau*p);angles[spine]=pitch;
 const contacts=mesh.legs.map((l,i)=>{
 const oi=lead===1?i:i^1,q=(p+c.offset[oi])%1,planned=contactPlan?.[i],stance=planned?.stance??(q<c.duty),s=stance?q/c.duty:(q-c.duty)/(1-c.duty),travel=c.stride*c.duty;
 const z=planned?planned.worldZ-worldZ:l.ankle[2]+travel*(stance?.5-s:-.5+smooth(s)-((1-c.duty)/c.duty)*s*(1-s)*(1-2*s)),wz=worldZ+z;
 // During stance worldZ advances stride per phase, so wz is fixed. Swing samples upcoming ground ahead.
 const footPitch=clamp(-Math.atan((get(l.ankle[0],wz+.045)-get(l.ankle[0],wz-.045))/.09),-.35,.35);
 // Solve clearance using actual rigid hoof vertices, not an assumed ankle offset.
 let contactY=-Infinity;for(let j=0;j<mesh.positions.length/3;j++){if(mesh.joints[j*4]!==l.hoof||mesh.weights[j*4]<.999999)continue;const v=mesh.positions.slice(j*3,j*3+3),[dy,dz]=rot(v[1]-l.ankle[1],v[2]-l.ankle[2],footPitch);contactY=Math.max(contactY,get(v[0],wz+dz)-dy);}
 if(!Number.isFinite(contactY))throw Error("missing hoof");
 const lift=planned?.lift??(stance?0:c.lift*Math.sin(Math.PI*s)**2);
 const [hy,hz]=rot(l.hip[1]-pivot[1],l.hip[2]-pivot[2],pitch),hip=[l.hip[0],pivot[1]+hy,pivot[2]+hz];
 return {l,leg:i,q,stance,lift,position:[l.ankle[0],contactY+lift,z],worldZ:wz,contactY,footPitch,hip};
 });
 let desired=floor-c.drop+c.bob*Math.cos(2*tau*p);if(run>0){let airborne=contacts.every(x=>!x.stance);if(airborne){const lift=Math.min(...contacts.map(x=>x.lift));desired+=run*Math.min(.085,lift*.75);}}
 let low=-Infinity,high=Infinity;for(const t of contacts){const L=dist(t.l.hip,t.l.knee)+dist(t.l.knee,t.l.ankle)-.0006,dz=t.position[2]-t.hip[2],dy=Math.sqrt(Math.max(0,L*L-dz*dz));low=Math.max(low,t.position[1]-t.hip[1]+.15);high=Math.min(high,t.position[1]-t.hip[1]+dy);}
 const rootY=low<=high?clamp(desired,low,high):high;let residual=0;
 for(const t of contacts){const {l,hip,position}=t,L1=dist(l.hip,l.knee),L2=dist(l.knee,l.ankle),dy=position[1]-hip[1]-rootY,dz=position[2]-hip[2],d=Math.hypot(dy,dz),rr=clamp(d,Math.abs(L1-L2)+1e-6,L1+L2-1e-6),uy=dy/d,uz=dz/d,along=(L1*L1-L2*L2+rr*rr)/(2*rr),off=Math.sqrt(Math.max(0,L1*L1-along*along)),bend=l.type==="front"?1:-1,ky=uy*along+uz*off*bend,kz=uz*along-uy*off*bend,ey=uy*rr,ez=uz*rr;
 const a=ang(ky,kz),aa=ang(l.knee[1]-l.hip[1],l.knee[2]-l.hip[2]),bb=ang(l.ankle[1]-l.knee[1],l.ankle[2]-l.knee[2]),b=ang(ey-ky,ez-kz);
 angles[l.upper]=a-aa-pitch;angles[l.lower]=b-bb-(pitch+angles[l.upper]);angles[l.hoof]=t.footPitch-(pitch+angles[l.upper]+angles[l.lower]);
 t.solved=[position[0],hip[1]+rootY+ey,hip[2]+ez];t.error=Math.abs(rr-d);residual=Math.max(residual,t.error);targets.push({leg:t.leg,stance:t.stance,phase:t.q,position,solved:t.solved,error:t.error,lift:t.lift,worldZ:t.worldZ,contactY:t.contactY,footPitch:t.footPitch});
 }
 const id=n=>mesh.bones.findIndex(b=>b.name===n);
 angles[id("neck")]=-.025+.035*Math.sin(tau*p)-run*.06;angles[id("head")]=.025*Math.cos(tau*p)-pitch*.45;angles[id("tail")]=.11*Math.sin(tau*p+.4)+-run*.15;angles[id("earL")]=.07*Math.sin(tau*p*2);angles[id("earR")]=.06*Math.cos(tau*p*2);
 return {clip:mode,phase:p,period:c.period,speed:c.stride/c.period,rootY,angles,targets,airborne:targets.every(t=>!t.stance),reachable:low<=high&&residual<1e-6,worldZ,pitch};
}

// M35-LIT-11D experimental screen-space proxy.
export function screenFootprint(anchor,calibration,camera){
 const v=[camera.x,camera.y,camera.z,camera.targetX,camera.targetY,camera.targetZ,camera.width,camera.height,camera.fovY];if(!v.every(Number.isFinite)||camera.width<=0||camera.height<=0||camera.fovY<=1||camera.fovY>=170)throw Error("invalid camera");
 const norm=p=>{const n=Math.hypot(...p);if(n<1e-9)throw Error("zero camera vector");return p.map(x=>x/n)},dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const forward=norm([camera.targetX-camera.x,camera.targetY-camera.y,camera.targetZ-camera.z]),right=norm(cross(forward,Math.abs(forward[1])>.999?[0,0,1]:[0,1,0])),up=cross(right,forward);
 if(anchor.fixed)return {visible:false,area:0,errors:[0,0,0]};
 const m=calibration[anchor.kind]?.[anchor.variant];if(!m||!Number.isFinite(m.radius)||m.radius<=0)throw Error("calibration missing");
 const c=Math.cos(anchor.yaw),s=Math.sin(anchor.yaw),[mx,my,mz]=m.center,R=m.radius*anchor.scale;
 let q;
 if(anchor.worldTransform){const {position,basis}=anchor.worldTransform;
 if(!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite)||!Array.isArray(basis)||basis.length!==3||basis.some(v=>!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)))throw Error("invalid world transform");
 for(let i=0;i<3;i++){if(Math.abs(Math.hypot(...basis[i])-1)>1e-6)throw Error("basis length");for(let j=i+1;j<3;j++)if(Math.abs(dot(basis[i],basis[j]))>1e-6)throw Error("basis orthogonality")}
 q=position.map((v,k)=>v+anchor.scale*(mx*basis[0][k]+my*basis[1][k]+mz*basis[2][k])-[camera.x,camera.y,camera.z][k]);
 }else q=[anchor.x+anchor.scale*(c*mx-s*mz)-camera.x,.018*anchor.x+.012*anchor.z+(anchor.layer??0)+anchor.scale*my-camera.y,anchor.z+anchor.scale*(s*mx+c*mz)-camera.z];
 const z=dot(q,forward),x=dot(q,right),y=dot(q,up),ty=Math.tan(camera.fovY*Math.PI/360),tx=ty*camera.width/camera.height;
 if(z+R<=.005||Math.abs(x)>z*tx+R*Math.hypot(1,tx)||Math.abs(y)>z*ty+R*Math.hypot(1,ty))return {visible:false,area:0,errors:[0,0,0]};
 const focal=camera.height/(2*ty),radiusPx=Math.min(Math.hypot(camera.width,camera.height),R*focal/Math.max(.005,z-R)),area=Math.min(camera.width*camera.height,Math.PI*radiusPx*radiusPx);
 // Orthographic mask errors are samples, not guaranteed perspective pixel differences.
 const e1=m.errors[1],e2=Math.max(e1,m.errors[2]);return {visible:true,area,errors:[0,area*e1,area*e2]};
}
export function planScreen(anchors,calibration,camera,{cap=6000,ground=128,previous=null,hysteresis=.20,errorThreshold=24}={}){
 if(!Number.isSafeInteger(cap)||!Number.isSafeInteger(ground)||ground<0||!Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=.5||!Number.isFinite(errorThreshold)||errorThreshold<=0)throw Error("invalid budget");
 const states=anchors.map(a=>{const f=screenFootprint(a,calibration,camera),prev=previous?.[a.id];if(prev!==undefined&&![0,1,2].includes(prev))throw Error("previous");let target=2;
 if(f.visible&&f.errors[2]>errorThreshold*(prev<=1?1-hysteresis:1+hysteresis))target=1;
 if(target===1&&f.errors[1]>errorThreshold*(prev===0?1-hysteresis:1+hysteresis))target=0;
 return {a,f,prev,target,lod:2}});
 let triangles=ground+states.reduce((s,q)=>s+q.a.cost[2],0);if(triangles>cap)throw Error("infeasible budget");
 const requested=ground+states.reduce((s,q)=>s+q.a.cost[q.target],0),queue=[];
 function add(q,l){const delta=q.a.cost[l]-q.a.cost[q.lod],gain=q.f.errors[q.lod]-q.f.errors[l];if(delta<=0||gain<=0)return;queue.push({q,l,from:q.lod,delta,score:gain/delta*(q.prev<=l?1+3*hysteresis:1)})}
 for(const q of states){if(q.target<=1)add(q,1);if(q.target===0)add(q,0)}
 while(queue.length){let k=0;for(let j=1;j<queue.length;j++){const a=queue[j],b=queue[k];if(a.score>b.score||a.score===b.score&&(a.q.a.id<b.q.a.id||a.q.a.id===b.q.a.id&&a.l<b.l))k=j}const {q,l,from,delta}=queue[k];queue[k]=queue.at(-1);queue.pop();if(q.lod!==from||triangles+delta>cap)continue;q.lod=l;triangles+=delta;if(l===1&&q.target===0)add(q,0)}
 const lods={},counts=[0,0,0],byKind={};let proxy=0,visible=0,offscreenFine=0;
 for(const q of states){lods[q.a.id]=q.lod;counts[q.lod]++;const v=byKind[q.a.kind]??={counts:[0,0,0],triangles:0};v.counts[q.lod]++;v.triangles+=q.a.cost[q.lod];proxy+=q.f.errors[q.lod];visible+=+q.f.visible;offscreenFine+=+(!q.f.visible&&q.lod<2)}
 return {lods,triangles,requested,counts,byKind,proxy,visible,offscreenFine,changes:previous?states.filter(q=>previous[q.a.id]!==undefined&&q.lod!==previous[q.a.id]).length:0};
}
export function cameraAt(i,profile){const t=i/180;let xyz,target;if(i<61){const a=t*3*Math.PI;xyz=[.65*Math.sin(a),1.68,.65*Math.cos(a)];target=[0,0,0]}else if(i<121){const s=(i-61)/59;xyz=[-.45+.9*s,.22+.08*Math.sin(s*Math.PI),.22];target=[.15*Math.sin(s*5),0,0]}else{xyz=[.03+.007*Math.sin(i*2.1),.25+.008*Math.sin(i*1.7),.04];target=[.01,0,0]}return {x:xyz[0],y:xyz[1],z:xyz[2],targetX:target[0],targetY:target[1],targetZ:target[2],...profile}}

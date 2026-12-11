// M3o offline gaze and camera replay in head local coordinates, +Z forward.
const rad=x=>x*Math.PI/180;
export function rotation(yaw=0,pitch=0){
 if(![yaw,pitch].every(Number.isFinite)||Math.abs(yaw)>90||Math.abs(pitch)>90)throw Error('invalid angles');
 const a=rad(yaw),b=rad(pitch),c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),t=Math.sin(b);
 return ([x,y,z])=>[c*x+s*(d*z-t*y),d*y+t*z,-s*x+c*(d*z-t*y)];
}
export function transformPositions(p,fn,origin=[0,0,0],vector=false){
 if(p.length%3||origin.length!==3||!p.every(Number.isFinite)||!origin.every(Number.isFinite))throw Error('invalid positions');
 const o=vector?[0,0,0]:origin,out=[];for(let i=0;i<p.length;i+=3){const q=fn(p.slice(i,i+3).map((x,j)=>x-o[j]));out.push(...q.map((x,j)=>x+o[j]));}return out;
}
export function gazeEye(eye,pivot,yaw,pitch){
 return {...eye,p:transformPositions(eye.p,rotation(yaw,pitch),pivot)};
}
export function cameraView(head,eye,yaw,pitch){
 // View basis: right, up and direction toward camera. Orthogonal inverse
 // of the same yaw/pitch convention; translations are unnecessary.
 const rot=rotation(yaw,pitch),axes=[[1,0,0],[0,1,0],[0,0,1]].map(rot);
 const view=p=>axes.map(a=>a.reduce((s,x,i)=>s+x*p[i],0));
 return {head:{...head,p:transformPositions(head.p,view),d:head.d.map(d=>transformPositions(d,view,[0,0,0],true))},eye:{...eye,p:transformPositions(eye.p,view)}};
}
export const gazeGrid=[[0,0],[-20,0],[20,0],[0,-12],[0,12],[-15,10],[15,-10]];
export const cameraGrid=[[0,0],[-30,0],[30,0],[0,15],[0,-15]];
export function gazeAudit(head,eyes,eyeVisibility,{resolution=64,weights=[0,.5,1]}={}){
 const rows=[];for(const {eye,pivot} of eyes)for(const gaze of gazeGrid){const moved=gazeEye(eye,pivot,...gaze);for(const cam of cameraGrid){const q=cameraView(head,moved,...cam);for(const w of weights){const x=eyeVisibility(q.head,q.eye,[w,w,0],{resolution});rows.push({side:Math.sign(pivot[0]),gaze,cam,w,...x});}}}return rows;
}

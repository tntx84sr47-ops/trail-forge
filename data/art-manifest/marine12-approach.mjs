// Convert a verified pier endpoint into ferry-local coordinates. No inference of support from boarding radius.
export function boardingApproach({boat,pierEnd,pierY,pierYaw,docked,mounted=false,ledCount=0,cart=false,obstacleFree=false}){
 if(!boat||!pierEnd||![boat.x,boat.y,boat.z,boat.yaw,pierEnd.x,pierEnd.z,pierY,pierYaw].every(Number.isFinite))return {ok:false,reason:'unknown geometry'};
 if(!docked||mounted||ledCount!==0||cart||!obstacleFree)return {ok:false,reason:'requires stationary pedestrian and reviewed clear approach'};
 const dx=pierEnd.x-boat.x,dz=pierEnd.z-boat.z,c=Math.cos(boat.yaw),s=Math.sin(boat.yaw),x=dx*c-dz*s,z=dx*s+dz*c,gap=-3.24-z,dy=pierY-boat.y;
 const angle=Math.abs(Math.atan2(Math.sin(pierYaw-boat.yaw),Math.cos(pierYaw-boat.yaw)));
 if(Math.abs(x)>.08||angle>.06||gap<.05-1e-9||gap>.30+1e-9||dy<.20-1e-9||dy>.63+1e-9)return {ok:false,reason:'unreviewed pier alignment or gap'};
 return {ok:true,gap:Math.max(.05,Math.min(.30,gap)),pierY:Math.max(.20,Math.min(.63,dy)),origin:[boat.x,boat.y,boat.z],yaw:boat.yaw};
}

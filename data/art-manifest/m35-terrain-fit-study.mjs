// V10.4 deterministic synthetic terrain study, NOT Golden Scene height data.
import {scatterGroundDetails} from "./m35-ground-detail-scatter.mjs";
import {terrainFitDetails} from "./m35-terrain-fit.mjs";
export function studyTerrain(x,z){
 const bank=z-3.2-.45*Math.sin(x*.7),road=Math.abs(x+.8*Math.sin(z*.35))-1.05;
 const building=Math.max(Math.abs(x+5)-1.2,Math.abs(z+3)-1.5);
 const clearance=Math.min(bank,road,building);
 const height=.16*Math.sin(x*.55)+.22*Math.cos(z*.47)+.055*x+1.1*Math.exp(-((x-5)**2+(z+3)**2)/1.3);
 return {height,blocked:road<=0||building<=0,waterDepth:Math.max(0,-bank*.12),clearance};
}
export function runTerrainStudy(){
 const candidates=scatterGroundDetails({profile:"wetland_margin",minX:-10,minZ:-10,maxX:10,maxZ:10,seed:42,density:.8});
 const fit=terrainFitDetails(candidates,studyTerrain,{camera:[0,4.5],maxTriangles:12000,maxInstances:500});
 const tiers=[0,1,2].map(t=>({tier:t,instances:fit.instances.filter(p=>p.tier===t).length,triangles:fit.instances.filter(p=>p.tier===t).reduce((a,p)=>a+p.triangles,0)}));
 const unbounded=terrainFitDetails(candidates,studyTerrain,{camera:[0,4.5],maxTriangles:10000000,maxInstances:30000});
 return {candidates,fit,tiers,unbounded};
}
// Top-view diagnostic: not a rendered 3D world. Left raw candidates, right fitted.
export function renderTerrainStudy(size=256){
 if(!Number.isInteger(size)||size<128||size>512)throw Error("invalid size");
 const study=runTerrainStudy(),width=size*2,height=size,rgb=new Uint8Array(width*height*3);
 const put=(col,x,y,c)=>{if(x>=0&&y>=0&&x<size&&y<size)rgb.set(c,3*(y*width+col*size+x));};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wx=(x+.5)/size*20-10,z=(y+.5)/size*20-10,s=studyTerrain(wx,z);
  const light=Math.max(.65,Math.min(1.3,1+s.height*.17)),base=s.waterDepth>0?[40,91,109]:s.blocked?[159,134,103]:[79,105,66];
  for(let col=0;col<2;col++)put(col,x,y,base.map(v=>Math.min(255,Math.round(v*light))));
 }
 const mark=(col,x,z,r,color)=>{const px=(x+10)/20*size,py=(z+10)/20*size;for(let y=Math.floor(py-r);y<=Math.ceil(py+r);y++)for(let x=Math.floor(px-r);x<=Math.ceil(px+r);x++)if((x+.5-px)**2+(y+.5-py)**2<=r*r)put(col,x,y,color);};
 for(const p of study.candidates)mark(0,p.x,p.z,1.5,[235,218,180]);
 for(const p of study.fit.instances)mark(1,p.position[0],p.position[2],p.tier===0?2.5:p.tier===1?1.8:1.3,[[255,212,93],[203,239,153],[225,228,215]][p.tier]);
 for(let col=0;col<2;col++)mark(col,0,4.5,3,[255,100,84]);
 return {width,height,rgb,study};
}

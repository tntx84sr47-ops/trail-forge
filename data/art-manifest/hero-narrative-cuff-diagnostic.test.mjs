import * as api from './hero-narrative-portable-skin.mjs';
import {readFileSync} from 'node:fs';
function analyze(doc,api){
 const sk=api.preparePortableSkin(doc),names=doc.skins[0].joints.map(i=>doc.nodes[i].name),bind=sk.skinPose({}),skinIndex=sk.primitives.findIndex(x=>x.material==="Skin"),clothIndex=sk.primitives.findIndex(x=>x.material==="Cloth"),skin=sk.primitives[skinIndex],cloth=sk.primitives[clothIndex],weight=(m,i)=>[0,1,2,3].map(k=>({joint:names[m.joint[4*i+k]],weight:m.weights[4*i+k]})).filter(x=>x.weight>0),sideOf=(m,i)=>weight(m,i).some(x=>/\.(L)(\.|$)/.test(x.joint))?"L":"R";
 const bounds=vs=>[0,1,2].map(k=>[Math.min(...vs.map(v=>v[k])),Math.max(...vs.map(v=>v[k]))]);
 const group={};for(const side of ["L","R"]){const sign=side==="L"?1:-1,hand=[],cuff=[];
 for(let i=0;i<skin.positions.length/3;i++)if(weight(skin,i).some(w=>new RegExp("^(wrist|thumb|index|middle|ring|little)\\."+side+"(\\.|$)").test(w.joint)))hand.push(i);
 for(let i=0;i<cloth.positions.length/3;i++){const [x,y,z]=cloth.positions.slice(i*3,i*3+3);if(sign*x>.23&&y>.74&&y<.98)cuff.push(i);}
 const get=(m,i)=>Array.from(m.positions.slice(i*3,i*3+3)),hb=bounds(hand.map(i=>get(skin,i))),cb=bounds(cuff.map(i=>get(cloth,i))),edge=side==="L"?hb[0][1]:-hb[0][0],out=cuff.filter(i=>sign*cloth.positions[i*3]>edge+.02),outSet=new Set(out),faces=[];
 for(let j=0;j<cloth.indices.length;j+=3){const ids=Array.from(cloth.indices.slice(j,j+3));if(ids.some(i=>outSet.has(i)))faces.push(j/3);}
 const tips=cuff.slice().sort((a,b)=>sign*(cloth.positions[3*b]-cloth.positions[3*a])).slice(0,5).map(i=>({vertex:i,position:get(cloth,i),weights:weight(cloth,i)}));
 group[side]={handVertices:hand.length,cuffRegionVertices:cuff.length,handBounds:hb,cuffBounds:cb,outerDifferenceM:(side==="L"?cb[0][1]:-cb[0][0])-edge,outwardVerticesBeyond20mm:out.length,outwardFaces:faces.length,tips};
 }
 // Actual grip, compare relative geometry strain for hand faces only, independent of cuff shape.
 const grip=sk.embeddedClip("Grip"),faces=[];for(let j=0;j<skin.indices.length;j+=3){const ids=Array.from(skin.indices.slice(j,j+3));if(!ids.some(i=>weight(skin,i).some(w=>/^(wrist|thumb|index|middle|ring|little)\./.test(w.joint))))continue;const area=api.triangleArea(bind[skinIndex],...ids);if(area<=1e-12)throw Error("degenerate hand face");faces.push({face:j/3,ids,area});}
 const stats={frames:0,ratios:0,low:0,high:0,min:Infinity,max:0,worst:null};for(let k=0;k<=96;k++){const t=k*grip.duration/96,{rotations,translations}=grip.sample(t),pos=sk.skinPose(rotations,translations)[skinIndex];stats.frames++;for(const f of faces){const r=api.triangleArea(pos,...f.ids)/f.area;if(!Number.isFinite(r))throw Error("nonfinite ratio");stats.ratios++;if(r<.15)stats.low++;if(r>3)stats.high++;if(r<stats.min){stats.min=r;stats.worst={face:f.face,vertices:f.ids,t};}stats.max=Math.max(stats.max,r);}}
 return {group,grip:{faces:faces.length,...stats}};
}
console.log(JSON.stringify(analyze(JSON.parse(readFileSync(process.argv[2],'utf8')),api),null,2));

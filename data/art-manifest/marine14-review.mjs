import {marineRopeStudy} from './marine14-rope.mjs';
import {ropeTube} from './marine14-tube.mjs';
// Offline review, not runtime admission. Same scenario must pass both LODs.
export function reviewMarineRope(doc,options={}){
 const variants=[];for(const lod of ['near','mid']){
 const sides=lod==='near'?6:4,segments=lod==='near'?12:6,study=marineRopeStudy(doc,{...options,segments});
 let minY=Infinity;for(let i=0;i<=240;i++){const f=study.sample(i/240);if(!f.ok)return {ok:false,lod,phase:i/240,reason:f.reason};let m;try{m=ropeTube(f.points,{sides});}catch(e){return {ok:false,lod,phase:i/240,reason:e.message};}
 for(let j=1;j<m.positions.length;j+=3)minY=Math.min(minY,m.positions[j]);if(minY<0)return {ok:false,lod,phase:i/240,reason:'tube crosses reference floor'};}
 variants.push({lod,sides,segments,checked:241,minY,study});
 }
 return {ok:true,artOnly:true,variants};
}

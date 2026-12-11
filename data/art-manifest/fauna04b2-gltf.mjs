import {buildBirdB2} from "./fauna04b2-mesh.mjs";
import {birdPoseB2} from "./fauna04b2-motion.mjs";
import {birdCoatB2} from "./fauna04b2-coat.mjs";
import {birdTrack04,exportBird04,birdClips04} from "./fauna04b-gltf.mjs";
import {faunaCharts} from "./fauna03-charts.mjs";
import {packFaunaCharts} from "./fauna03-pack.mjs";
import {bakeFaunaCharts} from "./fauna03-bake.mjs";
export const birdKindsB2=Object.freeze(["crane","flamingo","peacock","bird"]);
export function birdClipsB2(kind){return kind==="peacock"?[...birdClips04,"display"]:[...birdClips04];}
export function makeBirdAtlasB2(kind,tier,{seed=71}={}){
 const m=buildBirdB2(kind,tier),charts=faunaCharts(m),pack=packFaunaCharts(charts,tier==="near"?1024:512,tier==="near"?8:4);
 return bakeFaunaCharts(m,charts,pack,birdCoatB2(m),{variant:"default",seed});
}
export function birdTrackB2(mesh,clip,{fps=60}={}){return birdTrack04(mesh,clip,{fps,poseFn:birdPoseB2});}
export function exportBirdB2(kind,tier,{fps=60,seed=71,atlas=null,deflate}={}){
 const m=buildBirdB2(kind,tier),a=atlas??makeBirdAtlasB2(kind,tier,{seed}),sampleRateFor=(clip,fps)=>kind==="bird"&&["flap","takeoff","land"].includes(clip)?Math.max(120,fps):fps;
 const g=exportBird04(kind,tier,{fps,seed,atlas:a,deflate,sourceMesh:m,poseFn:birdPoseB2,clips:birdClipsB2(kind),sampleRateFor});
 g.asset.generator="Trail Frontier FAUNA-04B.2";
 g.extras={...g.extras,trainJointCount:m.fan?.length??0,displayOnly:kind==="peacock",limitations:"visual-only flight and display; no grip, physics or true structural iridescence; intentionally seated components"};
 return g;
}

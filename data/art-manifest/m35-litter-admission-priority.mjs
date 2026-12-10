// Diagnostic frustum and projected-area priority. No occlusion or native visibility query.
// Fixed fragments use their actual torn-leaf coarse mesh bounds for admission ranking.
import {screenFootprint} from "./m35-litter-budget-screen.mjs";
export function admissionFootprint(anchor,cal,camera){
 const a=anchor.fixed?{...anchor,kind:"leaf",variant:"torn",fixed:false}:anchor;
 const footprint=screenFootprint(a,cal,camera),p=anchor.worldTransform.position;
 const distance=Math.hypot(p[0]-camera.x,p[1]-camera.y,p[2]-camera.z);
 return {...footprint,distance};
}
export function viewAdmissionPriority(anchor,cal,camera){
 const f=admissionFootprint(anchor,cal,camera);
 // Visible first; within visible use projected size; distance as bounded tie-break.
 return (f.visible?1e6+Math.min(999000,f.area):0)+1/Math.max(.01,f.distance);
}

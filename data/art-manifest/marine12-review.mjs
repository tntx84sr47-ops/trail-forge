import {buildMarine} from './marine01-geometry.mjs';
import {ferryBoardingStudy,auditFerryFootClearance} from './marine12-boarding.mjs';
// Offline review gate only: no per-frame runtime raycasts, no gameplay admission.
export function reviewBoarding(doc,options={}){
 const study=ferryBoardingStudy(doc,options);if(!study.ok)return study;
 let checked=0;for(const lod of ['near','mid']){const m=buildMarine('ferry',lod);for(let i=0;i<=240;i++){const f=auditFerryFootClearance(study,m,i/240);checked++;if(!f.ok||!f.clear)return {ok:false,reason:f.reason||'sole support/clearance failed',lod,phase:i/240,checked};}}
 return {ok:true,checked,study};
}

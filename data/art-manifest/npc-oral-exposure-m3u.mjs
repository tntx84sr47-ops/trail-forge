// M3u: front-view isolated oral-part visibility against posed facial shell.
// Other oral parts do not occlude the measured part; no shaded render.
export function oralExposure(head,parts,fit,rotateJaw,oralPose,eyeVisibility,weights=[0,.5,1],resolution=32){
 const rows=[];for(const w of weights){const posed=oralPose(parts,fit,rotateJaw,w);let cells=0,visible=0,tongue=0,partCount=0;for(const p of posed){const x=eyeVisibility(head,p,[0,0,w],{resolution});cells+=x.covered;visible+=x.visible;partCount+=+(x.visible>0);if(p.kind==='tongue')tongue=x.visible;}rows.push({w,cells,visible,partCount,tongue});}return rows;
}

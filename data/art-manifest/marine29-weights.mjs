// Candidate only: remove torso influence from lower trouser vertices and fade into existing weights near the knee.
// No edit to shared hero asset; character ART must review standing/walking/running before adoption.
export function marine29TrouserWeights({position,joints,weights,material,skin,doc}){
 if(material!==0||position[1]>=.55||Math.abs(position[0])<.02)return null;
 const side=position[0]>0?'L':'R',knee=skin.joints.findIndex(i=>doc.nodes[i].name==='knee.'+side),ankle=skin.joints.findIndex(i=>doc.nodes[i].name==='ankle.'+side);
 if(knee<0||ankle<0)throw Error('missing leg joint');
 const t=Math.max(0,Math.min(1,(.55-position[1])/.18)),blend=t*t*(3-2*t),a=Math.max(0,Math.min(1,(.21-position[1])/.12)),sum=new Map();
 for(let i=0;i<4;i++)if(weights[i])sum.set(joints[i],(sum.get(joints[i])??0)+weights[i]*(1-blend));
 sum.set(knee,(sum.get(knee)??0)+blend*(1-a));sum.set(ankle,(sum.get(ankle)??0)+blend*a);
 const best=[...sum].filter(x=>x[1]>1e-12).sort((a,b)=>b[1]-a[1]).slice(0,4),n=best.reduce((s,x)=>s+x[1],0);while(best.length<4)best.push([knee,0]);return {joints:best.map(x=>x[0]),weights:best.map(x=>x[1]/n)};
}

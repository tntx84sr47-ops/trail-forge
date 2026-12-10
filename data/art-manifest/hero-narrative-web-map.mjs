// Web review adapter for the observed hero-adult rig, not a production animation layer.
// Source L/R are names, not anatomical labels: portable L=+X, web glove-l=-X.
export const WEB_HERO_NARRATIVE_MAP=Object.freeze({
 neck:"head",
 "shoulder.L":"shoulderPositiveX","shoulder.R":"shoulderNegativeX",
 "elbow.L":"elbowPositiveX","elbow.R":"elbowNegativeX"
});
const I=[0,0,0,1];
function norm(q){
 if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))throw TypeError("invalid quaternion");
 const n=Math.hypot(...q);if(n<1e-10)throw RangeError("zero quaternion");return q.map(x=>x/n);
}
function mul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];}
function inv(q){return [-q[0],-q[1],-q[2],q[3]];}
export function discoverWebReviewAnchors(root){
 const get=n=>root.getObjectByName(n);
 const head=get("gear-hat")?.parent,neg=get("gear-glove-l")?.parent,pos=get("gear-glove-r")?.parent,torso=get("gear-vest")?.parent;
 if(!head||!neg||!pos||!torso||head.parent!==torso||neg.parent?.parent!==torso||pos.parent?.parent!==torso||!(neg.parent.position.x<0&&pos.parent.position.x>0)||!(neg.position.y<0&&pos.position.y<0))throw Error("unrecognized hero review hierarchy");
 const anchors={head,shoulderPositiveX:pos.parent,shoulderNegativeX:neg.parent,elbowPositiveX:pos,elbowNegativeX:neg};
 if(new Set(Object.values(anchors)).size!==5)throw Error("duplicate anchor");
 return anchors;
}
// captured neutral animated baseline; basis maps source local vectors into target local coordinates.
// Identity basis is valid only after verification of equal neutral axes; never infer from names alone.
export function mapNarrativePose(pose,baseline,basis){
 const rotations={},omitted=[];
 for(const [name,value] of Object.entries(pose)){
  const dest=WEB_HERO_NARRATIVE_MAP[name];
  if(!dest){if(name==="wrist.L"||name==="wrist.R"){omitted.push(name);continue;}throw Error("unknown source joint "+name);}
  const b=norm(baseline[dest]),c=norm(basis[dest]),q=norm(value);
  rotations[dest]=norm(mul(b,mul(mul(c,q),inv(c))));
 }
 return {rotations,omitted};
}
// Caller supplies explicit booleans; unknown state fails closed. No authority over movement/contact.
export function reviewEligible(s){
 return !!s&&s.review===true&&s.standing===true&&s.contact===false&&s.heldTool===false&&s.mounted===false&&s.combat===false&&s.locomotion===false&&s.otherOverlay===false;
}
export function identityReviewBasis(){
 return Object.fromEntries(Object.values(WEB_HERO_NARRATIVE_MAP).map(name=>[name,I.slice()]));
}

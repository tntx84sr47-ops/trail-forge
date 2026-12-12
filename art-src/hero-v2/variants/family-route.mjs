// H14 opt-in family routing candidate; no gameplay, storage, networking or Three.js writes.
// Pass the already decoded/sanitized v1 appearance, not raw wire text.
const catalog=Object.freeze({"adult-male":"hero-g1-adult-male","adult-female":"hero-g1-adult-female","child":"hero-g1-child","toddler":"hero-g1-toddler"});
const rootFactors=Object.freeze([1,0.78,0.55]);
export function resolveFamilyVariant(flag, context) {
  if (flag !== "family" || !context || context.characterId !== "hero" || !["local","preview","remote"].includes(context.scope)) return null;
  const a=context.appearance;
  let body, gender;
  if (a == null) {
    if (context.scope !== "local" || a === null || !["male","female"].includes(context.legacyLook?.gender)) return null;
    body=0; gender=context.legacyLook.gender;
  } else {
    if (a.v!==1 || !Number.isInteger(a.body) || a.body<0 || a.body>2 || !Number.isInteger(a.face) || a.face<0 || a.face>5) return null;
    body=a.body; gender=a.face>=3?"female":"male";
  }
  const key=body===2?"toddler":body===1?"child":`adult-${gender}`;
  return {key,name:catalog[key],rig:"mpfb-game-engine-53-v1",legacyRootFactor:rootFactors[body]};
}
export function legacyBodyFactors(look) {
  if (!look || !["male","female"].includes(look.gender) || !Number.isFinite(look.height) || look.height<0 || look.height>1 || !Number.isFinite(look.build) || look.build<0 || look.build>1) return null;
  const h=(.93+(1.07-.93)*look.height)*(look.gender==="female"?.95:1);
  const w=.94+(1.1-.94)*look.build;
  return [w,h,w];
}
export function neutralScalePlan(root,body,expectedRootFactor,expectedBodyFactors) {
  const valid=v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isFinite(x)&&x>0);
  if(!valid(root)||!valid(body)||!valid(expectedBodyFactors)||!Number.isFinite(expectedRootFactor)||expectedRootFactor<=0)return null;
  const near=(a,b)=>Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(b));
  if(!root.every(x=>near(x,expectedRootFactor))||!body.every((x,i)=>near(x,expectedBodyFactors[i])))return null;
  // Preserve the game root scale: riderLift and remote snapshots read it.
  // Cancel only the existing visual body scale and root's uniform factor, so
  // world-space body basis is 1:1 before H10 adopts the actual joint offsets.
  // Caller must verify no scaled ancestor, reset pose/grounding on transition,
  // and never activate this candidate for mounted or carried gameplay.
  const local=1/expectedRootFactor;
  return {root:[...root],body:[local,local,local],restoreRoot:[...root],restoreBody:[...body]};
}
export function familyActivationAllowed(scope, state) {
  if(scope==="preview")return true;
  if(scope!=="local"&&scope!=="remote")return false;
  // Mount only at a known stable idle point after the owning caller has
  // confirmed non-mounted / non-carried state and reset pose/foot history.
  return state?.mounted===false&&state?.carried===false&&state?.animation==="idle"&&state?.poseReset===true;
}

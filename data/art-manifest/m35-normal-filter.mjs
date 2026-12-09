// M3.5 V7: bounded normal-variance specular filtering reference, not a shader.
// Mean length of averaged UNIT normals is a proxy for unresolved angular variance.
// Use the same roughness convention as GGX (alpha = perceptual roughness squared).
// This heuristic is deliberately opt-in; it is not a measured Metal improvement.
export function filterNormalRoughness(meanNormal, roughness, strength=1){
 if(!Array.isArray(meanNormal)||meanNormal.length!==3||!meanNormal.every(Number.isFinite)||
    !Number.isFinite(roughness)||roughness<0||roughness>1||
    !Number.isFinite(strength)||strength<0||strength>1)throw Error("invalid normal filter input");
 const length=Math.hypot(...meanNormal);
 // RGB8 quantization can make the mean length deviate slightly from one.
 const variance=Math.max(0,Math.min(1,1-length-.008));
 const added=Math.min(.25,variance*strength);
 const filtered=Math.min(1,roughness**4+added)**.25;
 return {normal:length>1e-8?meanNormal.map(x=>x/length):[0,0,1],
         roughness:filtered,variance,addedAlphaSquared:added};
}

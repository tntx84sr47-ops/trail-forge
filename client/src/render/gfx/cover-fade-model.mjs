// Render-only cover fade; no gameplay/terrain changes.
function fadeAlpha(distance,start,end){
 if(![distance,start,end].every(Number.isFinite)||start<0||end<=start)return 1;
 const t=Math.max(0,Math.min(1,(distance-start)/(end-start)));
 return 1-t*t*(3-2*t);
}
function patchVegetationFade(vertex,fragment,start,end){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>1000)return null;
 const common="#include <common>",vAnchor="#include <fog_vertex>",fAnchor="#include <color_fragment>";
 const once=(s,k)=>s.indexOf(k)>=0&&s.indexOf(k)===s.lastIndexOf(k);
 if(typeof vertex!=="string"||typeof fragment!=="string"||!once(vertex,common)||!once(fragment,common)||!once(vertex,vAnchor)||!once(fragment,fAnchor)||vertex.includes("vTfCoverDelta")||fragment.includes("vTfCoverDelta"))return null;
 const decl="\nvarying vec2 vTfCoverDelta;\n";
 const v=vertex.replace(common,common+decl).replace(vAnchor,`vec4 tfCoverPos = vec4(transformed, 1.0);
#ifdef USE_BATCHING
tfCoverPos = batchingMatrix * tfCoverPos;
#endif
#ifdef USE_INSTANCING
tfCoverPos = instanceMatrix * tfCoverPos;
#endif
vTfCoverDelta = (modelMatrix * tfCoverPos).xz - cameraPosition.xz;
${vAnchor}`);
 const f=fragment.replace(common,common+decl).replace(fAnchor,`${fAnchor}
{
  float tfCoverD = length(vTfCoverDelta);
  if (tfCoverD >= ${end.toFixed(3)}) discard;
  if (tfCoverD > ${start.toFixed(3)}) {
    float tfCoverA = 1.0 - smoothstep(${start.toFixed(3)}, ${end.toFixed(3)}, tfCoverD);
    float tfCoverNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (tfCoverNoise >= tfCoverA) discard;
  }
}`);
 return {vertexShader:v,fragmentShader:f};
}
function testFade(){
 let checks=0;const ok=(x,m)=>{if(!x)throw Error(m);checks++};
 for(const [start,end,cull] of [[125,150,170],[145,170,190]]){
 let prev=1;
 for(let i=0;i<=cull*4;i++){const d=i/4,a=fadeAlpha(d,start,end);ok(a>=0&&a<=1&&a<=prev+1e-12,"bounded monotonic");prev=a;if(d<=start)ok(a===1,"near");if(d>=end)ok(a===0,"far");}
 ok(end<=cull-20,"cull margin");
 for(let seed=0;seed<100;seed++){const d=end+(seed%21);ok(fadeAlpha(d,start,end)===0,"fully gone");}
 }
 const v="#include <common>\nvoid main(){vec3 transformed=vec3(0.0); #include <fog_vertex> }";
 const f="#include <common>\nvoid main(){ #include <color_fragment> if (tfAim.w > .5) discard; }";
 const q=patchVegetationFade(v,f,125,150);
 ok(q&&q.vertexShader.includes("instanceMatrix * tfCoverPos")&&q.vertexShader.includes("cameraPosition.xz"),"world horizontal distance");
 ok(q.fragmentShader.includes("tfAim.w")&&q.fragmentShader.includes("150.000"),"aim retained");
 ok(q.vertexShader.includes("#include <fog_vertex>"),"fog retained");
 ok(patchVegetationFade(q.vertexShader,q.fragmentShader,125,150)===null,"duplicate rejected");
 ok(patchVegetationFade(v,f,150,125)===null,"invalid");
 ok(patchVegetationFade(v,f.replace("#include <color_fragment>",""),125,150)===null,"missing anchor");
 ok(patchVegetationFade(v,f+f,125,150)===null,"ambiguous anchor");
 return {checks};
}
export {fadeAlpha,patchVegetationFade,testFade};

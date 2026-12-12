// Read-only, OFFLINE G1 bind-pose measurement. Not a runtime mount hook.
// Caller must pin asset, skeleton, mesh and verify correct physical-side binding.
export function measureG1FootBox(T,mesh,indices,legacyFoot){
  if(!mesh?.isSkinnedMesh||!legacyFoot||!indices?.length)throw Error('missing foot calibration input');
  const v=new T.Vector3(),mn=new T.Vector3(Infinity,Infinity,Infinity),mx=new T.Vector3(-Infinity,-Infinity,-Infinity);
  const inv=legacyFoot.matrixWorld.clone().invert();
  for(const i of indices){
    if(!Number.isInteger(i)||i<0||i>=mesh.geometry.attributes.position.count)throw Error('bad skin index');
    mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
    if(!Number.isFinite(v.x+v.y+v.z))throw Error('nonfinite skin position');
    mn.min(v);mx.max(v);
  }
  const result=[Math.max(Math.abs(mn.x),Math.abs(mx.x)),mn.y,mn.z,mx.z];
  if(!result.every(Number.isFinite)||result[0]<=0||result[1]>=0||result[2]>=result[3])throw Error('invalid foot box');
  return result;
}

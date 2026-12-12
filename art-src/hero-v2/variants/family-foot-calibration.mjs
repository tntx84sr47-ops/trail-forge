// H14 read-only asset-specific inputs for the existing H10/H11 grounding owner.
export function familyFootCalibration(receipt, request) {
  // Offline calibration only: a future shoe mesh invalidates bare-skin contact.
  if(!request||request.rig!=="mpfb-game-engine-53-v1"||request.surface!=="bare-skin"||request.axes!=="legacy-rest-ankle"||request.mapping!=="physical-side"||request.unitWorldBodyBasis!==true)return null;
  const rec=receipt?.records?.find(x=>x.id===request.id&&x.blob===request.gitBlob);
  if(!rec)return null;
  const side=(x)=>{
    const s=rec.sides[x];
    const box=s.soleBoxRestAnkleAxesM;
    const lengths=[s.upperLengthM,s.lowerLengthM];
    if(box.length!==4||!box.every(Number.isFinite)||box[0]<=0||box[1]>=0||box[2]>=box[3]||lengths.some(v=>!Number.isFinite(v)||v<=0))return null;
    return {soleBox:[...box],segmentLengths:lengths,restOffsets:[ [...s.upperVector],[...s.lowerVector] ],verticalOnlyLength:s.verticalOnlyM};
  };
  const left=side("r"),right=side("l");
  if(!left||!right)return null;
  return {id:rec.id,gitBlob:rec.blob,left,right,scope:"offline-candidate-not-contact-approved"};
}

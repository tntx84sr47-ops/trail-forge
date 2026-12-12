import {readFileSync} from 'node:fs';
import {familyFootCalibration} from './family-foot-calibration.mjs';
const receipt=JSON.parse(readFileSync(new URL('./family-foot-receipt.json',import.meta.url),'utf8'));
let checks=0; const ok=v=>{checks++;if(!v)throw Error('check '+checks)};
for(const rec of receipt.records){
 const q={id:rec.id,gitBlob:rec.blob,rig:'mpfb-game-engine-53-v1',surface:'bare-skin',axes:'legacy-rest-ankle',mapping:'physical-side',unitWorldBodyBasis:true};
 const before=JSON.stringify(receipt),c=familyFootCalibration(receipt,q);
 ok(!!c);ok(JSON.stringify(c.left.soleBox)===JSON.stringify(rec.sides.r.soleBoxRestAnkleAxesM));ok(JSON.stringify(c.right.soleBox)===JSON.stringify(rec.sides.l.soleBoxRestAnkleAxesM));ok(c.left.segmentLengths.reduce((a,b)=>a+b,0)>c.left.verticalOnlyLength);ok(c.right.segmentLengths.reduce((a,b)=>a+b,0)>c.right.verticalOnlyLength);c.left.soleBox[0]=99;ok(JSON.stringify(receipt)===before);
 for(const patch of [{gitBlob:'wrong'},{id:'unknown'},{surface:'boots'},{rig:'legacy-dummy-12-v1'},{mapping:'name-only'},{axes:'bone-local'},{unitWorldBodyBasis:false},{unitWorldBodyBasis:undefined}])ok(familyFootCalibration(receipt,{...q,...patch})===null);
}
console.log('H14 family foot calibration:',checks,'checks passed');

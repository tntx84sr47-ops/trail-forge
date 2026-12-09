// Portable shoulder reference and contact diagnostics; never deploy the preview as a second hero.
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {buildLimbEquipment} from './m36-portable-limbs.mjs';
import {applyShoulderFinish} from './m36-shoulder-finish.mjs';
import {maskCoveredBody} from './m36-preview-body-mask.mjs';
import {auditKitContacts,contactSelfTest} from './m36-kit-contact-audit.mjs';
const args=process.argv.slice(2),finished=args.includes('--finished'),layered=finished||args.includes('--layered'),[input,out]=args.filter(x=>!x.startsWith('--'));
if(!input)throw Error('pass pinned portable hero body glTF path');
const base=JSON.parse(readFileSync(input,'utf8'));
contactSelfTest();
for(const family of ['quilt','lamellar','composite'])for(const lod of ['near','mid']){
 let doc=buildEquipment(base,family,lod,'core-fit').doc;const overlays=[];
 for(const slot of ['gloves','bracers','greaves','boots','shoulders',...(layered?['shoulderLames','shoulderTrim']:[]),...(finished?['shoulderStraps']:[])]){const r=buildLimbEquipment(doc,slot,'seam-fit');overlays.push(r);doc=r.doc;}
 const maskedBase=maskCoveredBody(doc,overlays).doc,finish=finished?applyShoulderFinish(maskedBase):null,masked=finish?finish.doc:maskedBase,frames=family==='lamellar'&&lod==='mid'?9:3;
 const external=auditKitContacts(masked,frames,overlays),internal=auditKitContacts(masked,3,overlays,'internal');
 if([...external.pairs,...internal.pairs].some(p=>/shoulder/i.test(p.pair)))throw Error('shoulder contact regression');
 console.log(JSON.stringify({family,lod,finish:finish?.audit,geometry:overlays.filter(x=>/^shoulder/.test(x.audit.slot)).map(x=>x.audit),external,internal}));
 if(out&&family==='lamellar'&&lod==='mid')writeFileSync(out,JSON.stringify(masked)+'\n',{flag:'wx'});
}

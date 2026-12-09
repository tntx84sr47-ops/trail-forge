// Reproduce source-classified contact comparison; optional output is experimental seam-fit preview.
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {buildLimbEquipment} from './m36-portable-limbs.mjs';
import {maskCoveredBody,restoreCoveredBody} from './m36-preview-body-mask.mjs';
import {auditKitContacts,contactSelfTest} from './m36-kit-contact-audit.mjs';
const [input,out]=process.argv.slice(2);
if(!input)throw Error('pass pinned portable hero body glTF path');
const base=JSON.parse(readFileSync(input,'utf8'));
contactSelfTest();
const results=[];
for(const profile of ['short-cuff','seam-fit']){
 let doc=buildEquipment(base,'lamellar','mid','core-fit').doc;const overlays=[];
 for(const slot of ['gloves','bracers','greaves','boots']){const r=buildLimbEquipment(doc,slot,profile);overlays.push(r);doc=r.doc;}
 const masked=maskCoveredBody(doc,overlays);
 if(JSON.stringify(restoreCoveredBody(masked.doc).meshes[0])!==JSON.stringify(doc.meshes[0]))throw Error('restore mismatch');
 for(const frames of [3,9]){const r=auditKitContacts(masked.doc,frames,overlays),total=r.clips.reduce((s,x)=>s+x.contacts,0),inherited=r.pairs.reduce((s,x)=>s+x.inherited,0),novel=r.pairs.reduce((s,x)=>s+x.novel,0),unclassified=r.pairs.reduce((s,x)=>s+x.unclassified,0);if(total!==inherited+novel+unclassified)throw Error('classification sum');results.push({profile,frames,total,inherited,novel,unclassified});}
 if(out&&profile==='seam-fit')writeFileSync(out,JSON.stringify(masked.doc)+'\n',{flag:'wx'});
}
console.log(JSON.stringify(results,null,2));
for(const frames of [3,9]){const [a,b]=results.filter(r=>r.frames===frames);if(b.total>=a.total||b.novel>=a.novel)throw Error('seam-fit contact regression');}

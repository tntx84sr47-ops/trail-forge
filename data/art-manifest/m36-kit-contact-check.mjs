// Reproduce baseline, masked and refined kit contact counts from the pinned body.
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {buildLimbEquipment} from './m36-portable-limbs.mjs';
import {maskCoveredBody} from './m36-preview-body-mask.mjs';
import {auditKitContacts,contactSelfTest} from './m36-kit-contact-audit.mjs';
const [input,out]=process.argv.slice(2);
if(!input)throw Error('pass portable hero body glTF path');
const base=JSON.parse(readFileSync(input,'utf8'));
const count=r=>r.clips.reduce((s,x)=>s+x.contacts,0);
function kit(profile,mask,fit='legacy'){let doc=buildEquipment(base,'lamellar','mid',fit).doc;const overlays=[];for(const slot of ['gloves','bracers','greaves','boots']){const r=buildLimbEquipment(doc,slot,profile);doc=r.doc;overlays.push(r);}return mask?maskCoveredBody(doc,overlays).doc:doc;}
const selfTests=contactSelfTest();
const baseline=auditKitContacts(kit('original',false),3),masked=auditKitContacts(kit('original',true),3),refinedDoc=kit('short-cuff',true),refined=auditKitContacts(refinedDoc,3);
const coreDoc=kit('short-cuff',true,'core-fit'),core=auditKitContacts(coreDoc,3);
console.log(JSON.stringify({selfTests,baseline:count(baseline),masked:count(masked),refined:count(refined),coreFit:count(core),details:core},null,2));
if(count(core)>=count(refined))throw Error('core-fit regression');
if(count(refined)>=count(masked)||count(masked)>=count(baseline))throw Error('contact reduction regression');
if(out)writeFileSync(out,JSON.stringify(coreDoc)+'\n',{flag:'wx'});

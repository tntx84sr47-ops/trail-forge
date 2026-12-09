// Portable shoulder reference and contact diagnostics; never deploy the preview as a second hero.
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {buildLimbEquipment} from './m36-portable-limbs.mjs';
import {articulateShoulders} from './m36-shoulder-articulation.mjs';
import {buildShoulderBuckles} from './m36-shoulder-buckles.mjs';
import {buildShoulderLinks} from './m36-shoulder-links.mjs';
import {buildShoulderRivets} from './m36-shoulder-rivets.mjs';
import {applyShoulderFinish} from './m36-shoulder-finish.mjs';
import {maskCoveredBody} from './m36-preview-body-mask.mjs';
import {auditKitContacts,contactSelfTest} from './m36-kit-contact-audit.mjs';
const args=process.argv.slice(2),articulated=args.includes('--articulated'),buckled=articulated||args.includes('--buckled'),linked=buckled||args.includes('--linked'),riveted=linked||args.includes('--riveted'),finished=riveted||args.includes('--finished'),layered=finished||args.includes('--layered'),[input,out]=args.filter(x=>!x.startsWith('--'));
if(!input)throw Error('pass pinned portable hero body glTF path');
const base=JSON.parse(readFileSync(input,'utf8'));
contactSelfTest();
for(const family of ['quilt','lamellar','composite'])for(const lod of ['near','mid']){
 let doc=buildEquipment(base,family,lod,'core-fit').doc;const overlays=[];
 for(const slot of ['gloves','bracers','greaves','boots','shoulders',...(layered?['shoulderLames','shoulderTrim']:[]),...(finished?['shoulderStraps']:[])]){const r=buildLimbEquipment(doc,slot,'seam-fit');overlays.push(r);doc=r.doc;}
 if(riveted){const r=buildShoulderRivets(doc);overlays.push(r);doc=r.doc;}
 if(linked){const r=buildShoulderLinks(doc);overlays.push(r);doc=r.doc;}
 if(buckled){const r=buildShoulderBuckles(doc);overlays.push(r);doc=r.doc;}
 const maskedBase=maskCoveredBody(doc,overlays).doc,finish=finished?applyShoulderFinish(maskedBase):null,finishedDoc=finish?finish.doc:maskedBase,art=articulated?articulateShoulders(finishedDoc):null,masked=art?art.doc:finishedDoc,frames=family==='lamellar'&&lod==='mid'?(articulated?17:9):3;
 const external=auditKitContacts(masked,frames,overlays),internal=auditKitContacts(masked,articulated&&family==='lamellar'&&lod==='mid'?9:3,overlays,'internal');
 if([...external.pairs,...internal.pairs].some(p=>/shoulder/i.test(p.pair)&&!(riveted&&p.pair.includes('shoulderRivets'))&&!(linked&&p.pair.includes('shoulderLinks'))&&!(buckled&&p.pair.includes('shoulderBuckles'))))throw Error('shoulder contact regression');
 if(riveted&&(external.rivetFrames.some(f=>f.unexpected||f.seated!==12)||internal.rivetFrames.some(f=>f.unexpected)))throw Error('rivet contact regression');
 if(linked&&(external.linkFrames.some(f=>f.unexpected||f.seated!==8)||internal.linkFrames.some(f=>f.unexpected)))throw Error('link contact regression');
 if(buckled&&(external.buckleFrames.some(f=>f.unexpected||f.seated!==4)||internal.buckleFrames.some(f=>f.unexpected||f.tongues!==4)))throw Error('buckle contact regression');
 console.log(JSON.stringify({family,lod,finish:finish?.audit,articulation:art?.audit,geometry:overlays.filter(x=>/^shoulder/.test(x.audit.slot)).map(x=>x.audit),external,internal}));
 if(out&&family==='lamellar'&&lod==='mid')writeFileSync(out,JSON.stringify(masked)+'\n',{flag:'wx'});
}

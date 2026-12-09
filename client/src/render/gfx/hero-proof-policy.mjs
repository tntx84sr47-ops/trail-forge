/** One definition of labels and eligibility for the matched hero lab.
 * Combined compares the same authored geometry, not the legacy hero. */
export const proofKinds=['skin','hair','eyes','brows','lower','body','idle','combined','waist','neck','shoulders','textiles','construction','folds','boots','proportions','neckNormals'];
export const proofLabels={
 skin:['ATLAS OFF','ATLAS ON'],hair:['ORIGINAL HAIR','REGIONAL HAIR'],eyes:['ORIGINAL EYES','OPTICAL EYES'],
 brows:['BROWS OFF','BROWS ON'],lower:['LOWER FACE OFF','LOWER FACE ON'],body:['BODY LIFE OFF','BODY LIFE ON'],
 idle:['IDLE OFF','IDLE ON'],combined:['AUTHORED BASELINE','ALL ART LAYERS'],waist:['ORIGINAL WAIST','FITTED WAIST'],neck:['ORIGINAL NECK','MATCHED NECK'],shoulders:['ORIGINAL SHOULDERS','ROUNDED SHOULDERS'],textiles:['ORIGINAL FABRIC','WOVEN FABRIC'],construction:['PLAIN GARMENT','CONSTRUCTION DETAILS'],folds:['STATIC FOLDS','JOINT-DRIVEN FOLDS'],boots:['ORIGINAL BOOTS','LEATHER BOOTS'],proportions:['SCALED ADULT BODY','AGE-SHAPED BODY'],neckNormals:['BRIDGE NORMALS','MATCHED EDGE NORMALS']
};
export function proofBlocker(kind,s){
 if(!proofKinds.includes(kind))return 'Unknown proof';
 if((kind==='skin'||kind==='combined'||s.atlasOn)&&s.atlasStatus!=='ready')return 'Atlas '+s.atlasStatus;
 if(kind==='combined'&&s.connected)return 'Choose segmented outfit for all-layer proof';
 if(kind==='combined'&&s.neckReady===false)return 'Neck opening outside bridge bounds';
 if(kind==='proportions'&&(s.connected||Math.abs((s.visualAge??14)-25)<.1))return 'Choose segmented outfit and a non-neutral age';
 if(kind==='folds'&&(s.connected||(s.foldAmount??1)<.15))return 'Choose segmented outfit and freeze a bent joint';
 if(kind==='construction'&&s.connected)return 'Choose segmented outfit';
 if(kind==='textiles'&&s.connected)return 'Choose segmented outfit';
 if(kind==='shoulders'&&(s.connected||s.fitted===false))return 'Choose fitted segmented outfit';
 if((kind==='neck'||kind==='neckNormals')&&s.neckReady===false)return 'Neck opening outside bridge bounds';
 if(kind==='waist'&&s.connected)return 'Choose segmented outfit';
 if(kind==='hair'&&!s.surface)return 'Enable Surface: new';
 if(kind==='idle'&&(!s.idleEligible||s.idleGate<=.1||s.grip!==0))return 'Play Idle course with open grip for at least 2s';
 return null;
}
export function proofView(kind,previous){
 return kind==='neckNormals'?1:kind==='proportions'?0:kind==='boots'?4:kind==='idle'?0:(kind==='body'||kind==='waist'||kind==='neck'||kind==='shoulders'||kind==='textiles'||kind==='construction'||kind==='folds')?3:kind==='combined'?(previous===1?1:0):1;
}
export function splitViewport(width,height){
 const w=Math.max(2,Math.floor(width)),h=Math.max(1,Math.floor(height)),half=Math.floor(w/2);
 return {half,h,rightX:w-half,aspect:half/h};
}

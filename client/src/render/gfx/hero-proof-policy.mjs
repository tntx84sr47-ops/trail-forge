/** One definition of labels and eligibility for the matched hero lab.
 * Combined compares the same authored geometry, not the legacy hero. */
export const proofKinds=['skin','hair','eyes','brows','lower','body','idle','combined','waist','neck','shoulders','textiles','construction','folds','boots','proportions','neckNormals','neckColor','shoulderAnchor','shirtPattern','trouserFit','handFinish','bootFinish','trouserDQS','cuffFit','handTopology','neckShape','clavicle','posture','fullCandidate','upperGarment','upperFinish','upperCuffs','neckRoot'];
export const proofLabels={
 skin:['ATLAS OFF','ATLAS ON'],hair:['ORIGINAL HAIR','REGIONAL HAIR'],eyes:['ORIGINAL EYES','OPTICAL EYES'],
 brows:['BROWS OFF','BROWS ON'],lower:['LOWER FACE OFF','LOWER FACE ON'],body:['BODY LIFE OFF','BODY LIFE ON'],
 idle:['IDLE OFF','IDLE ON'],combined:['AUTHORED BASELINE','SEGMENTED ART LAYERS'],fullCandidate:['AUTHORED BASELINE','EXPERIMENTAL FULL CANDIDATE'],waist:['ORIGINAL WAIST','FITTED WAIST'],neck:['ORIGINAL NECK','MATCHED NECK'],shoulders:['ORIGINAL SHOULDERS','ROUNDED SHOULDERS'],textiles:['ORIGINAL FABRIC','WOVEN FABRIC'],construction:['PLAIN GARMENT','CONSTRUCTION DETAILS'],folds:['STATIC FOLDS','JOINT-DRIVEN FOLDS'],boots:['ORIGINAL BOOTS','LEATHER BOOTS'],proportions:['SCALED ADULT BODY','AGE-SHAPED BODY'],neckNormals:['BRIDGE NORMALS','MATCHED EDGE NORMALS'],neckColor:['AVERAGE SKIN TONE','BOUNDARY ALBEDO'],shoulderAnchor:['ROTATING SLEEVE CAP','ANCHORED SLEEVE CAP'],shirtPattern:['RELIEF ONLY','CONSTRUCTED PLACKET'],trouserFit:['SEPARATE PELVIS / LEGS','CONTINUOUS TROUSERS'],handFinish:['ORIGINAL HAND','ARTICULATED FINISH'],bootFinish:['FLAT LEATHER','LEATHER GRAIN'],trouserDQS:['LINEAR SKINNING','DUAL QUATERNION'],cuffFit:['UNTUCKED LEG','ANKLE FIT'],handTopology:['SEPARATE DIGIT SHELLS','CONNECTED HAND'],neckShape:['ORIGINAL BRIDGE','ANATOMICAL TAPER'],clavicle:['STATIC UPPER SHIRT','POSE-DRIVEN CLAVICLE'],posture:['STATIC TORSO CONTOUR','EFFORT-DRIVEN CONTOUR'],upperGarment:['SEGMENTED SHIRT AND SLEEVES','CONNECTED TAILORED SHIRT'],upperFinish:['FIRST CONNECTED SHIRT','REFINED CUT AND CONSTRUCTION'],upperCuffs:['ORIGINAL SLEEVE ENDS','REBUILT FOREARM AND CUFF'],neckRoot:['ORIGINAL NECK ROOT','REFITTED NECK ROOT']
};
export function proofBlocker(kind,s){
 if(!proofKinds.includes(kind))return 'Unknown proof';
 if((kind==='skin'||kind==='combined'||kind==='fullCandidate'||kind==='neckColor'||s.atlasOn)&&s.atlasStatus!=='ready')return 'Atlas '+s.atlasStatus;
 if((kind==='combined'||kind==='fullCandidate')&&s.connected)return 'Choose segmented outfit for all-layer proof';
 if((kind==='combined'||kind==='fullCandidate')&&s.neckReady===false)return 'Neck opening outside bridge bounds';
 if(kind==='cuffFit'&&(s.connected||s.trousersOn||s.bootsOn===false))return 'Choose segmented trousers and leather boots';
 if(kind==='bootFinish'&&s.bootsOn===false)return 'Choose leather boots';
 if((kind==='trouserFit'||kind==='trouserDQS')&&(s.connected||s.fitted===false))return 'Choose fitted segmented outfit';
 if(s.trousersOn&&['combined','waist','proportions','folds','textiles','construction'].includes(kind))return 'Choose segmented trousers for this proof';
 if(kind==='neckColor'&&s.edgeReady===false)return 'Boundary albedo unavailable';
 if((kind==='shoulderAnchor'||kind==='shirtPattern'||kind==='clavicle'||kind==='posture')&&(s.connected||s.fitted===false||s.rounded===false))return 'Choose rounded fitted segmented outfit';
 if(kind==='posture'&&s.postureAmount!==undefined&&Math.abs(s.postureAmount)<=.05)return 'Freeze a free pose with active torso contour';
 if(kind==='clavicle'&&s.claviclePotential!==undefined&&s.claviclePotential<=.005)return 'Freeze a raised or swinging shoulder';
 if(kind==='shirtPattern'&&(s.construction===false||s.patternReady===false))return 'Enable construction and verify pattern bindings';
 if(kind==='proportions'&&(s.connected||Math.abs((s.visualAge??14)-25)<.1))return 'Choose segmented outfit and a non-neutral age';
 if(kind==='folds'&&(s.connected||(s.foldAmount??1)<.15))return 'Choose segmented outfit and freeze a bent joint';
 if(kind==='construction'&&s.connected)return 'Choose segmented outfit';
 if(kind==='textiles'&&s.connected)return 'Choose segmented outfit';
 if(kind==='shoulders'&&(s.connected||s.fitted===false))return 'Choose fitted segmented outfit';
 if((kind==='neck'||kind==='neckNormals'||kind==='neckColor'||kind==='neckShape'||kind==='neckRoot')&&s.neckReady===false)return 'Neck opening outside bridge bounds';
 if((kind==='upperGarment'||kind==='upperFinish'||kind==='upperCuffs'||kind==='neckRoot')&&(s.connected||s.fitted===false||s.rounded===false))return 'Choose rounded fitted outfit';
 if(kind==='waist'&&s.connected)return 'Choose segmented outfit';
 if(kind==='hair'&&!s.surface)return 'Enable Surface: new';
 if(kind==='idle'&&(!s.idleEligible||s.idleGate<=.1||s.grip!==0))return 'Play Idle course with open grip for at least 2s';
 return null;
}
export function proofView(kind,previous){
 return kind==='trouserFit'||kind==='trouserDQS'?5:kind==='handFinish'||kind==='handTopology'?2:kind==='bootFinish'||kind==='cuffFit'?4:(kind==='neckNormals'||kind==='neckColor')?1:kind==='proportions'?0:kind==='boots'?4:kind==='idle'?0:(kind==='body'||kind==='waist'||kind==='neck'||kind==='shoulders'||kind==='textiles'||kind==='construction'||kind==='folds'||kind==='shoulderAnchor'||kind==='shirtPattern'||kind==='clavicle'||kind==='posture'||kind==='upperGarment'||kind==='upperFinish'||kind==='upperCuffs'||kind==='neckRoot')?3:(kind==='combined'||kind==='fullCandidate')?(previous===1?1:0):1;
}
export function splitViewport(width,height){
 const w=Math.max(2,Math.floor(width)),h=Math.max(1,Math.floor(height)),half=Math.floor(w/2);
 return {half,h,rightX:w-half,aspect:half/h};
}

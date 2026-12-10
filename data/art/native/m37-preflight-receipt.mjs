/** Strict validation of the existing WORLD and M3.7 headless test receipts.
 * Logs and fixtures are trusted local inputs, not signed hardware attestations. */
function uniqueMarker(log,key){
 if(typeof log!=='string')throw Error('Missing log');
 const matches=[];
 for(const line of log.split(/\r?\n/)){
  let j;try{j=JSON.parse(line.trim());}catch{continue;}
  if(j&&typeof j==='object'&&!Array.isArray(j)&&Object.hasOwn(j,key))matches.push(j);
 }
 if(matches.length!==1)throw Error('Expected exactly one '+key+' receipt');
 return matches[0];
}
export function checkGoldenReceipt(log,meta){
 const g=uniqueMarker(log,'golden_load'),spots=meta?.bench?.spots?.map(x=>x.name);
 if(g.golden_load!==true||g.mismatches!==0||g.stable!==true||g.n!==meta?.n||!Array.isArray(meta?.origin)||meta.origin.length!==2||!Array.isArray(g.origin)||g.origin.length!==2||!g.origin.every((x,i)=>Number.isFinite(x)&&x===meta.origin[i])||!Array.isArray(spots)||spots.length!==3||!Array.isArray(g.spots)||g.spots.length!==spots.length||!g.spots.every((x,i)=>x===spots[i]))throw Error('WORLD golden receipt mismatch');
 return g;
}
export function parityContract(fixture){
 if(fixture?.schema!==1||!Array.isArray(fixture.cases)||fixture.cases.length!==180||fixture.tolerance!==2e-5)throw Error('Unexpected M37 parity fixture contract');
 let components=0;
 for(const c of fixture.cases){
  if(!c?.expected||typeof c.expected!=='object'||Array.isArray(c.expected))throw Error('Invalid parity case');
  for(const v of Object.values(c.expected)){
   if(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))components+=3;
   else if(Number.isFinite(v))components++;
   else throw Error('Invalid expected parity value');
  }
 }
 if(components!==5040)throw Error('Unexpected parity component count');
 return {components,tolerance:fixture.tolerance};
}
export function checkNativeReceipt(log,contract){
 const n=uniqueMarker(log,'failures');
 if(contract?.components!==5040||contract.tolerance!==2e-5||n.suite!=='M37 native parity and restore'||n.failures!==0||!Number.isInteger(n.checks)||n.checks<=contract.components||!Number.isFinite(n.max_error)||n.max_error<0||n.max_error>contract.tolerance||n.scope!=='headless state only, no visual or Metal proof')throw Error('M37 native parity/restore receipt mismatch');
 return n;
}

/** Require an unambiguous stable Godot 4.5+ version before launching the pilot.
 * This is executable self-report, not binary authentication. Future major versions
 * and prereleases need a separately reviewed compatibility decision. */
export function checkGodotVersion(log){
 if(typeof log!=='string')throw Error('Missing Godot version output');
 const lines=log.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const versions=lines.filter(x=>/^\d+\.\d+(?:\.\d+)?\.[A-Za-z]/.test(x));
 if(versions.length!==1)throw Error('Expected exactly one Godot version line');
 const m=/^4\.(\d+)(?:\.(\d+))?\.stable(?:\.[A-Za-z0-9_-]+)*$/.exec(versions[0]);
 if(!m||!Number.isSafeInteger(Number(m[1]))||Number(m[1])<5||!Number.isSafeInteger(Number(m[2]??0)))throw Error('Godot 4.5+ stable (4.x) required');
 return {version:versions[0],major:4,minor:Number(m[1]),patch:Number(m[2]??0)};
}
/** Fatal script/resource/import errors can appear even with process exit 0. */
export function checkGodotLog(log){
 if(typeof log!=='string')throw Error('Missing Godot process log');
 if(/SCRIPT ERROR|Parse Error|Failed to load script|Failed (?:to load|loading) resource|Error loading resource|Failed to import/i.test(log))throw Error('Godot script/resource/import error; inspect raw log');
 return true;
}

/** Preserve actual subprocess termination details even when no engine log exists. */
export function godotProcessReceipt(result){
 const error=result.error?{code:String(result.error.code??'UNKNOWN'),message:String(result.error.message??result.error)}:null;
 const exitCode=result.status??null,signal=result.signal??null;
 const status=error&&['ENOENT','EACCES','ENOTDIR','ENOEXEC'].includes(error.code)?'BLOCKED':error||exitCode!==0||signal!==null?'REJECTED':'EXIT_OK';
 return {status,exitCode,signal,error};
}

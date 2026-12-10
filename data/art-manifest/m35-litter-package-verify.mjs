// Offline manifest verifier: Git SHA-1 blob identity, not a native integration test.
import {readFileSync} from "node:fs";
import {resolve,relative,isAbsolute,sep} from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
export function verifyPackage(root,manifest){
 const errors=[],seen=new Set();
 for(const entry of manifest.files){
 if(typeof entry.path!=="string"||seen.has(entry.path)||!/^[a-f0-9]{40}$/.test(entry.gitBlobSha)){errors.push("bad entry: "+entry.path);continue}
 seen.add(entry.path);
 const path=resolve(root,entry.path),rel=relative(root,path);
 if(isAbsolute(rel)||rel===".."||rel.startsWith(".."+sep)){errors.push("outside root: "+entry.path);continue}
 try{const bytes=readFileSync(path),sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if(bytes.length!==entry.bytes||sha!==entry.gitBlobSha)errors.push("changed: "+entry.path);
 }catch(e){errors.push("missing or unreadable: "+entry.path)}
 }
 for(const e of manifest.dependencyEdges??[])if(!seen.has(e.from)||!seen.has(e.to))errors.push("untracked dependency: "+e.to);
 return {checked:seen.size,errors,ok:errors.length===0};
}
const invoked=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(invoked){const root=resolve(process.argv[2]??"."),file=resolve(root,process.argv[3]??"docs/art/M35-LITTER-INTEGRATION-MANIFEST.json");const result=verifyPackage(root,JSON.parse(readFileSync(file,"utf8")));console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;}

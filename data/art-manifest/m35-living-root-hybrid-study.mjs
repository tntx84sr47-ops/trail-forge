// Matched V10.9-ART hybrid trial; rigid first, bounded drape only for relief/end failures.
import {studyTerrain,runLivingRootStudy} from "./m35-living-root-fit-study.mjs";
import {drapeLivingRoot} from "./m35-living-root-drape.mjs";
import {rootEndVertexIds} from "./m35-living-root-fit.mjs";
export function runLivingRootHybridStudy(){
 const rigid=runLivingRootStudy(),counts={},records=[],accepted=[];
 let independentEndChecks=0,violations=0,minDepth=Infinity,uniqueGeometryBytes=0;
 for(const {p,a} of rigid.results){
  if(a.accepted){records.push({id:p.id,mode:"rigid",triangles:a.triangles,minEndDepth:a.minEndDepth});continue;}
  if(!["relief","exposed_end"].includes(a.reason)){counts[a.reason]=(counts[a.reason]||0)+1;records.push({id:p.id,mode:"rejected",reason:a.reason});continue;}
  const d=drapeLivingRoot(p,studyTerrain);
  if(!d.accepted){counts[d.reason]=(counts[d.reason]||0)+1;records.push({id:p.id,mode:"rejected",reason:d.reason});continue;}
  for(const id of rootEndVertexIds(d.mesh)){
   const [x,y,z]=d.mesh.positions.slice(id*3,id*3+3),depth=studyTerrain(x+d.position[0],z+d.position[2]).height-y-d.position[1];
   independentEndChecks++;if(depth<.006-1e-12)violations++;minDepth=Math.min(minDepth,depth);
  }
  // Float32 positions/normals/tangents/UVs and uint16 indices; excludes resource overhead.
  const m=d.mesh;uniqueGeometryBytes+=4*(m.positions.length+m.normals.length+m.tangents.length+m.uv.length)+2*m.indices.length;
  accepted.push(d);records.push({id:p.id,mode:"draped",triangles:d.triangles,minEndDepth:d.minEndDepth,correction:d.maxDisplacement,stretch:d.worstStretch});
 }
 return {candidates:rigid.results.length,rigidAccepted:rigid.accepted,drapedAccepted:accepted.length,totalAccepted:rigid.accepted+accepted.length,remainingRejections:counts,independentEndChecks,violations,minDepth,maxCorrection:Math.max(...accepted.map(x=>x.maxDisplacement)),maxStretch:Math.max(...accepted.map(x=>x.worstStretch)),uniqueGeometryBytes,records};
}

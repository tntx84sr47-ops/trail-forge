// W2-09: static visual obstruction probe for the actual imported shrine scene.
// Standalone function, deliberately closure-free for Playwright page.evaluate.
// This is not physics, a general GLB validator, or navigation approval.
export function inspectShrinePassage({rootName, halfWidth=0.65, bottom=0.15, top=2.15, halfDepth=2.5, maxTriangles=150000}) {
  const tf=globalThis.window?.__tf, dg=globalThis.window?.__tfB1?.dg('flooded_shrine',tf?.state);
  if(!tf?.scene || !dg?.door || !dg?.boss) throw Error('Missing live QA scene / shrine');
  if(typeof rootName!=='string'||!rootName||![halfWidth,bottom,top,halfDepth,maxTriangles].every(Number.isFinite)||
     halfWidth<=0||halfDepth<=0||top<=bottom||!Number.isInteger(maxTriangles)||maxTriangles<1)throw Error('Invalid clearance contract');
  const roots=[]; tf.scene.traverse(o=>{if(o.name===rootName)roots.push(o);});
  if(roots.length!==1)throw Error('Expected exactly one candidate root, got '+roots.length);
  const root=roots[0]; for(let o=root;o;o=o.parent)if(!o.visible)throw Error('Candidate root hidden');
  root.updateWorldMatrix(true,true);
  const d=dg.door,b=dg.boss,L=Math.hypot(d.x-b.x,d.z-b.z),h=tf.game.heightAt(d.x,d.z);
  if(!Number.isFinite(L)||L<1||!Number.isFinite(h))throw Error('Invalid door frame');
  const fx=(d.x-b.x)/L,fz=(d.z-b.z)/L, cy=h+(bottom+top)/2;
  const ext=[halfWidth,(top-bottom)/2,halfDepth],eps=1e-7;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const axes=[[1,0,0],[0,1,0],[0,0,1]];
  // Exact separating-axis test for a triangle and axis-aligned box in door frame.
  function overlaps(a,b,c){
    const edges=[sub(b,a),sub(c,b),sub(a,c)];
    const n=cross(edges[0],edges[1]);
    if(dot(n,n)<1e-18)return false;
    const tests=[...axes,n,...edges.flatMap(e=>axes.map(v=>cross(e,v)))];
    for(const ax of tests){
      const len=Math.hypot(...ax);if(len<1e-10)continue;
      const v=ax.map(x=>x/len);
      const p=[dot(a,v),dot(b,v),dot(c,v)];
      const rad=ext.reduce((s,x,i)=>s+x*Math.abs(v[i]),0);
      if(Math.min(...p)>rad+eps||Math.max(...p)<-rad-eps)return false;
    }
    return true;
  }
  function apply(m,p,offset=0){
    const [x,y,z]=p;
    return [m[offset]*x+m[offset+4]*y+m[offset+8]*z+m[offset+12],
      m[offset+1]*x+m[offset+5]*y+m[offset+9]*z+m[offset+13],
      m[offset+2]*x+m[offset+6]*y+m[offset+10]*z+m[offset+14]];
  }
  const local=p=>[(p[0]-d.x)*fz-(p[2]-d.z)*fx,p[1]-cy,(p[0]-d.x)*fx+(p[2]-d.z)*fz];
  let triangles=0, hits=0, meshes=0, degenerate=0;const examples=[],byMesh=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    for(let p=o;p;p=p.parent)if(!p.visible)return;
    if(o.isSkinnedMesh||o.morphTargetInfluences?.some(v=>v!==0)||o.isBatchedMesh)throw Error('Unsupported non-static mesh '+o.name);
    const g=o.geometry,pos=g?.attributes?.position,idx=g?.index;
    if(!pos||pos.itemSize!==3)throw Error('Missing xyz position on '+o.name);
    const count=idx?.count??pos.count, first=g.drawRange?.start??0;
    const end=Math.min(count,first+(g.drawRange?.count??Infinity));
    if(!Number.isInteger(first)||first<0||first%3||!Number.isInteger(end)||end<first||end%3)throw Error('Non-triangle draw range '+o.name);
    const inst=o.isInstancedMesh?o.count:1;
    if(!Number.isInteger(inst)||inst<0)throw Error('Invalid instance count');
    if(triangles+(end-first)/3*inst>maxTriangles)throw Error('Clearance triangle budget exceeded');
    const w=o.matrixWorld?.elements;if(!w||w.length!==16||!Array.from(w).every(Number.isFinite))throw Error('Invalid world matrix');
    const im=o.isInstancedMesh?o.instanceMatrix?.array:null;
    if(o.isInstancedMesh&&(!im||im.length<16*inst))throw Error('Invalid instance matrix');
    let meshHits=0;meshes++;
    function point(j,k){
      const i=idx?idx.getX(j):j;
      if(!Number.isInteger(i)||i<0||i>=pos.count)throw Error('Index out of range '+o.name);
      let p=[pos.getX(i),pos.getY(i),pos.getZ(i)];
      if(im)p=apply(im,p,16*k);
      p=local(apply(w,p));
      if(!p.every(Number.isFinite))throw Error('Non-finite world vertex '+o.name);
      return p;
    }
    for(let k=0;k<inst;k++)for(let j=first;j<end;j+=3){
      const a=point(j,k),b=point(j+1,k),c=point(j+2,k);triangles++;
      const n=cross(sub(b,a),sub(c,a));if(dot(n,n)<1e-18){degenerate++;continue;}
      if(overlaps(a,b,c)){
        hits++;meshHits++;
        if(examples.length<24)examples.push({mesh:o.name||'(unnamed)',triangle:j/3,instance:k,local:[a,b,c].map(p=>p.map(x=>+x.toFixed(5)))});
      }
    }
    if(meshHits)byMesh.push({name:o.name||'(unnamed)',hits:meshHits});
  });
  if(!meshes||!triangles||triangles===degenerate)throw Error('No usable visible triangles');
  return {status:hits?'REVIEW_OBSTRUCTION':'CLEAR_SURFACES',rootName,door:{x:d.x,y:h,z:d.z},forward:[fx,fz],
    envelope:{width:2*halfWidth,bottom,top,depth:2*halfDepth},triangles,meshes,degenerate,hits,byMesh,examples,
    limitations:['Static visual triangles only; no physical collision or walking proof.',
      'Conservative flat terrain-height prism; check sloped floor and actual hero/camera envelopes separately.',
      'Surfaces only; a closed solid containing the entire prism may not intersect its boundary.',
      'Material cutouts, invisible shader fragments and per-material visibility are not interpreted.']};
}

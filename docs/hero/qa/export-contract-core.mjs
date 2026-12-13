function audit(g, c, tolerance=.001) {
  const issues=[], rows=[], world=new Map(), parents=new Map(), names=new Map();
  const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  const mul=(a,b)=>Array.from({length:16},(_,i)=>[0,1,2,3].reduce((s,k)=>s+a[k*4+i%4]*b[(i>>2)*4+k],0));
  const trs=n=>{
    if(n.matrix){if(n.matrix.length!==16||!n.matrix.every(Number.isFinite))throw Error('matrix');return n.matrix;}
    const t=n.translation??[0,0,0],q=n.rotation??[0,0,0,1],s=n.scale??[1,1,1];
    const len=Math.hypot(...q);
    if(t.length!==3||q.length!==4||s.length!==3||![...t,...q,...s].every(Number.isFinite)||Math.abs(len-1)>1e-4||s.some(x=>x<=0))throw Error('TRS');
    const [x,y,z,w]=q.map(v=>v/len),[sx,sy,sz]=s;
    return [(1-2*y*y-2*z*z)*sx,(2*x*y+2*w*z)*sx,(2*x*z-2*w*y)*sx,0,
      (2*x*y-2*w*z)*sy,(1-2*x*x-2*z*z)*sy,(2*y*z+2*w*x)*sy,0,
      (2*x*z+2*w*y)*sz,(2*y*z-2*w*x)*sz,(1-2*x*x-2*y*y)*sz,0,...t,1];
  };
  const walk=(i,p,M)=>{
    if(!Number.isInteger(i)||!g.nodes?.[i]||world.has(i))throw Error('invalid scene tree');
    const n=g.nodes[i],m=mul(M,trs(n));if(!m.every(Number.isFinite))throw Error('nonfinite world');
    world.set(i,m);parents.set(i,p);if(typeof n.name==='string')names.set(n.name,[...(names.get(n.name)??[]),i]);
    for(const child of n.children??[])walk(child,i,m);
  };
  if(c.contract!=='trail-frontier-hero-rig/1'||c.bones.length!==12||c.sockets.length!==10)throw Error('unexpected contract');
  for(const i of g.scenes?.[g.scene??0]?.nodes??[])walk(i,null,I);
  const expected=new Map(),ids=new Map();
  for(const b of c.bones){const p=b.parent?expected.get(b.parent):[0,0,0];if(!p)throw Error('contract order');expected.set(b.name,b.position.map((x,i)=>x+p[i]));}
  for(const b of c.sockets){const p=expected.get(b.bone);if(!p)throw Error('socket parent');expected.set(b.name,b.position.map((x,i)=>x+p[i]));}
  for(const [name,p] of expected){
    const a=names.get(name)??[];if(a.length!==1){issues.push('name-count:'+name+':'+a.length);continue;}
    const i=a[0];ids.set(name,i);const d=Math.hypot(...world.get(i).slice(12,15).map((x,j)=>x-p[j]));
    rows.push({name,distanceM:d});if(d>tolerance)issues.push('origin:'+name);
  }
  for(const b of c.bones){const i=ids.get(b.name);if(i===undefined)continue;
    if(b.parent&&parents.get(i)!==ids.get(b.parent))issues.push('parent:'+b.name);
    if(!b.parent)for(let p=parents.get(i);p!=null;p=parents.get(p))if(c.bones.some(x=>ids.get(x.name)===p))issues.push('root-parent:'+b.name);
  }
  for(const b of c.sockets){const i=ids.get(b.name);if(i!==undefined&&parents.get(i)!==ids.get(b.bone))issues.push('socket-parent:'+b.name);}
  const skins=new Set();for(const [i] of world){const n=g.nodes[i];if(n.mesh!==undefined&&n.skin!==undefined)skins.add(n.skin);}
  if(!skins.size)issues.push('no active skin');
  for(const i of skins){const j=g.skins?.[i]?.joints;if(!Array.isArray(j)||new Set(j).size!==j.length){issues.push('invalid skin:'+i);continue;}
    for(const b of c.bones)if(!j.includes(ids.get(b.name)))issues.push('skin-bone:'+i+':'+b.name);
  }
  return {issues,rows,maxDistanceM:Math.max(0,...rows.map(x=>x.distanceM)),skins:skins.size};
}
export { audit };

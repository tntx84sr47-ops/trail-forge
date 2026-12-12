export function vertices(obj) {
  const out = obj.split(/\r?\n/).filter(l => /^v\s/.test(l)).map(l => l.trim().split(/\s+/).slice(1).map(Number));
  if (!out.length || out.some(p => p.length !== 3 || !p.every(Number.isFinite))) throw Error('invalid OBJ positions');
  return out;
}
export function fitEyeProxy(base, proxy, binding) {
  if (base.length !== 19158 || base.some(p => p.length !== 3 || !p.every(Number.isFinite))) throw Error('requires complete hm08 source-order coordinates, including helpers');
  const original = vertices(proxy);
  const scales = [0,1,2].map(k => {
    const axis = 'xyz'[k];
    const m = binding.match(new RegExp('^'+axis+'_scale\\s+(\\d+)\\s+(\\d+)\\s+([\\d.]+)\\s*$', 'm'));
    if (!m || !base[+m[1]] || !base[+m[2]] || !(+m[3] > 0)) throw Error('invalid scale reference');
    const s = Math.abs(base[+m[1]][k]-base[+m[2]][k])/(+m[3]);
    if (!(s > 0) || !Number.isFinite(s)) throw Error('degenerate scale');
    return s;
  });
  const blocks = binding.split(/^verts 0\s*$/m);
  if (blocks.length !== 2 || !/^basemesh hm08\s*$/m.test(blocks[0])) throw Error('unsupported binding');
  const rows = blocks[1].split(/\r?\n/).map(l=>l.split('#')[0].trim()).filter(Boolean).map(l=>l.split(/\s+/).map(Number));
  if (rows.length !== original.length) throw Error('binding/vertex count mismatch');
  const validId = i => Number.isInteger(i) && i >= 0 && i < base.length;
  const fitted = rows.map(a => {
    if (!a.every(Number.isFinite)) throw Error('nonfinite binding');
    if (a.length === 1 && validId(a[0])) return base[a[0]].slice();
    if (a.length !== 9 || !a.slice(0,3).every(validId) || Math.abs(a[3]+a[4]+a[5]-1)>2e-5) throw Error('invalid weighted binding');
    return scales.map((s,k)=>a[3]*base[a[0]][k]+a[4]*base[a[1]][k]+a[5]*base[a[2]][k]+a[6+k]*s);
  });
  const faceRows = proxy.split(/\r?\n/).filter(l=>/^f\s/.test(l));
  let triangles=0, minArea=Infinity;
  const uvCount=proxy.split(/\r?\n/).filter(l=>/^vt\s/.test(l)).length;
  for (const line of faceRows) {
    const corners=line.trim().split(/\s+/).slice(1).map(s=>s.split('/').map(Number));
    if (corners.length<3 || corners.some(c=>c.length!==2 || !Number.isInteger(c[0]) || c[0]<1 || c[0]>fitted.length || !Number.isInteger(c[1]) || c[1]<1 || c[1]>uvCount)) throw Error('invalid face/UV index');
    const [a,...rest]=corners.map(c=>fitted[c[0]-1]);
    for(let j=0;j+1<rest.length;j++){
      const b=rest[j].map((x,k)=>x-a[k]), c=rest[j+1].map((x,k)=>x-a[k]);
      const area=Math.hypot(b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0])/2;
      if(!Number.isFinite(area)||area<=1e-12)throw Error('degenerate fitted triangle');
      minArea=Math.min(minArea,area);triangles++;
    }
  }
  let i=0;
  const obj=proxy.replace(/^v\s+[^\r\n]+/gm,()=> 'v '+fitted[i++].map(x=>x.toFixed(9)).join(' '));
  if(i!==fitted.length)throw Error('position rewrite count');
  const bounds=[0,1,2].map(k=>[Math.min(...fitted.map(p=>p[k])),Math.max(...fitted.map(p=>p[k]))]);
  return {obj,stats:{vertices:i,faces:faceRows.length,triangles,uvCount,minArea,scales,bounds,maxOriginalDelta:Math.max(...fitted.map((p,j)=>Math.hypot(...p.map((x,k)=>x-original[j][k]))))}};
}

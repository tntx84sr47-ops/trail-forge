// W2-09 offline masonry arch study. Separate from live dungeon layouts.
export function buildShrineArch({seed=913,lod=0}={}){
  if(!Number.isSafeInteger(seed)||![0,1].includes(lod))throw Error('Invalid arch options');
  const vertices=[],pieces=[];
  const hash=(n,s=0)=>{let h=Math.imul(n+seed,0x45d9f3b)^Math.imul(s+211,0x119de1f3);h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967295;};
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const normalized=a=>{const l=Math.hypot(...a);if(l<1e-10)throw Error('Degenerate face');return a.map(x=>x/l);};
  function tri(a,b,c,tint){
    const n=normalized(cross(sub(b,a),sub(c,a)));
    // Face-local physical UV, consistent winding and positive tangent handedness.
    const ref=Math.abs(n[1])>.95?[0,0,1]:[0,1,0];
    const tangent=normalized(cross(ref,n)),bitangent=cross(n,tangent);
    for(const p of [a,b,c])vertices.push({p,n,uv:[dot(p,tangent)/2,dot(p,bitangent)/2],t:[...tangent,1],c:tint});
  }
  function quad(a,b,c,d,t){tri(a,b,c,t);tri(a,c,d,t);}
  let serial=0;
  // Convex CCW polygon in XY, bevels are scaled rings (not boolean cut stone).
  function prism(name,poly,z0,z1,bevel,tone=1){
    const i=serial++,start=vertices.length/3;
    const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length,cy=poly.reduce((s,p)=>s+p[1],0)/poly.length;
    const tint=[tone*(.91+.13*hash(i,4)),tone*(.91+.11*hash(i,4)),tone*(.89+.11*hash(i,4))].map(x=>Math.min(1,x));
    const inset=p=>[cx+(p[0]-cx)*(1-bevel),cy+(p[1]-cy)*(1-bevel)];
    const b=Math.min(.045,(z1-z0)*.24);
    const rings=bevel>0?[[z0,true],[z0+b,false],[z1-b,false],[z1,true]]:[[z0,false],[z1,false]];
    const ring=rings.map(([z,ins])=>poly.map(p=>[...(ins?inset(p):p),z]));
    const lo=ring[0],hi=ring.at(-1);
    for(let j=1;j<poly.length-1;j++){tri(lo[0],lo[j+1],lo[j],tint);tri(hi[0],hi[j],hi[j+1],tint);}
    for(let k=0;k<ring.length-1;k++)for(let j=0;j<poly.length;j++){
      const next=(j+1)%poly.length;quad(ring[k][j],ring[k][next],ring[k+1][next],ring[k+1][j],tint);
    }
    pieces.push({name,firstTriangle:start,triangles:vertices.length/3-start});
  }
  function block(name,x0,y0,x1,y1,z0,z1,chip=.04,tone=1){
    const d=Math.min(chip,(x1-x0)*.23,(y1-y0)*.23);
    const p=lod===1?[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]:[
      [x0+d*(.7+hash(serial,1)*.3),y0],[x1-d,y0],[x1,y0+d*.65],[x1,y1-d*(.6+.4*hash(serial,2))],
      [x1-d*.7,y1],[x0+d,y1],[x0,y1-d*.8],[x0,y0+d]];
    prism(name,p,z0,z1,lod===1?0:.055,tone);
  }
  const spring=1.94,inner=1.12,outer=1.56;
  // Pilasters: base courses, irregular height courses, abacus and impost.
  for(const sign of [-1,1]){
    const span=(a,b)=>sign<0?[-b,-a]:[a,b];
    const add=(name,a,b,y0,y1,z0,z1,chip,tone)=>{const [x0,x1]=span(a,b);block(name+'_'+(sign<0?'L':'R'),x0,y0,x1,y1,z0,z1,chip,tone);};
    add('plinth_foot',1.01,1.80,0,.13,-.72,.72,.045,.87);
    add('plinth_bevel',1.05,1.74,.134,.25,-.65,.65,.035,.94);
    add('plinth_top',1.10,1.70,.254,.35,-.60,.60,.024,.97);
    const ys=[.35,.61,.87,1.13,1.39,1.65,1.86];
    for(let k=0;k<ys.length-1;k++){
      const outerX=1.58+(hash(k,sign+17)-.5)*.045;
      add('pier_course_'+k,1.125+(hash(k,sign+21)-.5)*.022,outerX,ys[k]+.006,ys[k+1]-.006,-.51,.51+(hash(k,sign+35)-.5)*.035,.036,.88+.10*hash(k,sign+41));
      if(lod===0)add('pier_buttress_'+k,1.62,1.78,ys[k]+.012,ys[k+1]-.012,-.42,.30,.025,.84);
    }
    add('capital_lower',1.085,1.67,1.856,1.94,-.57,.57,.025,.95);
    add('capital_abacus',1.055,1.72,1.94,2.03,-.64,.64,.028,.97);
  }
  function archBand(name,r0,r1,z0,z1,n,gap,tone,offset=0){
    for(let k=0;k<n;k++){
      const a=k*Math.PI/n,b=(k+1)*Math.PI/n;
      const start=a+(k?gap:0),end=b-(k<n-1?gap:0);
      const at=(r,t)=>[r*Math.cos(t),spring+r*Math.sin(t)];
      const o=r1+(lod===0?(hash(k,offset)-.5)*.026:0);
      const p=[at(r0,start),at(o,start),at(o,end),at(r0,end)];
      prism(name+'_'+String(k).padStart(2,'0'),p,z0,z1,lod===0?.045:0,tone*(.89+.10*hash(k,offset+5)));
    }
  }
  // Core ring, broad carved frontal ring and stepped outer archivolt.
  // Straight segments remain away from central clearance prism.
  archBand('core',inner,outer,-.51,.51,lod===0?13:9,.007,.86,91);
  archBand('front_voussoir',1.155,1.45,.515,.66,lod===0?13:9,.009,.99,104);
  if(lod===0){
    archBand('front_outer_roll',1.48,1.63,.52,.73,17,.006,.96,119);
    archBand('rear_voussoir',1.16,1.47,-.65,-.515,13,.009,.93,135);
    // Discontinuous exterior shoulder fragments; deliberately do not span passage.
    for(const sign of [-1,1]){
      const a=sign<0?-1.99:1.67,b=sign<0?-1.67:1.99;
      block('shoulder_fragment_'+sign,a,1.10,b,1.40,-.38,.37,.07,.78);
      block('shoulder_fragment_upper_'+sign,a+(sign>0?.03:0),1.41,b-(sign<0?.03:0),1.69,-.34,.29,.065,.80);
    }
  }
  return {vertices,pieces,seed,lod,units:'m',opening:{spring,innerRadius:inner,nominalWidth:2*inner}};
}
export function archAudit(model){
  const {vertices,pieces}=model;
  if(vertices.length%3||!vertices.length)throw Error('Bad triangle array');
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let area=0,normalError=0,windingError=0,tangentError=0;
  for(let i=0;i<vertices.length;i+=3){
    const [a,b,c]=vertices.slice(i,i+3);
    const u=b.p.map((v,j)=>v-a.p[j]),v=c.p.map((x,j)=>x-a.p[j]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
    if(!(l>1e-9))throw Error('Degenerate triangle '+i/3);area+=l/2;
    for(const x of [a,b,c]){
      if(![...x.p,...x.n,...x.uv,...x.t,...x.c].every(Number.isFinite))throw Error('Nonfinite attribute');
      x.p.forEach((q,j)=>{min[j]=Math.min(q,min[j]);max[j]=Math.max(q,max[j]);});
      normalError=Math.max(normalError,Math.abs(Math.hypot(...x.n)-1));
      windingError=Math.max(windingError,Math.abs(1-n.reduce((s,q,j)=>s+q*x.n[j],0)/l));
      tangentError=Math.max(tangentError,Math.abs(x.n.reduce((s,q,j)=>s+q*x.t[j],0)),Math.abs(Math.hypot(...x.t.slice(0,3))-1));
    }
  }
  if(pieces.reduce((s,p)=>s+p.triangles,0)!==vertices.length/3)throw Error('Piece range mismatch');
  return {pieces:pieces.length,triangles:vertices.length/3,vertices:vertices.length,min,max,area,normalError,windingError,tangentError};
}

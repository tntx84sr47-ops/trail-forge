function assemble(d){
 if(d.schema!=="h08-flat-pattern/1"||d.positions.length!==4090||d.faces.length!==7696)throw Error("pattern layout");
 const P=Array(d.positions.length),V=d.positions,front=d.panels[0],back=d.panels[1],clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
 for(let k=0;k<2;k++){const q=d.panels[k],sg=k===0?1:-1;
  for(let j=0;j<=35;j++)for(let i=0;i<=44;i++){
   const id=q.start+j*45+i,flat=V[id],s=i/44,t=j<=23?0:(j-23)/12,y=.835+flat[1]-q.layout_m[1];
   const theta=(s-.5)*Math.PI,shoulder=clamp((j-23)/12),side=mix(.193,.224,shoulder),depth=sg>0?.139:.132;
   const edge=Math.pow(Math.abs(Math.sin(theta)),8),arm=.051*Math.sin(Math.PI*t)*edge;
   const neck=Math.max(0,1-Math.abs(s-.5)/(.25/.55/2)),top=clamp((j-28)/7);
   const z=.025+sg*(.008+depth*Math.cos(theta)*(1-.96*top*(1-neck))+arm);
   P[id]=[side*Math.sin(theta),y,z];
  }
 }
 for(let k=2;k<4;k++){const q=d.panels[k],sg=k===2?-1:1,side=sg<0?0:44;
  for(let j=0;j<=16;j++)for(let i=0;i<=24;i++){
   const t=j/16,a=i*Math.PI/12,src=i<=12?front.start+(23+i)*45+side:back.start+(23+24-i)*45+side;
   const root=P[src],cuff=[sg*(.204-.048*Math.cos(a)),1.178,.024+.050*Math.sin(a)];
   const gap=.010*(1-t),seam=.005*Math.cos(a/2);
   P[q.start+j*25+i]=[mix(root[0]+sg*gap,cuff[0],t),mix(root[1],cuff[1],t),mix(root[2],cuff[2],t)+seam];
  }
 }
 const flips=new Set(["back","sleeve_positive_x"]),panelOf=i=>d.panels.find(p=>i>=p.start&&i<p.start+p.vertex_count).name;
 const faces=d.faces.map(f=>flips.has(panelOf(f[0]))?[f[0],f[2],f[1]]:f.slice());
 const pair=new Map(),distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),key=(a,b)=>a<b?a+","+b:b+","+a;
 for(const s of d.seams)for(let i=0;i<s.a.length;i++){const a=s.a[i],b=s.b[i];if(a===b)throw Error("self sewing");pair.set(key(a,b),[a,b]);}
 const sewing=[...pair.values()],E=new Map(),stretch=[];
 let minArea=Infinity,maxEdge=0;
 for(const f of faces){const [a,b,c]=f.map(i=>P[i]),u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];minArea=Math.min(minArea,Math.hypot(...n)/2);for(let i=0;i<3;i++){const a=f[i],b=f[(i+1)%3];E.set(key(a,b),[a,b]);}}
 if(minArea<1e-10)throw Error("degenerate prepositioned face");
 for(const [a,b] of E.values()){const orig=distance(V[a],V[b]),cur=distance(P[a],P[b]);if(orig<=1e-10)throw Error("zero original edge");stretch.push(cur/orig);maxEdge=Math.max(maxEdge,cur);}
 for(const [a,b] of sewing)if(E.has(key(a,b)))throw Error("sewing spring is already structural");
 const gaps=sewing.map(([a,b])=>distance(P[a],P[b]));if(gaps.some(x=>!Number.isFinite(x)||x<1e-6))throw Error("zero sewing gap");
 stretch.sort((a,b)=>a-b);const stats={status:"PREPOSITIONED_SEWING_INPUT_NOT_DRAPED",pattern_blob:"c6294bfc4e7585104c2a432b6bd1cce283c75205",source_body_blob:"5046fe7cd3d18b9c0b287f7457fefe8bfee4521f",vertices:P.length,triangles:faces.length,sewing_edges:sewing.length,structural_edges:E.size,min_triangle_area_m2:minArea,min_initial_sewing_gap_m:Math.min(...gaps),max_initial_sewing_gap_m:Math.max(...gaps),edge_stretch_ratio:{min:stretch[0],p50:stretch[Math.floor(stretch.length*.5)],p95:stretch[Math.floor(stretch.length*.95)],max:stretch.at(-1)},max_structural_edge_m:maxEdge,coordinate_system:"glTF metres Y up; Blender converts to (x,-z,y)",limitations:"analytical preposition; not sewn, physically draped, collision-free, rigged, historical, or adolescent fit"};
 const result={schema:"h08-sewing-start/1",positions:P,faces,sewing,uv_m:V,panels:d.panels.map(p=>({name:p.name,start:p.start,vertex_count:p.vertex_count})),receipt:stats};
 const fmt=x=>x.toFixed(8),obj="# H08 prepositioned separate garment panels, no physics\n"+P.map(p=>"v "+p.map(fmt).join(" ")).join("\n")+V.map(p=>"vt "+p.map(x=>fmt(x/.064)).join(" ")).join("\n")+faces.map(f=>"f "+f.map(i=>[i+1,i+1].join("/")).join(" ")).join("\n")+"\n# loose sewing springs\n"+sewing.map(e=>"l "+e.map(i=>i+1).join(" ")).join("\n")+"\n";
 return {result,stats,obj};
}
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';const [src,dest]=process.argv.slice(2);if(!src||!dest)throw Error('usage: node preposition.mjs PATTERN_JSON OUT');const b=readFileSync(src);if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!=='c6294bfc4e7585104c2a432b6bd1cce283c75205')throw Error('pattern pin');const o=assemble(JSON.parse(b));mkdirSync(dest,{recursive:true});for(const [name,data] of Object.entries({'sewing-start.json':JSON.stringify(o.result)+'\n','sewing-start.obj':o.obj,'receipt.json':JSON.stringify(o.stats,null,2)+'\n'}))writeFileSync(join(dest,name),data);

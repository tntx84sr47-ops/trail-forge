// H04 actual source UV authoring overlay; never a nail mask or gameplay texture.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
function build(obj,other,thumb){
 const a=JSON.parse(other),b=JSON.parse(thumb),replay="2b578282e8cc616a4884a297d392d73d4f90669b";
 if(a.source.coordinateReplay!==replay||b.source.coordinateReplay!==replay||b.source.nonThumbGuide!=="764236fef74ee71360019b30610614ec0b527d9f")throw Error("wrong guides");
 const digits=["thumb","index","middle","ring","pinky"],colors=["#e6a23c","#48b7dc","#a78bfa","#66c28c","#ef7495"];
 const groups=[],all=new Set;
 for(const side of ["l","r"])for(const [i,name] of digits.entries()){
 const rec=name==="thumb"?b.sides[side].vertices:a.sides[side].digits[name].vertices;
 const W=new Map;for(const v of rec){if(!Number.isInteger(v.sourceId)||v.sourceId<0||v.sourceId>=13380||!(v.strength>0&&v.strength<=1)||all.has(v.sourceId))throw Error("invalid source support");all.add(v.sourceId);W.set(v.sourceId,v.strength)}
 groups.push({side,name,W,color:colors[i]});
 }
 if(all.size!==264)throw Error("wrong support total");
 const uv=[],tris=[],quadCount={n:0};let g="";
 for(const line of obj.split("\n")){const p=line.trim().split(/\s+/);if(p[0]==="g")g=p[1];else if(p[0]==="vt"){const q=p.slice(1,3).map(Number);if(q.length!==2||!q.every(Number.isFinite))throw Error("uv");uv.push(q)}else if(p[0]==="f"&&g==="body"){const f=p.slice(1).map(v=>v.split("/").slice(0,2).map(n=>Number(n)-1));if(f.length!==4||f.some(v=>v[0]<0||v[0]>=13380||!uv[v[1]]))throw Error("body face");tris.push([f[0],f[1],f[2]],[f[0],f[2],f[3]]);quadCount.n++}}
 if(tris.length!==26756)throw Error("wrong source triangle count");
 const N=2048,xy=i=>[uv[i][0]*N,(1-uv[i][1])*N],fmt=x=>Number(x.toFixed(5)),pt=p=>p.map(fmt).join(","),area=p=>Math.abs(p.reduce((s,v,i)=>s+v[0]*p[(i+1)%p.length][1]-v[1]*p[(i+1)%p.length][0],0))/2;
 // Clip linearly interpolated triangle support at a specified threshold, preserving the actual UV corner positions.
 function clip(poly,level){const out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],inside=p.w>=level,next=q.w>=level;if(inside)out.push(p);if(inside!==next){let t=(level-p.w)/(q.w-p.w);out.push({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y),w:level})}}return out.map(v=>[v.x,v.y])}
 const levels=[.05,.25,.5,.75],opacity=[.12,.18,.25,.35],records=[],svg=[];
 const seen=new Set,wire=new Map,pointIds=new Set;
 for(const gr of groups){
 const faces=tris.filter(t=>t.some(([id])=>gr.W.has(id))),corners=new Map,sections=levels.map(level=>({level,polys:[],area:0}));
 for(const t of faces){
 const poly=t.map(([id,u])=>{const [x,y]=xy(u),w=gr.W.get(id)||0;if(w>0){seen.add(id);const k=id+"/"+u;corners.set(k,{id,u,x,y,w});pointIds.add(k)}return {x,y,w}});
 const triangle=poly.map(v=>[v.x,v.y]);if(area(triangle)<=1e-12)throw Error("degenerate local UV");
 for(let i=0;i<3;i++){let aa=t[i][1],bb=t[(i+1)%3][1],key=[aa,bb].sort((a,b)=>a-b).join("/");wire.set(key,[xy(aa),xy(bb)])}
 for(const s of sections){let p=clip(poly,s.level);if(p.length>=3&&area(p)>1e-12){s.polys.push(p);s.area+=area(p)}}
 }
 if(gr.W.size!==new Set([...corners.values()].map(v=>v.id)).size)throw Error("missing corner "+gr.name);
 const areas=sections.map(s=>s.area);if(areas.some((v,i)=>i&&v>areas[i-1]+1e-8)||areas[2]<=0)throw Error("invalid nested masks");
 const groupId=gr.side+"-"+gr.name;
 svg.push(`<g id="${groupId}" fill="${gr.color}"><title>${gr.side.toUpperCase()} ${gr.name}: provisional dorsal support; not a nail border</title>`);
 for(const [i,s] of sections.entries()){const path=s.polys.map(p=>"M"+p.map(pt).join("L")+"Z").join("");svg.push(`<g id="${groupId}-support-${Math.round(s.level*100)}" opacity="${opacity[i]}"><path d="${path}"/></g>`)}
 svg.push(`<g id="${groupId}-source-points" fill="${gr.color}" stroke="#17202a" stroke-width=".45">`);for(const v of corners.values())svg.push(`<circle cx="${fmt(v.x)}" cy="${fmt(v.y)}" r="${v.w>.5?1.5:.85}" data-source-id="${v.id}" data-uv-id="${v.u}" data-strength="${v.w}"><title>source ${v.id} / UV ${v.u} / strength ${v.w}</title></circle>`);svg.push("</g></g>");
 const coords=[...corners.values()];records.push({side:gr.side,digit:gr.name,sourceVertices:gr.W.size,uvCornerInstances:corners.size,incidentTriangles:faces.length,bounds:[Math.min(...coords.map(v=>v.x)),Math.min(...coords.map(v=>v.y)),Math.max(...coords.map(v=>v.x)),Math.max(...coords.map(v=>v.y))].map(fmt),levels:sections.map(s=>({strength:s.level,clippedPolygons:s.polys.length,areaAt2K:fmt(s.area)})),points:coords.map(v=>({sourceId:v.id,uvIndex:v.u,pixel:[fmt(v.x),fmt(v.y)],strength:v.w}))});
 }
 if(seen.size!==all.size)throw Error("missing IDs");
 const outline=`<g id="source-uv-wire" fill="none" stroke="#768390" stroke-width=".45" opacity=".65"><path d="${[...wire.values()].map(([a,b])=>"M"+pt(a)+"L"+pt(b)).join("")}"/></g>`;
 const output=`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048"><title>H04 / H07 starter dorsal digit UV authoring guide — not nail plate boundaries</title><desc>Actual CC0 source UV, top-left PNG coordinates. Transparent full-atlas registration, individual editable digit groups with nested support bands and source ID points. Thumb orientation is provisional. Never export as a game texture.</desc>${outline}${svg.join("\n")}</svg>\n`;
 return {svg:output,records,uniqueSourceIds:all.size,uniqueUvCornerInstances:pointIds.size,wireEdges:wire.size,triangles:tris.length};
}
const [obj,other,thumb,out]=process.argv.slice(2);if(!obj||!other||!thumb||!out)throw Error('usage: node build-dorsal-uv-guide.mjs base.obj eight-fingers.json thumbs.json NEW_OUTPUT');
const pin=(p,sha)=>{const b=fs.readFileSync(p);if(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('wrong input pin '+p);return b.toString('utf8')};
const g=build(pin(obj,'d26635e9326e3cca30778fd7b9c00062b03cce09'),pin(other,'764236fef74ee71360019b30610614ec0b527d9f'),pin(thumb,'7a43c3ee3b9fbd0bf32bfb3cfd70e83ebdd318e9'));fs.mkdirSync(out,{recursive:false});fs.writeFileSync(path.join(out,'dorsal-uv-guide.svg'),g.svg);fs.writeFileSync(path.join(out,'dorsal-uv-registration.json'),JSON.stringify({uniqueSourceIds:g.uniqueSourceIds,uniqueUvCornerInstances:g.uniqueUvCornerInstances,wireEdges:g.wireEdges,records:g.records},null,2)+'\n');

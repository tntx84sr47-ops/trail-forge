// V11d.2 sculpted silhouettes and explicit planar cap charts.
import {weatheredStone,auditWeatheredStone} from "./m35-weathered-stone.mjs";
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
export function sculptStone(seed=42,lod=0,style="fractured"){
 const m=weatheredStone(seed,lod,style),sides=[24,12,6][lod],rings=[10,5,2][lod],phase=((seed>>>0)%997)/997*2*Math.PI;
 const dims={fractured:[.15,.055,.112],rounded:[.126,.050,.104],layered:[.15,.034,.100]}[style],p=m.positions.slice(),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,j)=>v-b[j]),unit=a=>{const l=Math.hypot(...a);if(l<1e-12)throw Error("degenerate vector");return a.map(v=>v/l)};
 // Stronger macro-scale profiles, independent of texture. Retain ground anchor and nominal maximum envelope.
 const transform=([x,y,z])=>{let X=x/.075,Y=y/.055,Z=z/.056;
 if(style==="fractured"){const cut=Math.max(0,X*.78+Z*.45+Y*.72-.52);X-=.30*cut;Y-=.32*cut;Z-=.16*cut;X+=.07*Math.sin(Y*13+phase)*(1-Y)*Y}
 if(style==="rounded"){X*=.88+.12*Math.sin(Math.PI*Y);Z*=.94+.06*Math.sin(Math.PI*Y)}
 if(style==="layered"){X+=.16*(Y-.5)+.07*Math.sin(Y*18+phase);Z+=.075*Math.sin(Y*16+phase+.8)}
 return [X,Y,Z]};
 for(let i=0;i<p.length;i+=3)p.splice(i,3,...transform(p.slice(i,i+3)));
 for(let j=0;j<3;j++){const xs=p.filter((_,i)=>i%3===j),min=Math.min(...xs),max=Math.max(...xs);for(let i=j;i<p.length;i+=3)p[i]=(p[i]-min)/(max-min)*dims[j]-(j===1?0:dims[j]/2)}
 const accum=Array.from({length:rings*sides+2},()=>[0,0,0]),pos=i=>p.slice(3*i,3*i+3);
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(pos),N=cross(sub(b,a),sub(c,a));for(const id of ids)for(let j=0;j<3;j++)accum[m.logical[id]][j]+=N[j]}
 const normals=m.logical.flatMap(id=>unit(accum[id])),out={positions:[],normals:[],colors:[],uv:[],indices:[],logical:[],seams:[],charts:[],style,lod,seed},cache=new Map();
 // Top and bottom planar charts remove the longitude singularity. Side retains repeat wrap.
 // Cap-to-side borders are deliberate independent UV charts, not seamless material blends.
 const chartFor=ids=>{const ls=ids.map(i=>m.logical[i]);if(ls.includes(rings*sides+1)||rings>=5&&ls.every(id=>id>=(rings-2)*sides&&id<rings*sides))return "top";if(ls.includes(rings*sides))return "bottom";return "side"};
 const add=(id,chart)=>{const l=m.logical[id],key=chart+":"+(chart==="side"?id:l);if(cache.has(key))return cache.get(key);const v=pos(id),i=out.positions.length/3;out.positions.push(...v);out.normals.push(...normals.slice(3*id,3*id+3));out.colors.push(...m.colors.slice(3*id,3*id+3));out.logical.push(l);out.charts.push(chart);
 out.uv.push(...(chart==="side"?m.uv.slice(id*2,id*2+2):[.5+.90*v[0]/dims[0],.5+(chart==="top"?-1:1)*.90*v[2]/dims[2]]));cache.set(key,i);return i};
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),chart=chartFor(ids);out.indices.push(...ids.map(id=>add(id,chart)))}
 for(const [a,b] of m.seams){const x=cache.get("side:"+a),y=cache.get("side:"+b);if(x!==undefined&&y!==undefined)out.seams.push([x,y])}
 return out;
}
export function auditSculptStone(m){
 const a=auditWeatheredStone(m),t=detailTangents(m),dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0);let checks=a.checks,topPoleCopies=0,bottomPoleCopies=0;
 const ok=(x,msg)=>{checks++;if(!x)throw Error(msg)};
 ok(t.degenerate===0&&t.fallback===0,"tangent degeneracy");
 for(let i=0;i<m.positions.length/3;i++){const n=m.normals.slice(i*3,i*3+3),q=t.tangents.slice(i*4,i*4+3);ok(Math.abs(dot(n,q))<1e-8&&Math.abs(Math.hypot(...q)-1)<1e-8,"tangent frame");if(m.logical[i]===Math.max(...m.logical))topPoleCopies++;if(m.logical[i]===Math.max(...m.logical)-1)bottomPoleCopies++}
 ok(topPoleCopies===1&&bottomPoleCopies===1,"pole duplication");
 return {...a,checks,topPoleCopies,bottomPoleCopies};
}

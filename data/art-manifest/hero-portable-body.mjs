import {appendHeroClips} from './hero-portable-motion.mjs';
import {heroGltfBuilder,weldedNormals} from './hero-portable-export.mjs';
const at=(p,i)=>p.slice(i*3,i*3+3),cl=x=>Math.max(0,Math.min(1,x)),sm=x=>{const t=cl(x);return t*t*(3-2*t);};
const mean=a=>[0,1,2].map(j=>a.reduce((s,p)=>s+p[j],0)/a.length);
function loops(indices,ids,positions){
 const edges=new Map(),verts=new Map();for(let i=0;i<ids.length;i++)verts.set(ids[i],i);
 for(let k=0;k<indices.length;k+=3){const t=indices.slice(k,k+3).map(i=>ids[i]);for(let j=0;j<3;j++){const key=[t[j],t[(j+1)%3]].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)??0)+1);}}
 const adj=new Map();for(const [key,n] of edges)if(n===1){const [a,b]=key.split(':').map(Number);for(const [x,y] of [[a,b],[b,a]]){if(!adj.has(x))adj.set(x,[]);adj.get(x).push(y);}}
 const remaining=new Set(adj.keys()),out=[];while(remaining.size){const first=remaining.values().next().value;let prev=-1,i=first;const row=[];do{if(!remaining.delete(i)||adj.get(i).length!==2)throw Error('not a simple boundary');row.push(at(positions,verts.get(i)));const next=adj.get(i).find(x=>x!==prev);prev=i;i=next;}while(i!==first);out.push(row);}return out;
}
function surface(){return {p:[],uv:[],ix:[],j:[],w:[],color:[]};}
function vertex(s,p,u,v,joints,weights,color){const k=s.p.length/3;s.p.push(...p);s.uv.push(u,v);s.j.push(...joints);s.w.push(...weights);s.color.push(...color);return k;}
const rigid=j=>[[j,0,0,0],[1,0,0,0]];
const blend=(a,b,w)=>[[a,b,0,0],[1-w,w,0,0]];
function loft(s,keys,segments,weight,color){
 const start=s.p.length/3,n=keys.length,asc=keys[n-1][1]>keys[0][1];
 for(let i=0;i<n;i++){const [x,y,z,rx,rz]=keys[i];for(let j=0;j<=segments;j++){const a=j%segments/segments*Math.PI*2,p=[x+rx*Math.cos(a),y,z+rz*Math.sin(a)],w=weight(p);vertex(s,p,j/segments,i/(n-1),...w,color);}}
 for(let i=0;i<n-1;i++)for(let j=0;j<segments;j++){const a=start+i*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;if(asc)s.ix.push(a,c,b,b,c,d);else s.ix.push(a,b,c,b,d,c);}
 for(const i of [0,n-1]){const p=keys[i].slice(0,3),k=vertex(s,p,.5,.5,...weight(p),color);for(let j=0;j<segments;j++){const a=start+i*(segments+1)+j,b=a+1;if(asc===(i===0))s.ix.push(k,a,b);else s.ix.push(k,b,a);}}
}
export function portableCompleteBody(base,tailor,head,young,withMotion=false){
 const {doc,accessor,finish}=heroGltfBuilder(),t=tailor.trim,body=surface(),n=base.positions.length/3;
 body.p=[...tailor.positions,...t.positions];body.uv=[...base.uv,...t.uv].map((v,i)=>i%2?1-v:v);body.ix=[...base.indices,...t.indices.map(i=>i+n)];body.j=[...base.skinIndices,...t.skinIndices];body.w=[...base.skinWeights,...t.skinWeights];const shade=[...tailor.shade,...t.shade];body.color=[...base.region,...t.region].flatMap((r,i)=>(r===1?[.28,.19,.105]:[.105,.14,.16]).map(x=>x*shade[i]));
 const skin=surface(),boot=surface(),sole=surface();
 const names=[...base.boneNames],pivots=[[0,.92,0],[.3,1.42,0],[.3,1.12,0],[-.3,1.42,0],[-.3,1.12,0],[.1,.9,0],[.1,.5,0],[-.1,.9,0],[-.1,.5,0]],parents=[-1,0,1,0,3,0,5,0,7];
 function joint(name,p,parent){const i=names.length;names.push(name);pivots.push(p);parents.push(parent);return i;}
 const boundaries=loops(base.indices,base.sourceIds,tailor.positions),centres=boundaries.map(mean);
 if(boundaries.length!==5)throw Error('garment boundary changed');
 const headAnchor=[0,1.76,0],neckJoint=joint('neck',headAnchor,0);
 const eyes=head.eyes.positions.map((v,i)=>v+young.eyes[i]),mid=k=>{const a=eyes.filter((_,i)=>i%3===k);return (Math.min(...a)+Math.max(...a))/2;},off=[mid(0),mid(1)-.03,mid(2)-.14];
 const hp=head.head.positions.map((v,i)=>v+young.head[i]-off[i%3]+headAnchor[i%3]),hl=loops(head.head.indices,head.head.sourceMap,hp);
 if(hl.length!==1)throw Error('head boundary changed');
 let top=hl[0],hc=mean(top);let area=0;for(let j=0;j<top.length;j++){const a=top[j],b=top[(j+1)%top.length];area+=(a[0]-hc[0])*(b[2]-hc[2])-(b[0]-hc[0])*(a[2]-hc[2]);}if(area<0)top=[...top].reverse();
 const collar=centres.reduce((a,b)=>a[1]>b[1]?a:b),sc=[.48,.29,.19],leather=[.105,.065,.034],rubber=[.026,.021,.017],start=skin.p.length/3,m=top.length;
 // The upper seam exactly duplicates the source head boundary. Lower rows are inside the collar.
 for(let r=0;r<4;r++){const t=r/3;for(let j=0;j<=m;j++){const q=top[j%m],p=[(q[0]-hc[0])*(.68+.32*t)+hc[0]*t, (collar[1]-.036)*(1-t)+q[1]*t, (q[2]-hc[2])*(.68+.32*t)+collar[2]*(1-t)+hc[2]*t];vertex(skin,p,j/m,t,...blend(0,neckJoint,sm(t)),sc);}}
 for(let r=0;r<3;r++)for(let j=0;j<m;j++){const a=start+r*(m+1)+j,b=a+1,c=a+m+1,d=c+1;skin.ix.push(a,c,b,b,c,d);}
 const handRoots=[],footRoots=[],digits=[];
 for(const sign of [1,-1]){
  const suffix=sign>0?'L':'R',elbow=sign>0?2:4,knee=sign>0?6:8;
  const cuff=centres.find(c=>c[1]>.7&&c[1]<1.1&&c[0]*sign>0),ankle=centres.find(c=>c[1]<.3&&c[0]*sign>0);
  if(!cuff||!ankle)throw Error('missing limb opening');
  const wrist=joint('wrist.'+suffix,cuff,elbow),foot=joint('ankle.'+suffix,[ankle[0],.10,ankle[2]],knee);handRoots.push(wrist);footRoots.push(foot);
  const local=(x,y,z)=>[cuff[0]+x,cuff[1]+y,cuff[2]+z],keys=rows=>rows.map(([x,y,z,a,b])=>[...local(x,y,z),a,b]);
  loft(skin,keys([[0,-.065,.002,.032,.013],[0,-.044,.001,.037,.017],[0,-.020,0,.033,.018],[0,.006,0,.026,.023],[0,.035,0,.032,.028]]),24,p=>blend(elbow,wrist,sm((cuff[1]+.03-p[1])/.045)),sc);
  const fingerSpecs=[[-.025*sign,0,-.052,.064,.010],[-.008*sign,0,-.058,.071,.010],[.010*sign,0,-.057,.066,.0095],[.026*sign,-.001,-.050,.052,.0085],[-.033*sign,.013,-.022,.048,.014]];
  for(let f=0;f<5;f++){const [x,z,y,len,width]=fingerSpecs[f],step=len/3,chain=[];for(let i=0;i<3;i++)chain.push(joint(['index','middle','ring','little','thumb'][f]+'.'+suffix+'.'+(i+1),local(x,y-step*i,z),i?chain[i-1]:wrist));digits.push({side:sign,finger:f,joints:chain});
   const tip=y-len;loft(skin,keys([[x,tip,z+.001,width*.38,width*.42],[x,tip+.005,z,width*.7,width*.65],[x,y-step*2,z,width*.84,width*.79],[x,y-step,z,width*.96,width*.88],[x,y+.005,z,width,width*.92]]),14,p=>{const v=(cuff[1]+y-p[1])/step;return v<.20?blend(wrist,chain[0],sm((v+.28)/.48)):v<1.25?blend(chain[0],chain[1],sm((v-.75)/.5)):blend(chain[1],chain[2],sm((v-1.75)/.5));},sc);
  }
  const footKeys=rows=>rows.map(([y,z,a,b])=>[ankle[0],y,ankle[2]+z,a,b]);
  const bootWeight=p=>blend(foot,knee,sm((p[1]-.12)/.07));
  loft(boot,footKeys([[.021,.065,.058,.137],[.034,.068,.060,.140],[.065,.066,.061,.132],[.097,.039,.064,.101],[.133,.006,.068,.068],[.183,0,.066,.067],[.195,0,.064,.065]]),32,bootWeight,leather);
  loft(sole,footKeys([[.001,.065,.054,.130],[.007,.065,.060,.138],[.024,.065,.061,.140],[.031,.065,.058,.137]]),32,()=>rigid(foot),rubber);
 }
 const materials=['Cloth','Skin','Leather','Sole'];for(const name of materials)doc.materials.push({name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:name==='Skin'?.72:.86},doubleSided:name==='Cloth'});
 function primitive(s,material){for(let i=0;i<s.w.length;i+=4){const sum=s.w.slice(i,i+4).reduce((a,b)=>a+b,0);if(sum<=0)throw Error('zero weight');for(let j=0;j<4;j++)s.w[i+j]/=sum;}
  const ids=s===body?[...base.sourceIds,...t.sourceIds]:s.p.reduce((a,_,i)=>{if(i%3===0)a.push(at(s.p,i/3).map(v=>Math.round(v*1e7)).join(':'));return a;},[]);
  return {attributes:{POSITION:accessor(s.p,'VEC3',5126,34962,true),NORMAL:accessor(weldedNormals(s.p,s.ix,ids),'VEC3',5126,34962),TEXCOORD_0:accessor(s.uv,'VEC2',5126,34962),COLOR_0:accessor(s.color,'VEC3',5126,34962),JOINTS_0:accessor(s.j,'VEC4',5123,34962),WEIGHTS_0:accessor(s.w,'VEC4',5126,34962)},indices:accessor(s.ix,'SCALAR',5123,34963),material};}
 doc.meshes.push({name:'Hero clothed body with hands, neck and boots',primitives:[body,skin,boot,sole].map(primitive)});
 doc.nodes.push({name:'HeroBody',mesh:0,skin:0});
 for(let i=0;i<names.length;i++){const b=parents[i]<0?[0,0,0]:pivots[parents[i]];doc.nodes.push({name:names[i],translation:pivots[i].map((x,j)=>x-b[j])});}
 for(let i=1;i<names.length;i++)(doc.nodes[parents[i]+1].children??=[]).push(i+1);
 const attachment=doc.nodes.push({name:'HeadAttachment'})-1;(doc.nodes[neckJoint+1].children??=[]).push(attachment);
 doc.skins.push({name:'Complete body pilot',skeleton:1,joints:names.map((_,i)=>i+1),inverseBindMatrices:accessor(pivots.flatMap(([x,y,z])=>[1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1]),'MAT4')});
 doc.scenes[0].nodes=[0,1];doc.asset.extras={source:base.source,tailoring:tailor.source,head:head.source,headAnchor,headBoundary:top,handRoots,footRoots,digits,limitations:'Neutral adult procedural extremities; intersecting digits/palm, not a welded anatomical hand. Garment and boots overlap; pose clearance unverified. Head separate, attach to HeadAttachment. No native import/render yet.'};
 if(withMotion)appendHeroClips(doc,accessor,names,pivots);
 return finish();
}

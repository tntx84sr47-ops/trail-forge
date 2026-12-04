// Executable T36 design reference; not a live generator or save migration.
export function distribution({seed,mapId,heightAt,terrain,world,animals,plants,resourceChance=.33}){
 const rand=key=>{let h=(2166136261^seed)>>>0;for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h=Math.imul(h^(h>>>16),2246822507);h=Math.imul(h^(h>>>13),3266489909);return ((h^h>>>16)>>>0)/4294967296;};
 const inside=(x,z,p)=>{let v=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)v=!v;}return v;};
 const region=(x,z)=>terrain.regions.find(r=>inside(x,z,r.polygon))?.id??'wild';
 const onMap=p=>!p.mapId||p.mapId==='both'||p.mapId===mapId;
 const sites=[...terrain.villages.map(v=>({...v,radius:v.radius+10})),...world.safeZones.filter(onMap),...world.dungeonEntrances.filter(onMap).map(p=>({...p,radius:p.radius??12})),...world.bossArenas.filter(p=>onMap(p)&&p.space==='surface')];
 const points=new Map(world.trailGraph.nodes.map(n=>[n.id,n]));
 const roads=world.trailGraph.edges.map(e=>[points.get(e.a),points.get(e.b)]).filter(([a,b])=>a&&b&&[a.x,a.z,b.x,b.z].every(Number.isFinite));
 const seg=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);};
 const eligible=(x,z,fauna=false)=>{
  if(!Number.isFinite(x+z)||Math.abs(x)>1088||Math.abs(z)>1088||Math.hypot(x,z)<110||Math.hypot(x-world.lake.x,z-world.lake.z)<98)return false;
  if(sites.some(p=>Number.isFinite(p.x+p.z)&&Math.hypot(x-p.x,z-p.z)<p.radius+(fauna?10:2)))return false;
  if(!fauna&&roads.some(([a,b])=>seg(x,z,a,b)<4))return false;
  const y=heightAt(x,z);if(!Number.isFinite(y))return false;
  for(const [a,b] of [[4,0],[-4,0],[0,4],[0,-4],[2.828,2.828],[2.828,-2.828],[-2.828,2.828],[-2.828,-2.828]])if(Math.abs(heightAt(x+a,z+b)-y)>2.8)return false;
  return true;
 };
 const mix={lake:{fiber:4,tree:2,stone:1.5,scrap:.5},forest:{tree:6,fiber:3,stone:1,scrap:.4},meadow:{fiber:5,tree:1.5,stone:1,scrap:.4},ridge:{stone:5,fiber:1,tree:.8,scrap:1.1},lighthouse:{scrap:2,fiber:4,tree:2,stone:1},wild:{tree:2,stone:2,fiber:2.5,scrap:.7}};
 const moon={lake:{deer:2,rabbit:3,fox:1},forest:{deer:3,boar:3,wolf:1,fox:2,elk:1},meadow:{deer:3,rabbit:4,elk:2,fox:1},ridge:{elk:3,wolf:1,fox:2},lighthouse:{rabbit:3,fox:1,deer:1},wild:{deer:2,boar:1,rabbit:3,fox:2}};
 const fla={lake:{otter:3,raccoon:3,deer:2,iguana:2,anolis_green:2},forest:{deer:3,bobcat:1,opossum:3,raccoon:3,armadillo:2},meadow:{armadillo:3,gopher_tortoise:2,deer:3,skink:2},ridge:{bobcat:2,armadillo:2,gecko:2,skink:2},lighthouse:{iguana:3,anolis_brown:2,anolis_green:2,otter:2,raccoon:2},wild:{deer:2,opossum:3,armadillo:3,gopher_tortoise:1,gecko:2}};
 const pick=(m,u)=>{const a=Object.entries(m);let t=u*a.reduce((s,[,v])=>s+v,0);for(const [k,v] of a){t-=v;if(t<0)return k;}return a.at(-1)[0];};
 const radii={tree:1.5,stone:.75,fiber:.4,scrap:.6},bins=new Map(),res=[],fauna=[];
 function reserve(n){const i=Math.floor(n.x/4),j=Math.floor(n.z/4);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)for(const o of bins.get(a+','+b)??[])if(Math.hypot(n.x-o.x,n.z-o.z)<radii[n.kind]+radii[o.kind]+.2)return false;const k=i+','+j,list=bins.get(k)??[];list.push(n);bins.set(k,list);return true;}
 for(let i=0;i<37;i++)for(let j=0;j<37;j++){const key='r:'+i+':'+j;if(rand(key+':roll')>resourceChance)continue;const cx=-1100+(i+.15+.7*rand(key+':x'))*60,cz=-1100+(j+.15+.7*rand(key+':z'))*60,n=2+Math.floor(rand(key+':count')*3);for(let k=0;k<n;k++)for(let attempt=0;attempt<8;attempt++){const s=key+':'+k+':'+attempt,a=rand(s+':a')*Math.PI*2,d=2+rand(s+':d')*8,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;if(!eligible(x,z))continue;const reg=region(x,z),kind=pick(mix[reg],rand(key+':'+k+':kind'));const row={id:'w2vnext-r-'+i+'-'+j+'-'+k,kind,x,z,y:heightAt(x,z),region:reg,hp:plants.resources[kind].maxHp};if(reserve(row)){res.push(row);break;}}}
 const have=new Set(animals[mapId].land.filter(k=>!animals.birdKinds.includes(k)));
 for(let i=0;i<19;i++)for(let j=0;j<19;j++){const key='a:'+i+':'+j;if(rand(key+':roll')>.38)continue;const cx=-1100+(i+.2+.6*rand(key+':x'))*120,cz=-1100+(j+.2+.6*rand(key+':z'))*120,reg=region(cx,cz),m=Object.fromEntries(Object.entries((mapId==='florida'?fla:moon)[reg]).filter(([k])=>have.has(k)));if(!Object.keys(m).length)continue;const kind=pick(m,rand(key+':kind')),n=kind==='wolf'||kind==='bobcat'?1:1+Math.floor(rand(key+':count')*3);for(let k=0;k<n;k++){const a=rand(key+':'+k+':a')*Math.PI*2,d=3+rand(key+':'+k+':d')*6,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;if(!eligible(x,z,true)||region(x,z)!==reg)continue;fauna.push({id:'w2vnext-a-'+i+'-'+j+'-'+k,kind,x,z,y:heightAt(x,z),region:reg});}}
 return {res,fauna,eligible,region,radii,roads:roads.length};
}

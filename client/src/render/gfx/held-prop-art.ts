import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const ART_PROP_IDS=['sling','bow','crossbow','axe','pick','sickle','hammer','needle','scraper','rope','water_skin'] as const;
export type ArtPropId=typeof ART_PROP_IDS[number];
export type PropCondition='clean'|'used'|'worn'|'broken';
type ColorSet={wood:string;edge:string;metal:string;wrap:string;fiber:string};
type Piece={g:THREE.BufferGeometry;c:string;metal:boolean};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
function palette(grade:number,condition:PropCondition):ColorSet{
 const t=clamp(Number.isFinite(grade)?grade:0,0,4)/4;
 const wear=condition==='broken'?.8:condition==='worn'?.55:condition==='used'?.2:0;
 const col=(a:string,b:string,amount:number)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),amount).lerp(new THREE.Color('#66594a'),wear*.5).getHexString();
 return {wood:col('#8a6541','#a07b4d',t),edge:col('#57412f','#654c35',t),metal:col('#777a78','#c0c5c3',t),wrap:col('#705443','#92724d',t),fiber:col('#b49b70','#d2b991',t)};
}
/** Nonfunctional stylized display meshes; all coordinates are arbitrary rig-space
 * art units. No physics, projectile, firing, damage or craft rules. */
export function buildArtProp(id:ArtPropId,grade=0,condition:PropCondition='clean'):THREE.Group{
 const c=palette(grade,condition),parts:Piece[]=[];
 const put=(g:THREE.BufferGeometry,color:string,x=0,y=0,z=0,metal=false,rx=0,ry=0,rz=0)=>{
   g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);parts.push({g,c:color,metal});
 };
 const box=(w:number,h:number,d:number,color:string,x=0,y=0,z=0,m=false,rz=0)=>put(new THREE.BoxGeometry(w,h,d),color,x,y,z,m,0,0,rz);
 const ball=(w:number,h:number,d:number,color:string,x=0,y=0,z=0,m=false)=>{
   const g=new THREE.SphereGeometry(1,12,8);g.scale(w,h,d);put(g,color,x,y,z,m);
 };
 const line=(points:number[][],radius:number,color:string,m=false)=>{
   const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2])));
   put(new THREE.TubeGeometry(curve,Math.max(6,points.length*3),radius,6,false),color,0,0,0,m);
 };
 const grip=()=>{for(let i=0;i<5;i++)put(new THREE.TorusGeometry(.032,.005,4,10),c.wrap,0,-.065+i*.024,.02,false,Math.PI/2);};
 const handle=(end:number)=>{line([[0,.065,.02],[0,-.12,.02],[.012,end*.65,.025],[.025,end,.03]],.027,c.wood);grip();};
 switch(id){
 case 'sling':
   // Readable loose cord silhouette and folded pouch, not an operational simulation.
   line([[-.015,.03,.02],[-.06,-.12,.035],[-.045,-.27,.08],[-.06,-.34,.06]],.012,c.fiber);
   line([[.02,.03,.02],[.07,-.12,.04],[.05,-.26,.08],[.06,-.34,.06]],.012,c.fiber);
   ball(.083,.06,.026,c.wrap,0,-.34,.06);
   box(.105,.015,.008,c.edge,0,-.37,.082);
   break;
 case 'bow':
   line([[.07,.48,.03],[-.015,.24,.02],[0,0,.02],[-.015,-.24,.02],[.07,-.48,.03]],.025,c.wood);
   line([[.07,.48,.03],[.12,0,.03],[.07,-.48,.03]],.005,c.fiber);
   grip();break;
 case 'crossbow':
   box(.083,.075,.45,c.wood,0,.015,.10);
   ball(.05,.055,.12,c.edge,0,.015,-.18);
   line([[-.29,.03,.21],[-.15,.03,.30],[0,.03,.32],[.15,.03,.30],[.29,.03,.21]],.022,c.wood);
   box(.09,.055,.105,c.metal,0,.035,.22,true);
   break;
 case 'axe':
   handle(-.48);
   ball(.065,.105,.115,c.metal,.015,-.46,.075,true);
   ball(.045,.12,.032,c.metal,.03,-.46,.16,true);break;
 case 'pick':
   handle(-.50);
   line([[-.19,-.46,.04],[-.10,-.50,.04],[0,-.51,.04],[.1,-.50,.04],[.19,-.43,.04]],.028,c.metal,true);
   break;
 case 'sickle':
   handle(-.19);
   line([[0,-.20,.035],[.09,-.29,.035],[.12,-.40,.035],[.02,-.47,.035],[-.06,-.42,.035]],.018,c.metal,true);break;
 case 'hammer':
   handle(-.38);
   box(.12,.105,.23,c.metal,0,-.38,.04,true);
   box(.125,.11,.04,c.metal,0,-.38,.17,true);
   box(.125,.11,.04,c.metal,0,-.38,-.09,true);break;
 case 'needle':
   line([[0,.01,.03],[0,-.10,.03]],.007,c.metal,true);
   line([[0,.02,.03],[.06,-.04,.02],[.07,-.15,.02]],.005,c.fiber);break;
 case 'scraper':
   handle(-.17);box(.18,.065,.035,c.metal,0,-.21,.03,true);break;
 case 'rope':
   for(let i=0;i<4;i++)put(new THREE.TorusGeometry(.065,.014,5,12),c.fiber,0,-.025-i*.025,.025,false,Math.PI/2);
   box(.025,.14,.025,c.wrap,.045,-.065,.025);break;
 case 'water_skin':
   ball(.087,.12,.045,c.wrap,0,-.11,.05);
   box(.055,.055,.045,c.edge,0,.015,.05);
   line([[-.065,-.10,.05],[-.06,-.02,.05],[0,.045,.05],[.06,-.02,.05],[.065,-.10,.05]],.007,c.fiber);break;
 }
 const group=new THREE.Group();group.name='art-prop:'+id;
 for(const metal of [false,true]){
   const selected=parts.filter(p=>p.metal===metal);if(!selected.length)continue;
   const geos=selected.map(p=>{
     const g=p.g.index?p.g.toNonIndexed():p.g;if(g!==p.g)p.g.dispose();
     const color=new THREE.Color(p.c),n=g.attributes.position.count,a=new Float32Array(n*3);
     for(let i=0;i<n;i++){a[i*3]=color.r;a[i*3+1]=color.g;a[i*3+2]=color.b;}
     g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;
   });
   const merged=mergeGeometries(geos,false);for(const g of geos)g.dispose();
   if(!merged)continue;
   const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:metal?.47:.86,metalness:metal?.55:0});
   const mesh=new THREE.Mesh(merged,mat);mesh.castShadow=true;group.add(mesh);
 }
 return group;
}
export function disposeArtProp(group:THREE.Object3D):void{
 group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
 group.removeFromParent();
}

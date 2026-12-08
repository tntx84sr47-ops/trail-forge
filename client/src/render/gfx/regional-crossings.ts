/** Regional crossing and stable furniture. Art only: preserve WORLD's walkable deck and fence gate. */
import {RegionalMeshBuilder,REGIONAL_ART,variation,type RegionArt} from './regional-art-builder';
export type BridgeArtSpec={region:RegionArt;length:number;width:number;yEnds:[number,number];groundAt:(x:number,z:number)=>number;detail?:'near'|'far'};
export function bridgeArt(s:BridgeArtSpec){
 const b=new RegionalMeshBuilder(),p=REGIONAL_ART[s.region];
 const L=Math.max(2,Math.min(40,s.length)),W=Math.max(1.5,Math.min(8,s.width));
 const wet=s.region==='lake'||s.region==='lighthouse',stone=s.region==='ridge',near=s.detail!=='far';
 const y=(z:number)=>s.yEnds[0]+(s.yEnds[1]-s.yEnds[0])*(z/L+.5);
 const pitch=-Math.atan2(s.yEnds[1]-s.yEnds[0],L);
 const n=Math.ceil(L/(stone?1.1:near?.34:.75)),step=L/n;
 // Solid visual deck top follows the simulation deck exactly on its centreline.
 for(let i=0;i<n;i++){
  const z=-L/2+step*(i+.5),thick=stone?.24:.10;
  b.box([0,y(z)-thick/2,z],[W,thick,step-.012],variation(stone?p.stone:p.wood,i,.10),[pitch,0,0]);
  if(near&&!stone&&i%2===0)for(const side of [-1,1])
   b.box([side*(W*.5-.23),y(z)+.003,z],[.035,.008,.035],p.iron,[pitch,0,0]);
 }
 const railX=W/2-.10;
 for(const side of [-1,1]){
  const x=side*railX,beamX=side*(W/2-.33);
  b.beam([beamX,y(-L/2)-.22,-L/2],[beamX,y(L/2)-.22,L/2],stone?.34:.21,p.edge);
  const posts=Math.ceil(L/(wet?1.8:2.3));
  for(let i=0;i<=posts;i++){
   const z=-L/2+.10+(L-.20)*i/posts,top=y(z);
   if(stone){
    b.box([x,top+.34,z],[.36,.68,.46],variation(p.stone,i+side*31,.12));
    b.box([x,top+.73,z],[.46,.10,.56],p.stone);
   }else{
    b.box([x,top+.50,z],[.15,1,.15],p.edge);
    b.box([x,top+1.02,z],[.19,.055,.19],p.wood);
    if(near)b.box([x,top+.67,z],[.17,.045,.17],p.iron);
   }
   if(i<posts){
    const z2=-L/2+.10+(L-.20)*(i+1)/posts;
    if(stone){
     b.beam([x,top+.30,z],[x,y(z2)+.30,z2],.29,p.stone,.59);
     b.beam([x,top+.65,z],[x,y(z2)+.65,z2],.40,p.stone,.10);
    }else for(const h of [.48,.91])b.beam([x,top+h,z],[x,y(z2)+h,z2],.085,p.wood,.10);
   }
  }
  if(!stone){
   const piles=Math.ceil(L/(wet?2.8:3.6));
   for(let i=0;i<=piles;i++){
    const z=-L/2+.24+(L-.48)*i/piles,top=y(z)-.15,ground=s.groundAt(beamX,z)-.25;
    if(top>ground){
     b.cylinder([beamX,(top+ground)/2,z],.105,.14,top-ground,p.edge,[0,0,0],6);
     if(near&&wet)b.box([beamX,top-.22,z],[.29,.08,.29],p.iron);
    }
   }
  }
 }
 if(stone){
  // Piers with a cutwater profile, independent of the water height.
  for(const z of [-L*.38,0,L*.38]){
   const top=y(z)-.20,base=s.groundAt(0,z)-.30;
   if(top>base){
    b.box([0,(top+base)/2,z],[W*.65,top-base,1.1],p.stone);
    for(const side of [-1,1])b.box([side*W*.32,(top+base)/2,z],[.53,top-base,.68],p.stone,[0,Math.PI/4,0]);
   }
  }
 }else{
  for(const z of [-L*.30,L*.30])
   b.beam([-W*.37,y(z)-.34,z],[W*.37,y(z)-.34,z],.16,p.edge);
 }
 return b.finish();
}
export type FencePoint={x:number;y:number;z:number;rail:boolean};
/** rail=false is a real gate opening: never fill it with decorative geometry. */
export function pastureArt(points:readonly FencePoint[],region:RegionArt,detail:'near'|'far'='near'){
 const b=new RegionalMeshBuilder(),p=REGIONAL_ART[region],stone=region==='ridge',wet=region==='lake'||region==='lighthouse';
 if(points.length<2)return b.finish();
 for(let i=0;i<points.length;i++){
  const a=points[i]!,c=points[(i+1)%points.length]!;
  const gate=!a.rail||!points[(i+points.length-1)%points.length]!.rail;
  if(stone){
   b.box([a.x,a.y+.57,a.z],[.29,1.18,.29],variation(p.stone,i));
   b.box([a.x,a.y+1.18,a.z],[.38,.12,.38],p.stone);
  }else{
   b.cylinder([a.x,a.y+.55,a.z],gate?.115:.075,gate?.14:.10,1.16,p.edge,[0,0,0],6);
   if(detail==='near')b.box([a.x,a.y+1.14,a.z],[.19,.06,.19],p.wood);
  }
  if(!a.rail)continue;
  const dx=c.x-a.x,dz=c.z-a.z;if(Math.hypot(dx,dz)<.05)continue;
  for(const h of wet?[.38,.76,1.03]:[.44,.90])
   b.beam([a.x,a.y+h,a.z],[c.x,c.y+h,c.z],.09,variation(p.wood,i+h*13),.13);
  if(detail==='near'&&!wet&&i%5===0)b.beam([a.x,a.y+.40,a.z],[c.x,c.y+.90,c.z],.07,p.edge);
 }
 return b.finish();
}
export function hitchingRailArt(region:RegionArt,width=3.6){
 const b=new RegionalMeshBuilder(),p=REGIONAL_ART[region],half=Math.max(1,width/2);
 for(const side of [-1,1]){
  b.box([side*half,.59,0],[.19,1.18,.19],p.edge);
  b.box([side*half,1.20,0],[.23,.06,.23],p.wood);
  b.beam([side*half,.20,0],[side*(half-.45),.78,0],.09,p.edge);
 }
 b.beam([-half-.12,1.05,0],[half+.12,1.05,0],.14,p.wood);
 for(let i=1;i<4;i++)b.ring([-half+i*half/2,1.05,.10],.07,.017,p.iron);
 // Open trough with a visible water surface below its rim.
 const len=half*1.4;
 b.box([0,.18,.55],[len,.16,.46],p.edge);
 for(const side of [-1,1]){
  b.box([0,.34,.55+side*.25],[len,.22,.065],p.wood);
  b.box([side*(len/2-.03),.34,.55],[.065,.22,.56],p.wood);
 }
 b.box([0,.38,.55],[len-.13,.012,.43],0x577b83);
 return b.finish();
}
export function ferryBellArt(region:RegionArt){
 const b=new RegionalMeshBuilder(),p=REGIONAL_ART[region];
 b.box([0,.9,0],[.16,1.8,.16],p.edge);
 b.box([0,1.77,.26],[.15,.14,.65],p.wood);
 b.beam([0,1.30,0],[0,1.70,.42],.085,p.edge);
 b.ring([0,1.62,.49],.055,.014,p.iron,[0,Math.PI/2,0]);
 b.add(new (/* no runtime import cycle */ THREE_LATHE)([new V2(.045,0),new V2(.08,-.04),new V2(.10,-.18),new V2(.16,-.25),new V2(.165,-.28)],12),0xb5a06d,[0,1.56,.49]);
 b.cylinder([0,1.22,.49],.014,.014,.16,p.iron);
 b.cylinder([0,.91,.49],.012,.012,.57,0x877050);
 return b.finish();
}
import {LatheGeometry as THREE_LATHE,Vector2 as V2} from 'three';

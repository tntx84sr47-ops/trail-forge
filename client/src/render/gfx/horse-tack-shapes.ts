import type { TackArtPiece } from './horse-tack-art-spec.ts';
export type TackVec=[number,number,number];
export type TackShape=
 | {kind:'oval';at:TackVec;size:TackVec;rot?:number;color:string}
 | {kind:'tube';points:TackVec[];radius:number;color:string;closed?:boolean}
 | {kind:'drape';rows:TackVec[][];color:string};
export type TackAnchor='body'|'head'|'hoof0'|'hoof1'|'hoof2'|'hoof3';
export interface TackPart {anchor:TackAnchor;shape:TackShape}
/** Procedural horse uses +X forward, Y up, Z lateral. Head and hoof
 * anchors are local to the actual animated joints. Art units only. */
export function tackShapes(piece:TackArtPiece,detail:'near'|'mid'):TackPart[]{
 const {slot,set,grade,wear}=piece,parts:TackPart[]=[];
 const leather=set==='work'?'#805e41':set==='trail'?'#68442d':'#54362c';
 const cloth=set==='work'?'#82775a':set==='trail'?'#496054':'#8c3943';
 const trim=set==='parade'?'#c3a363':grade>=3?'#a4a298':'#87735a';
 const metal=set==='parade'?'#b9a372':set==='work'?'#83664b':'#9b9c96';
 const edge='#3f2d25';
 const oval=(anchor:TackAnchor,at:TackVec,size:TackVec,color:string,rot=0)=>parts.push({anchor,shape:{kind:'oval',at,size,color,rot}});
 const tube=(anchor:TackAnchor,points:TackVec[],radius:number,color:string,closed=false)=>parts.push({anchor,shape:{kind:'tube',points,radius,color,closed}});
 const drape=(anchor:TackAnchor,rows:TackVec[][],color:string)=>parts.push({anchor,shape:{kind:'drape',rows,color}});
 const near=detail==='near';
 if(slot==='saddle'){
   // Contoured seat, raised pommel and rounded cantle, separate skirt and girth.
   oval('body',[.005,1.65,0],[.34,.10,.25],leather);
   oval('body',[.22,1.77,0],[.10,.14,.19],leather);
   oval('body',[-.25,1.76,0],[.10,.14,.25],leather,-.23);
   for(const s of [-1,1]){
     oval('body',[-.035,1.51,s*.27],[.34,.085,.10],leather);
     tube('body',[[.10,1.63,s*.25],[.10,1.47,s*.39],[.08,1.23,s*.43],[.06,.98,s*.31]],.026,edge);
     if(near)tube('body',[[-.29,1.67,s*.17],[0,1.64,s*.23],[.24,1.70,s*.16]],.008,trim);
   }
   if(set==='trail')oval('body',[.24,1.91,0],[.055,.07,.055],edge);
 }else if(slot==='blanket'){
   for(const s of [-1,1]){
     const rows:TackVec[][]=[[-.45,-.15,.20,.42].map(x=>[x,1.61,s*.08] as TackVec),[-.46,-.17,.19,.43].map(x=>[x,1.52,s*.29] as TackVec),[-.43,-.17,.19,.40].map(x=>[x,1.33,s*.41] as TackVec)];
     drape('body',rows,cloth);
     tube('body',rows[2]!,.014,trim);
     if(near&&set==='parade')tube('body',rows[1]!,.009,trim);
   }
 }else if(slot==='stirrups'){
   for(const s of [-1,1]){
     tube('body',[[.01,1.63,s*.24],[.03,1.37,s*.44],[.04,1.14,s*.47]],.017,leather);
     tube('body',[[.04,1.15,s*.47],[-.04,1.11,s*.47],[-.065,.99,s*.47],[.04,.96,s*.47],[.135,.99,s*.47],[.12,1.11,s*.47]],.018,metal,true);
   }
 }else if(slot==='saddlebags'){
   for(const s of [-1,1]){
     oval('body',[-.46,1.37,s*.38],[.21,.22,.12],set==='work'?cloth:leather);
     oval('body',[-.45,1.50,s*.40],[.22,.072,.13],leather);
     tube('body',[[-.57,1.56,s*.33],[-.55,1.42,s*.50],[-.55,1.24,s*.45]],.016,edge);
     if(near)oval('body',[-.55,1.40,s*.507],[.027,.03,.012],trim);
   }
   oval('body',[-.55,1.77,0],[.14,.115,.28],cloth);
   if(near)for(const z of [-.14,.14])tube('body',[[-.66,1.75,z],[-.55,1.88,z],[-.43,1.75,z],[-.55,1.65,z]],.012,edge,true);
 }else if(slot==='bridle'){
   for(const s of [-1,1]){
     tube('head',[[-.08,.13,s*.13],[.03,.08,s*.165],[.15,-.035,s*.12],[.32,-.07,s*.10]],.013,set==='work'?trim:leather);
     tube('head',[[.13,.10,s*.12],[.19,.08,s*.14],[.21,-.04,s*.13]],.012,leather);
     if(near)oval('head',[.23,-.08,s*.116],[.032,.032,.012],metal);
   }
   tube('head',[[.30,-.04,-.11],[.30,.035,-.07],[.31,.06,0],[.30,.035,.07],[.30,-.04,.11]],.014,leather);
   tube('head',[[-.07,.105,-.13],[-.08,.18,0],[-.07,.105,.13]],.013,leather);
 }else if(slot==='barding'){
   for(const s of [-1,1]){
     drape('body',[
       [[-.93,1.46,s*.26],[-.57,1.65,s*.20],[-.33,1.54,s*.32]],
       [[-.98,1.28,s*.35],[-.57,1.40,s*.46],[-.29,1.31,s*.42]],
       [[-.82,1.09,s*.33],[-.56,1.07,s*.40],[-.34,1.09,s*.34]]
     ],cloth);
     if(near&&set!=='parade')for(let i=0;i<3;i++)oval('body',[-.82+i*.22,1.34,s*.43],[.095,.14,.045],leather);
     tube('body',[[.30,1.48,s*.32],[.61,1.35,s*.34],[.72,1.19,s*.21]],.028,trim);
   }
 }else if(slot==='head'){
   if(piece.id==='leather_champron'){
     oval('head',[.09,.135,0],[.20,.07,.13],leather,-.30);
     if(near)tube('head',[[-.055,.18,0],[.09,.206,0],[.23,.10,0]],.011,trim);
   }else{
     for(let i=0;i<(near?5:3);i++){
       const z=(i-2)*.035;
       tube('head',[[-.06,.17,z],[-.12,.30,z],[-.22,.40-i*.012,z*1.5]],.014,cloth);
     }
     oval('head',[-.055,.19,0],[.07,.035,.11],trim);
   }
 }else if(slot==='horseshoes'&&near){
   for(let i=0;i<4;i++){
     const p:TackVec[]=[];
     for(let j=0;j<=10;j++){const a=(.19+1.62*j/10)*Math.PI;p.push([Math.cos(a)*.077,-1.127,Math.sin(a)*.078]);}
     tube(('hoof'+i) as TackAnchor,p,.012,piece.id==='silver_shoes'?'#c2c5c0':'#757776');
   }
 }
 // Condition is a paint input; broken gear stays visible, never grants stats.
 if(wear)for(const p of parts){const color=p.shape.color;const a=Number.parseInt(color.slice(1),16);const k=wear*.11;const q=[(a>>16)&255,(a>>8)&255,a&255].map((v,i)=>Math.round(v*(1-k)+[66,55,43][i]!*k));p.shape.color='#'+q.map(v=>v.toString(16).padStart(2,'0')).join('');}
 return parts;
}

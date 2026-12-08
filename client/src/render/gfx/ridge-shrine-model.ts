/** Ridge shrine vertical slice. All coordinates in existing lantern local metres.
 * Full replacement of the primitive architectural shell, not an overlay.
 * Existing interaction radius, crystal anchor (0,2.64,0), light and quest remain.
 * Data is intentionally plain so offline QA can evaluate the exact recipe. */
export type RidgeColor='stone'|'light'|'dark'|'bronze'|'gold';
export type RidgePiece=
 | {shape:'lathe';profile:number[][];sides:number;x:number;z:number;angle:number;color:RidgeColor}
 | {shape:'block';x:number;y:number;z:number;w:number;h:number;d:number;angle:number;color:RidgeColor}
 | {shape:'arch';angle:number;radius:number;centerY:number;rise:number;depth:number;thickness:number;segment:number;segments:number;color:RidgeColor}
 | {shape:'gem';x:number;y:number;z:number;w:number;h:number;d:number;angle:number;color:RidgeColor};
export const RIDGE_PALETTE:Record<RidgeColor,string>={stone:'#8c8a7c',light:'#b4ac96',dark:'#575e59',bronze:'#806c44',gold:'#c4a76b'};
export function ridgeShrinePieces():RidgePiece[]{
 const p:RidgePiece[]=[];
 const lathe=(profile:number[][],sides:number,color:RidgeColor,x=0,z=0,angle=Math.PI/8)=>p.push({shape:'lathe',profile,sides,x,z,angle,color});
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:RidgeColor,angle=0)=>p.push({shape:'block',x,y,z,w,h,d,angle,color});
 const gem=(x:number,y:number,z:number,w:number,h:number,d:number,color:RidgeColor,angle=0)=>p.push({shape:'gem',x,y,z,w,h,d,angle,color});
 // Stepped octagonal plinth, bevels, recessed seams and contrasting inset band.
 lathe([[.0,0],[.84,0],[.91,.06],[.91,.14],[.84,.20],[.77,.20],[.77,.24],[.72,.29],[0,.29]],8,'stone');
 lathe([[.0,.29],[.72,.29],[.76,.33],[.76,.38],[.68,.44],[.63,.44],[.63,.50],[0,.50]],8,'light');
 lathe([[0,.50],[.57,.50],[.60,.54],[.60,.61],[.54,.65],[0,.65]],8,'dark');
 lathe([[0,.65],[.49,.65],[.53,.69],[.49,.74],[0,.74]],8,'bronze');
 // Solid lower pedestal. Each of the four faces receives a sunken framed relief.
 lathe([[0,.73],[.40,.73],[.44,.79],[.44,1.45],[.47,1.50],[.47,1.56],[0,1.56]],8,'stone');
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2,s=Math.sin(a),q=Math.cos(a),r=.409;
   box(s*r,1.14,q*r,.42,.58,.038,'dark',a);
   box(s*(r+.019),1.14,q*(r+.019),.34,.49,.019,'light',a);
   gem(s*(r+.036),1.14,q*(r+.036),.17,.27,.042,'bronze',a);
   for(const k of [-1,1])box(s*(r+.030)+q*k*.188,1.14,q*(r+.030)-s*k*.188,.023,.54,.035,'bronze',a);
 }
 // Carved column shafts. Profile turns create foot, torus, fluting silhouette,
 // entasis, capital, and abacus with actual depth rather than stacked cuboids.
 for(let i=0;i<4;i++){
   const a=Math.PI/4+i*Math.PI/2,x=Math.sin(a)*.54,z=Math.cos(a)*.54;
   lathe([[0,.72],[.165,.72],[.18,.76],[.18,.83],[.145,.88],[.14,.94],[0,.94]],8,'light',x,z,a);
   lathe([[0,.94],[.106,.94],[.112,1.18],[.107,1.59],[.089,2.21],[.094,2.27],[0,2.27]],12,'stone',x,z,a);
   for(let j=0;j<6;j++){const b=j*Math.PI/3+a;
     box(x+Math.sin(b)*.104,1.60,z+Math.cos(b)*.104,.018,1.17,.018,'light',b);
   }
   lathe([[0,2.22],[.10,2.22],[.13,2.27],[.13,2.34],[.17,2.40],[.17,2.47],[0,2.47]],8,'light',x,z,a);
   lathe([[0,2.46],[.18,2.46],[.19,2.49],[.19,2.53],[0,2.53]],8,'bronze',x,z,a);
 }
 // Four open arcades: carved voussoirs with gaps, no solid wall across crystal.
 for(let side=0;side<4;side++)for(let i=0;i<9;i++)p.push({shape:'arch',angle:side*Math.PI/2,radius:.382,centerY:2.35,rise:1.52,depth:.085,thickness:.115,segment:i,segments:9,color:i===4?'bronze':i%3===0?'light':'stone'});
 // Upper entablature, layered cornice and a steep ribbed stone crown.
 lathe([[0,3.11],[.61,3.11],[.63,3.15],[.63,3.21],[.57,3.26],[0,3.26]],8,'light');
 lathe([[0,3.26],[.56,3.26],[.59,3.30],[.59,3.34],[.53,3.38],[0,3.38]],8,'bronze');
 lathe([[0,3.38],[.54,3.38],[.50,3.47],[.37,3.63],[.17,3.77],[.075,3.81],[0,3.81]],8,'stone');
 for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4;gem(Math.sin(a)*.46,3.46,Math.cos(a)*.46,.095,.23,.055,'light',a);}
 lathe([[0,3.79],[.08,3.79],[.105,3.83],[.08,3.87],[0,3.87]],8,'bronze');
 gem(0,3.90,0,.10,.15,.10,'gold');
 return p;
}

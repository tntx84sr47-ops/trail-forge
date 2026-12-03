import type {BossPart} from './boss-recipes';
type V=[number,number,number];
export interface KeeperMesh { positions:number[]; indices:number[] }
export type KeeperPart=BossPart & { mesh?:KeeperMesh; phaseEnd?:1|2|3; pivot?:V; surface?:3|5 };
const tau=Math.PI*2;
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:V):V=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n) as V;};
/** Tapered organic mesh with oriented rings, closed ends. */
function tube(points:V[],radii:number[],n=8):KeeperMesh{const positions:number[]=[],indices:number[]=[];points.forEach((p,j)=>{const t=unit(sub(points[Math.min(j+1,points.length-1)]!,points[Math.max(j-1,0)]!));const u=unit(cross(t,Math.abs(t[1])>.9?[1,0,0]:[0,1,0]));const v=cross(t,u);for(let k=0;k<n;k++){const a=k*tau/n,r=radii[j]!;positions.push(...p.map((x,i)=>x+r*(Math.cos(a)*u[i]!+Math.sin(a)*v[i]!)));}});for(let j=0;j<points.length-1;j++)for(let k=0;k<n;k++){const a=j*n+k,b=j*n+(k+1)%n,c=a+n,d=b+n;indices.push(a,b,c,b,d,c);}for(let k=1;k<n-1;k++){indices.push(0,k+1,k);const a=(points.length-1)*n;indices.push(a,a+k,a+k+1);}return{positions,indices};}
function dome(rx:number,rz:number,y:number,h:number):KeeperMesh{const positions:number[]=[],indices:number[]=[],n=24,m=5;for(let j=0;j<=m;j++){const a=(Math.PI/2)*j/m;for(let k=0;k<n;k++){const t=k*tau/n;positions.push(rx*Math.cos(a)*Math.cos(t),y+h*Math.sin(a),rz*Math.cos(a)*Math.sin(t));}}for(let j=0;j<m;j++)for(let k=0;k<n;k++){const a=j*n+k,b=j*n+(k+1)%n,c=a+n,d=b+n;if(j===m-1)indices.push(a,c,b);else indices.push(a,c,b,b,c,d);}return{positions,indices};}
const bark='#76533e',root='#503b43',moss='#78884c',leaf='#a5ad58',gold='#c99b54',murk='#7652aa',light='#ffe2a0',glass='#a9d5d9';
export const MIRROR_ANGLES=[0,Math.PI/2,Math.PI,Math.PI*1.5] as const;
export function keeperRecipe(id:'boss_mirror_keeper'|'boss_lost_lights_turtle'){
 const parts:KeeperPart[]=[],sockets:Record<string,V>={};
 const p=(shape:BossPart['shape'],pos:V,size:V,color:string,phase?:1|2|3,phaseEnd?:1|2|3,glow=0,rx=0,rz=0,socket?:string,limb=-1)=>{parts.push({shape,x:pos[0],y:pos[1],z:pos[2],w:size[0],h:size[1],d:size[2],color,limb,mode:0,glow,rx,rz,phase,phaseEnd,socket});if(socket)sockets[socket]=pos;};
 const mesh=(g:KeeperMesh,c:string,phase?:1|2|3,phaseEnd?:1|2|3,glow=0,limb=-1)=>{parts.push({shape:'box',x:0,y:0,z:0,w:1,h:1,d:1,color:c,limb,mode:0,glow,rx:0,rz:0,phase,phaseEnd,mesh:g});};
 const twig=(a:V,b:V,c:V,r:number,col=bark)=>mesh(tube([a,b,c],[r,r*.65,r*.12],7),col);
 const leaves=(x:number,y:number,z:number,s:number,tilt:number,phase?:1|2|3)=>{const a:V=[x-s*.55,y,z-s*.25],b:V=[x+s*.45,y+tilt*s,z+s*.35],c:V=[x-s*.12,y+s*.12,z+s*.38],d:V=[x+s*.08,y-s*.08,z-s*.38],e:V=[x,y+s*.1,z];mesh({positions:[...a,...b,...c,...d,...e],indices:[0,2,4,2,1,4,1,3,4,3,0,4,4,2,0,4,1,2,4,3,1,4,0,3]},phase===3?light:leaf,phase);};
 const eyes=(y:number,z:number,x:number)=>{for(const s of [-1,1]){p('oval',[s*x,y,z],[.22,.17,.12],'#2c252e',undefined,undefined,0,0,0);p('oval',[s*x,y+.015,z+.065],[.10,.10,.045],light,undefined,undefined,1);p('oval',[s*x-.022,y+.04,z+.089],[.035,.035,.02],'#fff5d6',undefined,undefined,1);}};
 let height:number;
 if(id==='boss_mirror_keeper'){
 height=5.6;
 // Deliberately unlike a deer: upright masked mangrove spirit, six buttress roots.
 mesh(tube([[0,.4,0],[0,1.4,0],[0,2.8,-.15],[0,3.55,.12]],[.85,.65,.92,.43],12),bark);
 for(let i=0;i<6;i++){const a=i*tau/6,x=Math.cos(a),z=Math.sin(a);mesh(tube([[x*.45,2.35,z*.45],[x*.92,1.15,z*.92],[x*1.6,.38,z*1.6],[x*2.4,.09,z*2.4]],[.27,.23,.18,.055],8),i%2?root:bark);twig([x*1.1,.7,z*1.1],[x*1.65,.3,z*1.1],[x*2.15,.06,z*.85],.13);}
 p('oval',[0,3.75,.32],[1.02,1.12,.81],root);p('oval',[0,3.63,.70],[.80,.79,.32],'#bc9b70');p('cone',[0,3.37,.8],[.38,.39,.32],bark,undefined,undefined,0,Math.PI);eyes(3.83,.88,.23);
 for(const s of [-1,1]){mesh(tube([[s*.48,3.35,0],[s*1.15,3.85,-.1],[s*1.8,4.55,-.3],[s*1.55,5.25,-.2]],[.23,.18,.105,.035],8),bark);twig([s*1.15,3.85,-.1],[s*1.85,3.85,.2],[s*2.35,4.3,.35],.12);for(let j=0;j<4;j++)p('oval',[s*(1.45+j*.22),4.45+(j%2)*.22,-.13],[.36,.09,.22],j%2?leaf:moss,undefined,undefined,0,0,s*.35);}
 for(const sign of [-1,1])for(let j=0;j<4;j++){const x=sign*(.55+j*.45),y=4.0+j*.29,z=-.12+(j%2)*.35;mesh(tube([[x,y,z],[x+sign*.27,y+.32,z+.08],[x+sign*.44,y+.15,z+.2],[x+sign*.39,y-.22,z+.25]],[.08,.06,.04,.014],6),j%2?root:gold);for(let k=0;k<3;k++)leaves(x+sign*.23*k,y+.18-k*.17,z+.16,.39,sign*.25);}
 for(let j=0;j<7;j++){const a=j*tau/7;mesh(tube([[Math.cos(a)*.53,2.94,Math.sin(a)*.53],[Math.cos(a+.3)*.94,2.1,Math.sin(a+.3)*.94],[Math.cos(a+.8)*.66,1.22,Math.sin(a+.8)*.66]],[.045,.065,.018],6),j%2?gold:root);}
 p('cone',[0,4.36,.21],[.48,.8,.46],glass,undefined,undefined,1);p('cone',[0,3.98,.21],[.48,.48,.46],glass,undefined,undefined,1,Math.PI);
 // Six framed surfaces; the clear state replaces the clouded surface instead of overlapping it.
 for(let i=0;i<6;i++){const x=(i%3-1)*1.62,y=i<3?1.55:2.65,z=i<3?1.45:.95;const name='mirror_'+(i+1);const ring:V[]=[];for(let j=0;j<=12;j++){const a=j*tau/12;ring.push([x+Math.cos(a)*.53,y+Math.sin(a)*.69,z]);}mesh(tube(ring,ring.map(()=>.065),5),gold);Object.assign(parts[parts.length-1]!,{socket:name,pivot:[x,y,z]});p('oval',[x,y,z],[.96,1.25,.13],'#574d6d',1,i<3?1:2,0,0,0,name);Object.assign(parts[parts.length-1]!,{surface:3,pivot:[x,y,z]});p('oval',[x,y,z],[.96,1.25,.13],glass,1,i<3?1:2,0,0,0,name);Object.assign(parts[parts.length-1]!,{surface:5,pivot:[x,y,z]});p('oval',[x,y,z],[.96,1.25,.13],glass,i<3?2:3,undefined,0,0,0,name);Object.assign(parts[parts.length-1]!,{pivot:[x,y,z]});p('oval',[x-.18,y+.22,z+.08],[.12,.43,.025],'#e2f5e9',i<3?2:3,undefined,.25,0,-.28,name);Object.assign(parts[parts.length-1]!,{pivot:[x,y,z]});sockets[name]=[x,y,z];if(i<3){p('oval',[x+.24,y-.3,z+.10],[.12,.12,.12],murk,1,1,1);}else{p('oval',[x+.21,y-.3,z+.1],[.12,.12,.12],murk,1,2,1);} }
 for(let i=0;i<3;i++){const x=(i-1)*1.62;mesh(tube([[x,1.55,1.55],[x*.5,2.2,1.9],[0,3.12,1.05]],[.035,.035,.025],5),light,2,undefined,1);mesh(tube([[x,2.65,1.03],[x*.5,3.1,1.48],[0,4.05,.5]],[.035,.035,.025],5),light,3,undefined,1);}
 for(let i=0;i<8;i++){const a=i*tau/8;p('oval',[2*Math.cos(a),.16,2*Math.sin(a)],[.21,.19,.21],light,3,undefined,1);}
 sockets.mouth=[0,3.42,.9];sockets.weak_point=[0,4.36,.21];sockets.tail=[0,.25,-2.4];
 }else{
 height=4.15;
 // Flat playable deck stays identical in all phases, collision belongs to caller.
 p('oval',[0,.83,0],[6.8,1.35,8.2],'#54443b');mesh(dome(3.45,4.05,1.05,1.63),'#9b7951');
 p('box',[0,2.63,0],[3.8,.16,4.2],'#a88e67');
 for(let z=-2;z<=2;z++)for(let x=-1;x<=1;x++){p('box',[x*1.2,2.73,z*.78],[1.14,.08,.72],(x+z)%2?'#b59a73':'#947d61');}
 // G7-E: static inlaid compass rose on the existing deck; no protruding collision or movement.
 const inlayY=2.775;
 for(let i=0;i<8;i++){const a=i*tau/8,b=a+tau/8;const at=(r:number,t:number):V=>[r*Math.cos(t),inlayY,r*Math.sin(t)];const va=[...at(.68,a),...at(.78,a),...at(.78,b),...at(.68,b)];mesh({positions:va,indices:[0,2,1,0,3,2]},i%2?'#d6ba84':'#c6a371');const p0=at(.13,a),p1=at(.54,a+.13),p2=at(.76,a),p3=at(.54,a-.13);mesh({positions:[...p0,...p1,...p2,...p3],indices:[0,2,1,0,3,2]},i%2?'#ad9b77':'#ded2a7');}
 // Shell scutes and a crenulated moss rim.
 // Raised hexagonal scutes hug the shell surface; no overlapping sphere blobs.
 for(let row=0;row<2;row++){const n=16;for(let i=0;i<n;i++){const t=i*tau/n+row*tau/(2*n),lat=.21+row*.36;const pos:number[]=[],idx:number[]=[];const at=(u:number,v:number,r:number)=>[ (3.45+r)*Math.cos(v)*Math.cos(u),1.05+(1.63+r)*Math.sin(v),(4.05+r)*Math.cos(v)*Math.sin(u) ];pos.push(...at(t,lat,.09));for(let j=0;j<6;j++){const a=j*tau/6;pos.push(...at(t+.185*Math.cos(a),lat+.19*Math.sin(a),.035));}for(let j=0;j<6;j++)idx.push(0,1+(j+1)%6,1+j);mesh({positions:pos,indices:idx},['#c09b64','#8f714e','#a68555','#b08a5a'][(i+row)%4]!);if(i%2===0){const a=at(t,lat+.11,.16);leaves(a[0]!,a[1]!,a[2]!,.46,.2);leaves(a[0]!+.13,a[1]!+.04,a[2]!-.15,.32,-.2);}}}

 mesh(tube([[0,.85,2.9],[0,1.0,3.65],[0,1.42,4.30],[0,1.8,4.73]],[.72,.61,.48,.38],12),'#9d895b');p('oval',[0,1.89,4.82],[1.18,.85,1.3],'#b39a67');p('oval',[0,1.67,5.25],[.99,.33,.7],'#cbb580');eyes(2.02,5.34,.38);p('oval',[0,1.91,5.46],[.10,.06,.08],'#6b5843');
 for(const s of [-1,1])for(const z of [-2.15,2.1]){mesh(tube([[s*2.3,.99,z],[s*3.0,.64,z+.12],[s*3.45,.28,z+.58]],[.55,.46,.34],9),'#998355');p('oval',[s*3.45,.23,z+.64],[1.02,.43,.89],'#a68e5d');for(let k=0;k<3;k++)p('cone',[s*3.45+(k-1)*.25,.19,z+1.02],[.16,.25,.23],'#e2c99a',undefined,undefined,0,Math.PI/2);}
 mesh(tube([[0,.8,-3.7],[0,.52,-4.3],[.22,.34,-4.9]],[.36,.21,.025],8),'#8c7952');
 for(const s of [-1,1]){const x=s*2.05,z=s*1.45;mesh(tube([[x,2.23,z],[x+.12,3.04,z],[x-.12,3.53,z]],[.19,.13,.06],8),bark);for(let j=0;j<3;j++){const a=j*tau/3;twig([x,3.04,z],[x+Math.cos(a)*.40,3.48,z+Math.sin(a)*.4],[x+Math.cos(a)*.7,3.7,z+Math.sin(a)*.7],.10);p('oval',[x+Math.cos(a)*.54,3.72,z+Math.sin(a)*.54],[.95,.55,.84],j%2?leaf:moss);}}
 for(let i=0;i<6;i++){const a=i*tau/6,x=Math.cos(a)*2.38,z=Math.sin(a)*2.85;const name='light_'+(i+1);const fx=x*1.39,fz=z*1.39;p('oval',[fx,1.61,fz],[.64,.48,.64],'#413943');p('oval',[fx*1.035,1.62,fz*1.035],[.25,.25,.25],i===5?'#73529a':light,1,1,i===5?0:1,0,0,name);p('oval',[fx*1.035,1.62,fz*1.035],[.27,.27,.27],i===5?murk:light,2,2,1,0,0,name,-2);p('oval',[fx*1.06,1.89,fz*1.06],[.30,.30,.30],light,3,undefined,1,0,0,name);sockets[name]=[fx*1.035,1.62,fz*1.035];if(i<5){mesh(tube([[x,2.04,z],[x*.96,2.47,z],[x*.87,2.77,z+.2],[x*.73,2.63,z+.4]],[.24,.16,.08,.016],7),murk,1,2);mesh(tube([[x,2.18,z],[x*1.1,2.54,z-.2],[x*1.16,2.64,z-.38]],[.10,.07,.012],5),root,1,2);}}
 for(let i=0;i<8;i++){const a=i*tau/8;const x=4*Math.cos(a),z=4.7*Math.sin(a);p('oval',[x,.13,z],[1.25,.07,.38],'#6f9eae',undefined,undefined,0,0,0,undefined,-2);p('oval',[x*.86,1.06,z*.86],[1.1,.25,.45],murk,2,2,0,0,0,undefined,-2);p('oval',[x*.71,2.19,z*.71],[.21,.19,.21],light,3,undefined,1);}
 for(let j=0;j<12;j++){const a=j*tau/12;leaves(2.7*Math.cos(a),2.24,3.05*Math.sin(a),.27,.2,3);}
 sockets.arena=[0,2.81,0];sockets.mouth=[0,1.7,5.5];sockets.tail=[.22,.34,-4.9];sockets.weak_point=[0,2.78,0];
 }
 return {id,height,parts,sockets,attacks:[]};
}

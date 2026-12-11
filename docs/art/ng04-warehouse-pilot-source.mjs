export const warehouseSource="function warehouseDoor(m,w,h,opened){\n const t=m.p('main'),top=h+.02;\n reveal(t,w,0,top);\n for(const sx of [-1,1])t.box(sx*(w/2+.07),top/2,.015,.14,top+.08,.10,C.timber);\n t.box(0,top+.045,.015,w,.09,.10,C.timber);\n for(const sx of [-1,1])m.at(sx*(w/2-.045),0,-.035,opened?sx*Math.PI/2:0,()=>{\n  const q=m.p('main'),lw=w/2-.055,x=-sx*lw/2;\n  q.box(x,h/2,0,lw,h-.035,.075,C.door);\n  for(let k=1;k<5;k++)q.box(x-lw/2+k*lw/5,h/2,.043,.014,h-.10,.012,C.doorDk);\n  for(const y of [h*.28,h*.76])q.box(x,y,.05,lw-.08,.065,.025,C.iron);\n  q.box(-sx*(lw-.09),h*.5,.065,.05,.05,.04,C.iron);\n });\n m.p('main');\n for(let i=0;i<3;i++){const top=-.30+(i+1)*.34/3,z=.72-i*.28;t.box(0,(top-.30)/2,z,w+.32,top+.30,.28,C.stone);}\n t.box(0,-.13,.08,w+.32,.34,.44,C.stone);\n}\nfunction fitWarehouseRoom(m){\n const floor=.34,t=m.p('main'),wood=C.timberLt,dark=C.timber,burlap=srgb(0x9e8962);\n for(const [x,z,rot,w,holes] of [[0,1.91,0,4.8,[[-.75,.75,0,2.14]]],[0,-1.91,Math.PI,4.8,[]],[2.4,0,Math.PI/2,3.82,[]],[-2.4,0,-Math.PI/2,3.82,[]]])m.at(x,.30,z,rot,()=>{\n  const wall=m.p('wall'),q=m.p('main');\n  for(const [l,r,b,h] of facadeSubtract([-w/2,w/2,.02,2.38],holes))wall.quad([r,b,0],[l,b,0],[l,h,0],[r,h,0],C.white);\n  for(const [l,r,b,h] of facadeSubtract([-w/2,w/2,.04,.14],holes))q.box((l+r)/2,(b+h)/2,-.012,r-l,h-b,.024,dark);\n });\n m.p('main');\n // Continuous subfloor supports seams, 3mm below board tops.\n t.box(0,floor-.0475,0,4.8,.089,3.82,wood);\n for(let i=0;i<16;i++){const w=.30,x=-2.4+(i+.5)*w;t.box(x,floor-.045,0,w-.004,.09,3.82,shade(wood,.82+.20*hash(130+i)));t.box(x,2.695,0,w-.004,.05,3.82,shade(dark,.86+.20*hash(150+i)));}\n // Loft remains exterior decoration; no accessible upper floor or ladder invented.\n // Closed barrel shell, stave variation and separate metal hoops.\n function barrel(x,y,z,r,h,seed){\n  const n=12,prof=[[.84,0],[.91,.10],[1,.38],[1,.62],[.91,.90],[.84,1]];\n  const p=(k,i)=>{const [rr,yy]=prof[k],a=2*Math.PI*i/n;return [x+r*rr*Math.cos(a),y+h*yy,z+r*rr*Math.sin(a)];};\n  for(let k=0;k<prof.length-1;k++)for(let i=0;i<n;i++)t.quad(p(k,i),p(k+1,i),p(k+1,i+1),p(k,i+1),shade(wood,.83+.22*hash(seed+i*7)));\n  for(let i=0;i<n;i++){t.tri([x,y,z],p(0,i),p(0,i+1),dark);t.tri([x,y+h,z],p(5,i+1),p(5,i),wood);}\n  for(const [y0,rr] of [[.10,.925],[.38,1.012],[.62,1.012],[.90,.925]])for(let i=0;i<n;i++){const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;const q=(ang,yy)=>[x+r*rr*Math.cos(ang),y+h*y0+yy,z+r*rr*Math.sin(ang)];t.quad(q(a,-.018),q(a,.018),q(b,.018),q(b,-.018),C.iron);}\n }\n // Filled, tied sack silhouette with closed pole triangles, no physical cloth simulation.\n function sack(x,y,z,rx,rz,h,seed){\n  const n=10,prof=[[0,0],[.68,.035],[.96,.22],[1,.48],[.84,.76],[.43,.92],[.29,1],[0,1.03]];\n  const p=(k,i)=>{const [r,yy]=prof[k],a=i*2*Math.PI/n,j=1+.05*Math.sin(i*1.9+seed);return [x+rx*r*j*Math.cos(a),y+h*yy,z+rz*r*j*Math.sin(a)];};\n  for(let k=0;k<prof.length-1;k++)for(let i=0;i<n;i++){const a=p(k,i),b=p(k+1,i),c=p(k+1,i+1),d=p(k,i+1),col=shade(burlap,.88+.20*hash(seed+i*5+k*11));if(!prof[k][0])t.tri(a,b,c,col);else if(!prof[k+1][0])t.tri(a,b,d,col);else t.quad(a,b,c,d,col);}\n  t.box(x,y+h*.96,z,rx*.63,.025,rz*.63,dark);\n }\n // Two side rows and an unobstructed central aisle.\n for(const z of [-1.23,-.34,.55])barrel(-1.80,floor,z,.31,.77,Math.round((z+2)*100));\n // Raised slatted pallet and sacks, with separate silhouettes.\n for(const z of [-1.50,-.50])t.box(1.73,floor+.045,z,.94,.09,.09,dark);\n for(let i=0;i<5;i++)t.box(1.36+i*.185,floor+.11,-1,.175,.065,1.15,shade(wood,.86+.16*hash(200+i)));\n for(const [x,z,k] of [[1.46,-1.32,1],[1.99,-1.29,2],[1.46,-.75,3],[1.99,-.72,4]])sack(x,floor+.143,z,.245,.255,.61,k);\n sack(1.72,floor+.74,-1.0,.28,.27,.48,9);\n // Two plank crates near front right, not stacked into doorway.\n for(const z of [.44,1.22]){\n  t.box(1.75,floor+.035,z,.80,.07,.62,dark);\n  for(let i=0;i<4;i++){const yy=floor+.115+i*.115;for(const s of [-1,1]){t.box(1.75,yy,z+s*.29,.80,.105,.045,wood);t.box(1.75+s*.38,yy,z,.045,.105,.56,wood);}}\n  for(const x of [1.38,2.12])for(const dz of [-.28,.28])t.box(x,floor+.29,z+dz,.075,.57,.075,dark);\n }\n // Rear inspection shelf, preserve aisle width and access to both sides.\n t.box(0,floor+.82,-1.55,1.18,.075,.48,wood);\n for(const x of [-.49,.49])t.box(x,floor+.40,-1.55,.09,.80,.39,dark);\n}\n";
export function warehouseVariant(src,opened,source){
 const es=[
 ["function cottage(opts) {",source+"\nfunction cottage(opts) {"],
 ["const front=[[doorX-.425,doorX+.425,0,1.62],...wxs.map(x=>win(x,.55,.65))];","const pilot=opts.warehousePilot===true,dw=pilot?1.50:.85,dh=pilot?2.12:1.6;\n  const front=[[doorX-dw/2,doorX+dw/2,0,dh+.02],...wxs.map(x=>win(x,.55,.65))];"],
 ["m.at(doorX,found,d/2,0,()=>recessedDoor(m,.85,1.6,doubleDoor));",`m.at(doorX,found,d/2,0,()=>pilot?warehouseDoor(m,dw,dh,${opened}):recessedDoor(m,.85,1.6,doubleDoor));`],
 ["bld('barn', cottage({ w: 5.0, d: 4.0, h: 2.6, rise: 1.5, windowsFront: 0, door: 'center', doubleDoor: true, palette: C.thatch, shutter: C.shutters[2], hayLoft: true, sideWindows: false }));","const warehousePilot=cottage({ warehousePilot:true,w:5.0,d:4.0,h:2.6,rise:1.5,windowsFront:0,door:'center',doubleDoor:true,palette:C.thatch,shutter:C.shutters[2],hayLoft:true,sideWindows:false });\nfitWarehouseRoom(warehousePilot);\nbld('barn',warehousePilot);"]
 ];for(const [a,b] of es){if(src.split(a).length!==2)throw Error("drift "+a);src=src.replace(a,b);}return src;
}
export const layout={
  "floor": 0.34,
  "inner": {
    "x0": -2.4,
    "x1": 2.4,
    "z0": -1.91,
    "z1": 1.91
  },
  "anchors": {
    "entry": [
      0,
      1.48
    ],
    "barrels": [
      -1.05,
      -0.34
    ],
    "sacks": [
      0.82,
      -1
    ],
    "crates": [
      0.93,
      0.82
    ],
    "inspection": [
      0,
      -0.8
    ],
    "exit": [
      0,
      1.48
    ]
  }
};
export function doorAudit(c,o){
 const rad=.35,foot=.34,h=1.75,center=0;
 // Vertical body cross-sections crossing the plane: exact triangle intersection with each horizontal slice,
 // projected to XZ segments, tested against standing cylindrical proxy.
 function slices(model,y){const segments=[];for(const [key,p] of model.prims)for(let i=0;i<p.pos.length;i+=9){const v=[p.pos.slice(i,i+3),p.pos.slice(i+3,i+6),p.pos.slice(i+6,i+9)];if(y<Math.min(...v.map(p=>p[1]))||y>Math.max(...v.map(p=>p[1])))continue;const hits=[];for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y)){const t=(y-a[1])/(b[1]-a[1]);hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);}}if(hits.length===2)segments.push(hits);}return segments;}
 function dist(x,z,[a,b]){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz);}
 let samples=0,blockedClosed=0,blockedOpen=0,minOpen=Infinity,firstBad=null;
 for(let iy=0;iy<=34;iy++){const y=foot+.05+iy*(h-.05)/34,cs=slices(c,y),os=slices(o,y);for(let j=0;j<=72;j++){const z=3.28-j*.025,x=center;const cd=Math.min(...cs.map(s=>dist(x,z,s))),od=Math.min(...os.map(s=>dist(x,z,s)));samples++;if(cd<rad)blockedClosed++;if(od<rad){blockedOpen++;if(!firstBad)firstBad={y,z,od};}minOpen=Math.min(minOpen,od);}}
 return {samples,blockedClosed,blockedOpen,minOpen,firstBad};
}

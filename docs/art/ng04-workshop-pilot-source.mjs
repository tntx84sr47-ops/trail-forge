export const workshopSource="function fitWorkshopRoom(m){\n const t=m.p('main'),floor=.34,wood=C.timberLt,dark=C.timber;\n const door=[-1.76,-.74,0,2],win=[.925,1.475,.87,1.52],side=[-.25,.25,.87,1.47];\n for(const [x,z,rot,w,holes] of [[0,1.61,0,4,[door,win]],[0,-1.61,Math.PI,4,[]],[2,0,Math.PI/2,3.22,[side]],[-2,0,-Math.PI/2,3.22,[side]]])m.at(x,.30,z,rot,()=>{\n   const wall=m.p('wall'),q=m.p('main');\n   for(const [l,r,b,h] of facadeSubtract([-w/2,w/2,.02,2.1],holes))wall.quad([r,b,0],[l,b,0],[l,h,0],[r,h,0],C.white);\n   for(const [l,r,b,h] of facadeSubtract([-w/2,w/2,.04,.12],holes))q.box((l+r)/2,(b+h)/2,-.01,r-l,h-b,.02,dark);\n });\n m.p('main');\n for(let i=0;i<14;i++){const w=4/14,x=-2+w*(i+.5);t.box(x,floor-.045,0,w-.004,.09,3.22,shade(wood,.84+.18*hash(i+42)));t.box(x,2.415,0,w-.004,.05,3.22,shade(dark,.91+.12*hash(i+82)));}\n // Passive storage/work surfaces; no functional workbench ID, tools or animated craft socket.\n // Rear work surface, six boards, pegged legs and stretchers.\n for(let i=0;i<5;i++)t.box(.15,floor+.89,-1.27+.13*(i-2),1.68,.075,.126,shade(wood,.88+.20*hash(80+i)));\n for(const x of [-.56,.86])for(const z of [-1.49,-1.05]){t.box(x,floor+.43,z,.12,.86,.12,dark);t.box(x,floor+.70,z,.135,.065,.135,wood);}\n for(const z of [-1.48,-1.06])t.box(.15,floor+.25,z,1.43,.10,.08,dark);\n for(const x of [-.57,.87])t.box(x,floor+.25,-1.27,.08,.10,.43,dark);\n // Stacked unfinished boards on low right rack, open center aisle.\n for(const z of [.38,1.28])t.box(1.64,floor+.10,z,.54,.20,.09,dark);\n for(let k=0;k<4;k++)for(let i=0;i<3;i++)t.box(1.45+i*.18,floor+.23+k*.075,.83,.16,.055,1.20-(i%2)*.08,shade(wood,.87+.22*hash(k*7+i)));\n // Open vertical stock rack against rear right, dowels and offcuts.\n for(const x of [1.22,1.83])t.box(x,floor+.70,-1.25,.075,1.40,.50,dark);\n for(const y of [.12,.68,1.22])t.box(1.52,floor+y,-1.25,.68,.065,.49,wood);\n for(let i=0;i<4;i++)t.box(1.29+i*.15,floor+.38,-1.28,.10,.45,.36,shade(wood,.83+.18*hash(i+200)));\n // Rear-left shelves, low storage crate made of separate planks.\n for(const y of [.24,.90,1.60])t.box(-1.66,floor+y,-1.03,.52,.065,.84,wood);\n for(const z of [-1.40,-.66])t.box(-1.85,floor+.80,z,.07,1.60,.07,dark);\n for(let i=0;i<4;i++)t.box(-1.66,floor+.42,-1.38+i*.23,.46,.32,.055,shade(wood,.90+.16*hash(i+260)));\n for(const z of [-1.40,-.66])t.box(-1.66,floor+.42,z,.50,.34,.06,dark);\n for(const x of [-1.88,-1.44])t.box(x,floor+.42,-1.03,.055,.34,.80,dark);\n // Passive tabletop timber blanks, intentionally no duplicate tools/forge/loom/workpiece layer.\n for(let i=0;i<3;i++)t.box(-.36+i*.11,floor+.96,-1.33,.075,.065,.31,shade(wood,.85+.18*hash(i+320)));\n}\n";
export function workshopVariant(src,opened,doorSource,workshopSource){
 const es=[
 ["function cottage(opts) {",doorSource+"\n"+workshopSource+"\nfunction cottage(opts) {"],
 ["const front=[[doorX-.425,doorX+.425,0,1.62],...wxs.map(x=>win(x,.55,.65))];","const pilot=opts.workshopPilot===true,dw=pilot?1.02:.85,dh=pilot?1.98:1.6;\n  const front=[[doorX-dw/2,doorX+dw/2,0,dh+.02],...wxs.map(x=>win(x,.55,.65))];"],
 ["m.at(doorX,found,d/2,0,()=>recessedDoor(m,.85,1.6,doubleDoor));",`m.at(doorX,found,d/2,0,()=>pilot?pilotDoor(m,dw,dh,${opened}):recessedDoor(m,.85,1.6,doubleDoor));`],
 ["bld('workshop', cottage({ w: 4.2, d: 3.4, h: 2.3, rise: 1.2, windowsFront: 1, door: 'left', palette: C.slate, shutter: C.shutters[0], chimneyX: -1.3, awning: 2.2 }));","const workshopPilot=cottage({ workshopPilot:true,w: 4.2, d: 3.4, h: 2.3, rise: 1.2, windowsFront: 1, door: 'left', palette: C.slate, shutter: C.shutters[0], chimneyX: -1.3, awning: 2.2 });\nfitWorkshopRoom(workshopPilot);\nbld('workshop',workshopPilot);"]
 ];for(const [a,b] of es){if(src.split(a).length!==2)throw Error("drift "+a);src=src.replace(a,b);}return src;
}
export const layout={
  "floor": 0.34,
  "inner": {
    "x0": -2,
    "x1": 2,
    "z0": -1.61,
    "z1": 1.61
  },
  "anchors": {
    "entry": [
      -1.25,
      1.15
    ],
    "work": [
      0.15,
      -0.5
    ],
    "stock": [
      0.9,
      0.8
    ],
    "shelf": [
      -1.05,
      -0.4
    ],
    "rack": [
      1.15,
      -0.45
    ],
    "exit": [
      -1.25,
      1.15
    ]
  }
};
export function doorAudit(c,o){
 const rad=.35,foot=.34,h=1.75,center=-1.25;
 // Vertical body cross-sections crossing the plane: exact triangle intersection with each horizontal slice,
 // projected to XZ segments, tested against standing cylindrical proxy.
 function slices(model,y){const segments=[];for(const [key,p] of model.prims)for(let i=0;i<p.pos.length;i+=9){const v=[p.pos.slice(i,i+3),p.pos.slice(i+3,i+6),p.pos.slice(i+6,i+9)];if(y<Math.min(...v.map(p=>p[1]))||y>Math.max(...v.map(p=>p[1])))continue;const hits=[];for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y)){const t=(y-a[1])/(b[1]-a[1]);hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);}}if(hits.length===2)segments.push(hits);}return segments;}
 function dist(x,z,[a,b]){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz);}
 let samples=0,blockedClosed=0,blockedOpen=0,minOpen=Infinity,firstBad=null;
 for(let iy=0;iy<=34;iy++){const y=foot+.05+iy*(h-.05)/34,cs=slices(c,y),os=slices(o,y);for(let j=0;j<=56;j++){const z=2.55-j*.025,x=center;const cd=Math.min(...cs.map(s=>dist(x,z,s))),od=Math.min(...os.map(s=>dist(x,z,s)));samples++;if(cd<rad)blockedClosed++;if(od<rad){blockedOpen++;if(!firstBad)firstBad={y,z,od};}minOpen=Math.min(minOpen,od);}}
 return {samples,blockedClosed,blockedOpen,minOpen,firstBad};
}

export function porchAudit(c,o){
 const rad=.35,foot=.34,h=1.75,center=-1.25;
 // Vertical body cross-sections crossing the plane: exact triangle intersection with each horizontal slice,
 // projected to XZ segments, tested against standing cylindrical proxy.
 function slices(model,y){const segments=[];for(const [key,p] of model.prims)for(let i=0;i<p.pos.length;i+=9){const v=[p.pos.slice(i,i+3),p.pos.slice(i+3,i+6),p.pos.slice(i+6,i+9)];if(y<Math.min(...v.map(p=>p[1]))||y>Math.max(...v.map(p=>p[1])))continue;const hits=[];for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y)){const t=(y-a[1])/(b[1]-a[1]);hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);}}if(hits.length===2)segments.push(hits);}return segments;}
 function dist(x,z,[a,b]){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz);}
 let samples=0,blockedClosed=0,blockedOpen=0,minOpen=Infinity,firstBad=null;
 for(let iy=0;iy<=34;iy++){const y=foot+.05+iy*(h-.05)/34,cs=slices(c,y),os=slices(o,y);for(let j=0;j<=94;j++){const z=3.50-j*.025,x=z>=2.75?-1.55:z>=2.55?-1.55+(2.75-z)*1.5:center;const cd=Math.min(...cs.map(s=>dist(x,z,s))),od=Math.min(...os.map(s=>dist(x,z,s)));samples++;if(cd<rad)blockedClosed++;if(od<rad){blockedOpen++;if(!firstBad)firstBad={y,z,od};}minOpen=Math.min(minOpen,od);}}
 return {samples,blockedClosed,blockedOpen,minOpen,firstBad};
}

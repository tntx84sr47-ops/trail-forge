export const doorSource="function pilotDoor(m,w,h,opened){\n const t=m.p('main'),top=h+.02;\n reveal(t,w,0,top);\n for(const sx of [-1,1])t.box(sx*(w/2+.07),top/2,.015,.14,top+.08,.10,C.timber);\n t.box(0,top+.045,.015,w,.09,.10,C.timber);\n // hinge on right, outward swing; backing is omitted only in this authored pilot.\n m.at(w/2-.045,0,-.035,opened?Math.PI/2:0,()=>{\n  const q=m.p('main'),lw=w-.09,x=-lw/2;\n  q.box(x,h/2,0,lw,h-.035,.075,C.door);\n  for(let k=1;k<5;k++)q.box(x-lw/2+k*lw/5,h/2,.043,.014,h-.10,.012,C.doorDk);\n  for(const y of [h*.28,h*.76])q.box(x,y,.05,lw-.08,.065,.025,C.iron);\n  q.box(-lw+.09,h*.5,.065,.05,.05,.04,[.75,.6,.2]);\n });\n // Restore primitive transform after the nested leaf pivot.\n m.p('main');\n // local ground datum -0.30. Three shallow steps, top flush with interior floor .34.\n for(let i=0;i<3;i++){\n  const top=-.30+(i+1)*.34/3,z=.72-i*.28;\n  t.box(0,(top-.30)/2,z,w+.32,top+.30,.28,C.stone);\n }\n // close gap between exterior top step and threshold plane.\n t.box(0,-.13,.08,w+.32,.34,.44,C.stone);\n}\n";
export function doorVariant(src,opened,helper){
 const edits=[
 ["function cottage(opts) {",helper+"\nfunction cottage(opts) {"],
 ["const front=[[doorX-.425,doorX+.425,0,1.62],...wxs.map(x=>win(x,.55,.65))];","const pilot=opts.pilotDoor===true,dw=pilot?1.02:.85,dh=pilot?1.98:1.6;\n  const front=[[doorX-dw/2,doorX+dw/2,0,dh+.02],...wxs.map(x=>win(x,.55,.65))];"],
 ["m.at(doorX,found,d/2,0,()=>recessedDoor(m,.85,1.6,doubleDoor));",`m.at(doorX,found,d/2,0,()=>pilot?pilotDoor(m,dw,dh,${opened}):recessedDoor(m,.85,1.6,doubleDoor));`],
 ["const pilotHouse=cottage({ w: 3.8,","const pilotHouse=cottage({ pilotDoor:true, w: 3.8,"]
 ];for(const [a,b] of edits){if(src.split(a).length!==2)throw Error("drift "+a);src=src.replace(a,b);}return src;
}
export function doorAudit(c,o){
 const rad=.35,foot=.34,h=1.75,center=-1.05;
 // Vertical body cross-sections crossing the plane: exact triangle intersection with each horizontal slice,
 // projected to XZ segments, tested against standing cylindrical proxy.
 function slices(model,y){const segments=[];for(const [key,p] of model.prims)for(let i=0;i<p.pos.length;i+=9){const v=[p.pos.slice(i,i+3),p.pos.slice(i+3,i+6),p.pos.slice(i+6,i+9)];if(y<Math.min(...v.map(p=>p[1]))||y>Math.max(...v.map(p=>p[1])))continue;const hits=[];for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y)){const t=(y-a[1])/(b[1]-a[1]);hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);}}if(hits.length===2)segments.push(hits);}return segments;}
 function dist(x,z,[a,b]){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,k=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz);}
 let samples=0,blockedClosed=0,blockedOpen=0,minOpen=Infinity,firstBad=null;
 for(let iy=0;iy<=34;iy++){const y=foot+.05+iy*(h-.05)/34,cs=slices(c,y),os=slices(o,y);for(let j=0;j<=70;j++){const z=2.9-j*.025,x=center;const cd=Math.min(...cs.map(s=>dist(x,z,s))),od=Math.min(...os.map(s=>dist(x,z,s)));samples++;if(cd<rad)blockedClosed++;if(od<rad){blockedOpen++;if(!firstBad)firstBad={y,z,od};}minOpen=Math.min(minOpen,od);}}
 return {samples,blockedClosed,blockedOpen,minOpen,firstBad};
}

// Reversible source transforms; existing generator only.
export const changes=[
  [
    "function cottage(opts) {",
    "// NG04: cut the existing wall faces, then line the recess. The closed leaf/pane remains visual only.\nfunction facadeSubtract(rect, holes) {\n  let pieces=[rect];\n  for(const h of holes){\n    const next=[];\n    for(const a of pieces){\n      const l=Math.max(a[0],h[0]),r=Math.min(a[1],h[1]),b=Math.max(a[2],h[2]),t=Math.min(a[3],h[3]);\n      if(r-l<=1e-8||t-b<=1e-8){next.push(a);continue;}\n      for(const p of [[a[0],l,a[2],a[3]],[r,a[1],a[2],a[3]],[l,r,a[2],b],[l,r,t,a[3]]])\n        if(p[1]-p[0]>1e-8&&p[3]-p[2]>1e-8)next.push(p);\n    }\n    pieces=next;\n  }\n  return pieces;\n}\nfunction facadeWall(m,width,height,holes){\n  const wall=m.p('wall');\n  for(const [l,r,b,t] of facadeSubtract([-width/2,width/2,0,height],holes))\n    wall.quad([l,b,0],[r,b,0],[r,t,0],[l,t,0],C.white);\n}\nfunction facadeBeam(t,x,y,z,w,h,d,color,holes){\n  for(const [l,r,b,top] of facadeSubtract([x-w/2,x+w/2,y-h/2,y+h/2],holes))\n    t.box((l+r)/2,(b+top)/2,z,r-l,top-b,d,color);\n}\nfunction reveal(t,w,b,top){\n  const l=-w/2,r=w/2,z=-.20,c=shade(C.timber,.83);\n  t.quad([l,b,0],[l,top,0],[l,top,z],[l,b,z],c);\n  t.quad([r,b,z],[r,top,z],[r,top,0],[r,b,0],c);\n  t.quad([l,top,0],[r,top,0],[r,top,z],[l,top,z],c);\n  t.quad([l,b,z],[r,b,z],[r,b,0],[l,b,0],c);\n}\nfunction recessedWindow(m,w,h,shutter){\n  const t=m.p('main'),g=m.p('glass'),b=.02,top=h+.02,cy=(b+top)/2;\n  reveal(t,w,b,top);\n  for(const sx of [-1,1])t.box(sx*(w/2+.045),cy,.015,.09,h+.18,.09,C.trim);\n  for(const y of [b-.045,top+.045])t.box(0,y,.015,w,.09,.09,C.trim);\n  g.box(0,cy,-.165,w,h,.02,[.9,.7,.35]);\n  t.box(0,cy,-.135,.045,h,.035,C.trim);\n  t.box(0,cy,-.135,w,.045,.035,C.trim);\n  t.box(0,b-.065,.055,w+.30,.075,.23,C.stone);\n  const sc=srgb(shutter);\n  for(const sx of [-1,1]){\n    const x=sx*(w/2+.20);\n    t.box(x,cy,.047,.24,h+.04,.05,sc);\n    for(let i=0;i<4;i++)t.box(x,b+.12+i*(h-.12)/3,.08,.20,.023,.02,shade(sc,.70));\n    for(const y of [b+.12,top-.12])t.box(x-sx*.085,y,.086,.065,.045,.022,C.iron);\n  }\n}\nfunction recessedDoor(m,w,h,double){\n  const t=m.p('main'),top=h+.02;\n  reveal(t,w,0,top);\n  for(const sx of [-1,1])t.box(sx*(w/2+.07),top/2,.015,.14,top+.08,.10,C.timber);\n  t.box(0,top+.045,.015,w,.09,.10,C.timber);\n  // Closed backing prevents see-through cracks; not an interactive door or passage.\n  t.box(0,top/2,-.185,w,top,.025,C.doorDk);\n  const leaves=double?2:1,lw=w/leaves;\n  for(let i=0;i<leaves;i++){\n    const x=double?(i===0?-lw/2:lw/2):0;\n    t.box(x,h/2,-.135,lw-.025,h-.04,.055,C.door);\n    for(let k=1;k<4;k++)t.box(x-lw/2+k*lw/4,h/2,-.103,.016,h-.10,.012,C.doorDk);\n    for(const y of [h*.28,h*.76])t.box(x,y,-.090,lw-.10,.065,.025,C.iron);\n  }\n  t.box(double?.05:w/2-.12,h*.5,-.085,.05,.05,.04,[.75,.6,.2]);\n  t.box(0,-.05,.28,w+.50,.12,.50,C.stone);\n}\n\nfunction cottage(opts) {"
  ],
  [
    "  // Plastered walls\n  wall.box(0, found + h / 2, 0, w, h, d, C.white, 'side');\n  const y0 = found + h;",
    "  // Face-local apertures: coordinates relative to the original foundation.\n  const doorX = door === 'left' ? -w / 2 + 0.85 : door === 'right' ? w / 2 - 0.85 : 0;\n  const wxs = windowsFront === 2 ? (door === 'center' ? [-w / 2 + 0.85, w / 2 - 0.85] : [door === 'left' ? w / 2 - 0.9 : -w / 2 + 0.9]) : windowsFront === 1 ? [door === 'left' ? w / 2 - 0.9 : -w / 2 + 0.9] : [];\n  const win=(x,ww,hh)=>[x-ww/2,x+ww/2,.87,.87+hh];\n  const front=[[doorX-.425,doorX+.425,0,1.62],...wxs.map(x=>win(x,.55,.65))];\n  const back=backWindow?[win(0,.55,.65)]:[],sides=sideWindows?[win(0,.5,.6)]:[];\n  m.at(0,found,d/2,0,()=>facadeWall(m,w,h,front));\n  m.at(0,found,-d/2,Math.PI,()=>facadeWall(m,w,h,back));\n  for(const sx of [-1,1])m.at(sx*w/2,found,0,sx*Math.PI/2,()=>facadeWall(m,d,h,sides));\n  const y0 = found + h;"
  ],
  [
    "    t.box(0, found + 0.08, sz * (d / 2 + 0.03), w, 0.14, 0.08, C.timber);\n    t.box(0, found + h * 0.5, sz * (d / 2 + 0.03), w, 0.1, 0.06, C.timber);",
    "    const holes=(sz===1?front:back).map(([l,r,b,t])=>sz===1?[l-.055,r+.055,b+found-.02,t+found+.02]:[-r-.055,-l+.055,b+found-.02,t+found+.02]);\n    facadeBeam(t,0,found+.08,sz*(d/2+.03),w,.14,.08,C.timber,holes);\n    facadeBeam(t,0,found+h*.5,sz*(d/2+.03),w,.10,.06,C.timber,holes);"
  ],
  [
    "      t.box(bx, found + h * 0.25, sz * (d / 2 + 0.035), 0.09, h * 0.42, 0.05, shade(C.timber, 1.05));",
    "      facadeBeam(t,bx,found+h*.25,sz*(d/2+.035),.09,h*.42,.05,shade(C.timber,1.05),holes);"
  ],
  [
    "  // Door & windows on the front (+Z)\n  const doorX = door === 'left' ? -w / 2 + 0.85 : door === 'right' ? w / 2 - 0.85 : 0;\n  m.at(doorX, found, d / 2 + 0.02, 0, () => door_(m, 0.85, 1.6, doubleDoor));\n  const wxs = windowsFront === 2 ? (door === 'center' ? [-w / 2 + 0.85, w / 2 - 0.85] : [door === 'left' ? w / 2 - 0.9 : -w / 2 + 0.9]) : windowsFront === 1 ? [door === 'left' ? w / 2 - 0.9 : -w / 2 + 0.9] : [];\n  for (const wx of wxs) m.at(wx, found + 0.85, d / 2 + 0.02, 0, () => window_(m, 0.55, 0.65, shutter));\n  if (sideWindows) for (const sx of [1, -1]) m.at(sx * (w / 2 + 0.02), found + 0.85, 0, sx * Math.PI / 2, () => window_(m, 0.5, 0.6, shutter));\n  if (backWindow) m.at(0, found + 0.85, -d / 2 - 0.02, Math.PI, () => window_(m, 0.55, 0.65, shutter));",
    "  // Real recesses in the cut wall; tower and hay loft retain original assets.\n  m.at(doorX,found,d/2,0,()=>recessedDoor(m,.85,1.6,doubleDoor));\n  for(const wx of wxs)m.at(wx,found+.85,d/2,0,()=>recessedWindow(m,.55,.65,shutter));\n  if(sideWindows)for(const sx of [-1,1])m.at(sx*w/2,found+.85,0,sx*Math.PI/2,()=>recessedWindow(m,.5,.6,shutter));\n  if(backWindow)m.at(0,found+.85,-d/2,Math.PI,()=>recessedWindow(m,.55,.65,shutter));"
  ]
];
export function capture(src){const cut=src.indexOf("function writeGlb("),b=src.indexOf("const BLD_MATS ="),e=src.indexOf("// ---- Rocks:");const prefix=src.slice(0,cut).replace(/^import .*\n/gm,"").replace(/^const root = .*\n/m,"");const calls=src.slice(b,e).replace(/function bld\(name, model\) \{[\s\S]*?\n\}/,"function bld(name, model) { out[name]=model; }");return new Function("const out={};\n"+prefix+"\n"+calls+"\nreturn out;")();}
export const cfg={"house_a":[3.8,3.2,2.35,1,"left",true,false,0.3],"house_b":[4.4,3.5,2.45,2,"center",true,true,0.3],"house_c":[3.6,3,2.3,1,"right",true,false,0.3],"hall":[6,4.8,3,2,"center",true,true,0.42],"barn":[5,4,2.6,0,"center",false,false,0.3],"workshop":[4.2,3.4,2.3,1,"left",true,false,0.3]};
export function ray(model,x,y,z,dx,dz){
 let best=null;
 for(const [key,p] of model.prims)for(let i=0;i<p.pos.length;i+=9){
  const [ax,ay,az,bx,by,bz,cx,cy,cz]=p.pos.slice(i,i+9);
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
  const hx=-dz*vy,hy=dz*vx-dx*vz,hz=dx*vy,det=ux*hx+uy*hy+uz*hz;
  if(Math.abs(det)<1e-10)continue;const sx=x-ax,sy=y-ay,sz=z-az,u=(sx*hx+sy*hy+sz*hz)/det;if(u< -1e-8||u>1+1e-8)continue;
  const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(dx*qx+dz*qz)/det;if(v< -1e-8||u+v>1+1e-8)continue;
  const t=(vx*qx+vy*qy+vz*qz)/det;if(t>=0&&(!best||t<best.t))best={t,key};
 }
 return best;
}
export function audit(a,b,cfg,ray){
 let checks=0,samples=0,oldBlocked=0,newBlocked=0;const report=[];const ok=(v,m)=>{checks++;if(!v)throw Error(m)};
 for(const [name,opts] of Object.entries(cfg)){
  const [w,d,h,n,door,side,back,f]=opts,doorX=door==="left"?-w/2+.85:door==="right"?w/2-.85:0,wxs=n===2?(door==="center"?[-w/2+.85,w/2-.85]:[door==="left"?w/2-.9:-w/2+.9]):n===1?[door==="left"?w/2-.9:-w/2+.9]:[];
  const apertures=[{type:"door",x:doorX,z:d/2,y:f,rot:0,w:.85,h:1.6},...wxs.map(x=>({type:"win",x,z:d/2,y:f+.85,rot:0,w:.55,h:.65}))];
  if(side)for(const sx of [-1,1])apertures.push({type:"win",x:sx*w/2,z:0,y:f+.85,rot:sx*Math.PI/2,w:.5,h:.6});
  if(back)apertures.push({type:"win",x:0,z:-d/2,y:f+.85,rot:Math.PI,w:.55,h:.65});
  let minDepth=Infinity,maxDepth=-Infinity;
  for(const p of apertures)for(const u of [-.29,.29])for(const v of [.20,.42,.65,.86]){
    const c=Math.cos(p.rot),s=Math.sin(p.rot),offset=.13;
    const xyz=[p.x+u*p.w*c+s*offset,p.y+v*p.h,p.z-u*p.w*s+c*offset];
    const old=ray(a[name],...xyz,-s,-c),next=ray(b[name],...xyz,-s,-c);
    ok(!!old&&!!next,"miss "+name);samples++;
    if(old.t-offset<.025)oldBlocked++;
    if(next.t-offset<.025)newBlocked++;
    const dep=next.t-offset;minDepth=Math.min(minDepth,dep);maxDepth=Math.max(maxDepth,dep);
    ok(dep>.055&&dep<.215,"depth "+name+" "+p.type+" "+dep);
    ok(next.key===(p.type==="win"?"glass":"main"),"visible material "+name+" "+p.type+" "+next.key);
  }
  for(const [key,p] of b[name].prims){ok(p.pos.length===p.nor.length&&p.pos.length===p.col.length,"channel");ok(p.pos.every(Number.isFinite)&&p.nor.every(Number.isFinite),"finite");for(let i=0;i<p.pos.length;i+=9){const a=p.pos.slice(i,i+3),u=p.pos.slice(i+3,i+6).map((x,j)=>x-a[j]),v=p.pos.slice(i+6,i+9).map((x,j)=>x-a[j]);ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,"degenerate "+name+" "+key);}}
  const count=m=>[...m.prims.values()].reduce((s,p)=>s+p.pos.length/9,0);
  report.push({name,apertures:apertures.length,old:count(a[name]),new:count(b[name]),minDepth,maxDepth});
 }
 return {checks,samples,oldBlocked,newBlocked,report};
}

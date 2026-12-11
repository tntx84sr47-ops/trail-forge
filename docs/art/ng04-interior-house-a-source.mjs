export const interiorSource="// NG04 house_a furnished review: local metres, exact current shell and door position.\nfunction furnishHouseA(m){\n const t=m.p('main'),wall=m.p('wall'),floor=.34;\n const wood=C.timberLt,dark=C.timber,cloth=srgb(0x9f8c61),linen=srgb(0xd4c4a5),iron=C.iron;\n const footprints=[];\n function box(x,y,z,w,h,d,c){t.box(x,y,z,w,h,d,c);}\n function cyl(x,y,z,r,h,color,n=12,topR=r){\n  const a=y-h/2,b=y+h/2;\n  for(let i=0;i<n;i++){\n   const p=2*Math.PI*i/n,q=2*Math.PI*(i+1)/n;\n   const l=[x+r*Math.cos(p),a,z+r*Math.sin(p)],rr=[x+r*Math.cos(q),a,z+r*Math.sin(q)],u=[x+topR*Math.cos(p),b,z+topR*Math.sin(p)],v=[x+topR*Math.cos(q),b,z+topR*Math.sin(q)];\n   t.quad(l,u,v,rr,color);t.tri([x,b,z],v,u,shade(color,1.08));t.tri([x,a,z],l,rr,shade(color,.75));\n  }\n }\n function footprint(id,x,z,w,d){footprints.push({id,x,z,w,d});}\n // Existing inner surface is single-sided; floor provides an actual horizontal seat.\n for(let i=0;i<12;i++){\n  const w=3.60/12,x=-1.8+w*(i+.5);\n  box(x,floor-.045,0,w-.005,.09,3.02,shade(wood,.83+.24*hash(i+18)));\n }\n // Low platform bed, rear right, long axis along Z.\n const bx=1.18,bz=-.54;\n footprint('bed',bx,bz,.91,1.85);\n for(const x of [bx-.39,bx+.39])for(const z of [bz-.84,bz+.84])box(x,floor+.21,z,.09,.42,.09,dark);\n box(bx,floor+.32,bz,.91,.15,1.85,wood);\n for(const x of [bx-.415,bx+.415])box(x,floor+.44,bz,.075,.18,1.85,dark);\n box(bx,floor+.49,bz,.80,.16,1.71,linen);\n box(bx,floor+.60,bz+.28,.78,.07,1.10,cloth);\n for(let i=0;i<6;i++)box(bx-.325+i*.13,floor+.644,bz+.28,.026,.014,1.07,shade(cloth,.77));\n box(bx,floor+.61,bz-.63,.67,.16,.32,linen);\n for(const z of [bz-.88,bz+.88])box(bx,floor+.60,z,.92,.38,.07,dark);\n // Rear left storage chest with lid, bands, clasp, joinery.\n footprint('chest',-1.24,-1.16,.91,.53);\n box(-1.24,floor+.24,-1.16,.88,.48,.50,wood);\n box(-1.24,floor+.50,-1.16,.92,.09,.54,dark);\n for(const x of [-1.52,-.96]){\n  box(x,floor+.55,-1.16,.055,.025,.54,iron);\n  box(x,floor+.24,-.895,.055,.48,.022,iron);\n }\n box(-1.24,floor+.42,-.878,.10,.11,.035,iron);\n // Wall-side work/dining table; under-table feet and apron.\n footprint('table',-1.30,.10,.76,.76);\n for(const x of [-1.59,-1.01])for(const z of [-.18,.38])box(x,floor+.37,z,.085,.74,.085,dark);\n box(-1.30,floor+.76,.10,.76,.09,.76,wood);\n box(-1.30,floor+.64,.10,.65,.13,.06,dark);\n // Tableware: low turned bowl, clay pitcher with a recessed mouth.\n const tableY=floor+.805,clay=srgb(0x9c6747);\n cyl(-1.44,tableY+.045,.00,.105,.09,clay,16,.145);\n cyl(-1.44,tableY+.095,.00,.145,.025,shade(clay,.74),16,.145);\n cyl(-1.14,tableY+.10,.20,.075,.20,clay,14,.10);\n // Hollow neck: outside and inside tapered shell, no cap across mouth.\n for(let i=0;i<14;i++){const a=i*Math.PI*2/14,b=(i+1)*Math.PI*2/14,x=-1.14,z=.20,lo=tableY+.20,hi=tableY+.28;\n  const p=(r,y,t)=>[x+r*Math.cos(t),y,z+r*Math.sin(t)];\n  t.quad(p(.10,lo,a),p(.065,hi,a),p(.065,hi,b),p(.10,lo,b),clay);\n  t.quad(p(.085,lo,b),p(.050,hi,b),p(.050,hi,a),p(.085,lo,a),shade(clay,.72));\n }\n // The rim is a hollow annulus (not a capped cylinder).\n for(let i=0;i<14;i++){const a=i*Math.PI*2/14,b=(i+1)*Math.PI*2/14,y=tableY+.28,x=-1.14,z=.20;\n  t.quad([x+.065*Math.cos(a),y,z+.065*Math.sin(a)],[x+.05*Math.cos(a),y,z+.05*Math.sin(a)],[x+.05*Math.cos(b),y,z+.05*Math.sin(b)],[x+.065*Math.cos(b),y,z+.065*Math.sin(b)],clay);\n }\n // Stool tucked beneath table; does not intrude on primary route.\n cyl(-1.31,floor+.39,.11,.19,.075,wood,12);\n for(let i=0;i<3;i++){const a=2*Math.PI*i/3;box(-1.31+.12*Math.cos(a),floor+.17,.11+.12*Math.sin(a),.055,.34,.055,dark);}\n // Small wall-mounted shelves and household vessels, above the walk zone.\n for(const y of [floor+1.35,floor+1.68]){\n  box(-1.67,y,-.47,.24,.055,.72,wood);\n  for(const z of [-.75,-.19])box(-1.69,y-.10,z,.12,.19,.045,dark);\n }\n cyl(-1.67,floor+1.45,-.64,.075,.15,clay,12,.055);\n cyl(-1.66,floor+1.77,-.30,.06,.12,clay,12,.045);\n // Woven rush mat, thin and walkable. No invented gameplay collider.\n box(0,floor+.006,.10,.78,.012,1.14,cloth);\n for(let i=0;i<19;i++)box(0,floor+.014,-.44+i*.06,.76,.006,.014,shade(cloth,.82+(i%3)*.09));\n // Do not add a hearth below the existing chimney without an authored flue/fire owner.\n return {floor,footprints,door:{x:-1.05,z:1.6,width:.85,height:1.62},inner:{x0:-1.8,x1:1.8,z0:-1.51,z1:1.51},anchors:{entry:[-1.05,1.15],bed:[.30,-.45],table:[-.52,.1],chest:[-.40,-1.03],exit:[-1.05,1.15]}};\n}\n";
export function interiorGen(facade,code){
 const at=facade.indexOf("function cottage(opts) {");let tagged=facade.slice(0,at)+code+"\n"+facade.slice(at);
 const line=tagged.split("\n").find(l=>l.startsWith("bld('house_a',"));if(!line)throw Error("no house");
 const newLine=line.replace("bld('house_a', cottage(","const pilotHouse=cottage(").replace(/\)\);$/," );\nconst pilotLayout=furnishHouseA(pilotHouse);\nbld('house_a',pilotHouse);");
 return tagged.replace(line,newLine);
}
export function validate(layout,m,base){
 let checks=0;const ok=(x,msg)=>{checks++;if(!x)throw Error(msg)};
 const {footprints:f,inner,anchors}=layout,rad=.35;
 const valid=(x,z)=>x>=inner.x0+rad&&x<=inner.x1-rad&&z>=inner.z0+rad&&z<=inner.z1-rad&&!f.some(p=>{const dx=Math.max(0,Math.abs(x-p.x)-p.w/2),dz=Math.max(0,Math.abs(z-p.z)-p.d/2);return Math.hypot(dx,dz)<rad-1e-8;});
 for(const [k,p] of Object.entries(anchors))ok(valid(...p),"anchor "+k);
 const step=.025,nx=Math.floor((inner.x1-inner.x0)/step)+1,nz=Math.floor((inner.z1-inner.z0)/step)+1,xy=(i,j)=>[inner.x0+i*step,inner.z0+j*step],idx=(x,z)=>[Math.round((x-inner.x0)/step),Math.round((z-inner.z0)/step)];
 const q=[idx(...anchors.entry)],seen=new Set([q[0].join(",")]);for(let k=0;k<q.length;k++){const [i,j]=q[k];for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj,key=a+","+b;if(a<0||b<0||a>=nx||b>=nz||seen.has(key)||!valid(...xy(a,b)))continue;seen.add(key);q.push([a,b]);}}
 for(const [k,p] of Object.entries(anchors))ok(seen.has(idx(...p).join(",")),"not reachable "+k);
 const t=m.prims.get("main"),old=base.prims.get("main");for(const k of ["pos","nor","col"])ok(old[k].every((v,i)=>t[k][i]===v),"exterior mutated "+k);
 for(const [key,p] of m.prims){ok(p.pos.length===p.nor.length&&p.pos.length===p.col.length,"channels");ok(p.pos.every(Number.isFinite)&&p.nor.every(Number.isFinite),"finite");for(let i=0;i<p.pos.length;i+=9){const a=p.pos.slice(i,i+3),u=p.pos.slice(i+3,i+6).map((x,j)=>x-a[j]),v=p.pos.slice(i+6,i+9).map((x,j)=>x-a[j]);ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,"degenerate "+key);}}
 return {checks,reachableCells:seen.size,gridStep:step,assumedRadius:rad,anchors:Object.keys(anchors).length,addedTriangles:(t.pos.length-old.pos.length)/9,triangles:[...m.prims.values()].reduce((n,p)=>n+p.pos.length/9,0)};
}
export const layout={
  "floor": 0.34,
  "footprints": [
    {
      "id": "bed",
      "x": 1.18,
      "z": -0.54,
      "w": 0.91,
      "d": 1.85
    },
    {
      "id": "chest",
      "x": -1.24,
      "z": -1.16,
      "w": 0.91,
      "d": 0.53
    },
    {
      "id": "table",
      "x": -1.3,
      "z": 0.1,
      "w": 0.76,
      "d": 0.76
    }
  ],
  "door": {
    "x": -1.05,
    "z": 1.6,
    "width": 0.85,
    "height": 1.62
  },
  "inner": {
    "x0": -1.8,
    "x1": 1.8,
    "z0": -1.51,
    "z1": 1.51
  },
  "anchors": {
    "entry": [
      -1.05,
      1.15
    ],
    "bed": [
      0.3,
      -0.45
    ],
    "table": [
      -0.52,
      0.1
    ],
    "chest": [
      -0.4,
      -1.03
    ],
    "exit": [
      -1.05,
      1.15
    ]
  }
};

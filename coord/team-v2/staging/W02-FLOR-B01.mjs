// Coordination-only, not imported by game. Run: node coord/team-v2/staging/W02-FLOR-B01.mjs
export const fixture = {
  "id": "FLOR-B01",
  "status": "coordination-only / H3 reconstruction",
  "yearCE": 130,
  "hub": "florentia",
  "anchor": null,
  "units": "metres",
  "axes": "local x east, z south",
  "size": [
    24,
    24
  ],
  "sourceIssue": "https://github.com/tntx84sr47-ops/trail-forge/issues/1056#issuecomment-7658250846",
  "w01Acceptance": "https://github.com/tntx84sr47-ops/trail-forge/issues/1056#issuecomment-7658265981",
  "street": [
    0,
    0,
    24,
    4
  ],
  "clearSpine": [
    8,
    4,
    10,
    24
  ],
  "clearLane": [
    8,
    14,
    22,
    16
  ],
  "buildings": [
    {
      "id": "market",
      "type": "market",
      "rect": [
        2,
        5,
        8,
        10
      ],
      "door": {
        "side": "N",
        "center": 5,
        "width": 1.2
      },
      "assetId": null
    },
    {
      "id": "home",
      "type": "house",
      "rect": [
        10,
        5,
        22,
        14
      ],
      "door": {
        "side": "N",
        "center": 16,
        "width": 1.2
      },
      "assetId": null
    },
    {
      "id": "workshop",
      "type": "workshop",
      "rect": [
        2,
        15,
        8,
        21
      ],
      "door": {
        "side": "E",
        "center": 18,
        "width": 1.2
      },
      "assetId": null
    }
  ],
  "yard": [
    10,
    16,
    22,
    22
  ],
  "entryPoints": [
    [
      5,
      5
    ],
    [
      16,
      5
    ],
    [
      8,
      18
    ],
    [
      12,
      16
    ]
  ],
  "usePoints": [
    {
      "id": "trader",
      "at": [
        5,
        6.5
      ]
    },
    {
      "id": "customer",
      "at": [
        5,
        4.5
      ]
    },
    {
      "id": "resident",
      "at": [
        16,
        6.5
      ]
    },
    {
      "id": "artisan",
      "at": [
        7,
        18
      ]
    },
    {
      "id": "carrier",
      "at": [
        12,
        18
      ]
    }
  ],
  "spawn": [
    9,
    2
  ],
  "radius": 0.3,
  "wallThickness": 0.2,
  "grid": 0.25,
  "notes": [
    "All geometry is proposed game design, not surveyed Roman footprints.",
    "Existing village types only; asset IDs, actual colliders, terrain, licences and native navigation remain unverified.",
    "No GPS, no world-map mutation; W01 GIS and Lead/WORLD path ACK remain required.",
    "Walls are abstract occupancy envelopes, not authored assets. No imported third-party geometry."
  ]
};
export function validate(f){
 const failures=[], radius=f.radius,t=f.wallThickness, [W,H]=f.size, obstacles=[];
 const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 const within=a=>a[0]>=0&&a[1]>=0&&a[2]<=W&&a[3]<=H&&a[0]<a[2]&&a[1]<a[3];
 const areas=[...f.buildings.map(b=>({id:b.id,rect:b.rect})),{id:"yard",rect:f.yard}];
 for(let i=0;i<areas.length;i++){const a=areas[i];if(!within(a.rect))failures.push("bounds "+a.id);for(let j=0;j<i;j++)if(overlap(a.rect,areas[j].rect))failures.push("overlap "+a.id+"/"+areas[j].id);}
 for(const b of f.buildings){
  const [x,z,X,Z]=b.rect,d=b.door, lo=d.center-d.width/2, hi=d.center+d.width/2;
  const min=d.side==="N"?x:z,max=d.side==="N"?X:Z;
  if(d.width<2*radius||lo<min+t||hi>max-t)failures.push("door clearance "+b.id);
  if(overlap(b.rect,f.clearSpine)||overlap(b.rect,f.clearLane)||overlap(b.rect,f.street))failures.push("reserved route occupied "+b.id);
  if(d.side==="N"){obstacles.push([x,z,lo,z+t],[hi,z,X,z+t],[X-t,z,X,Z]);}
  else if(d.side==="E"){obstacles.push([x,z,X,z+t],[X-t,z,X,lo],[X-t,hi,X,Z]);}
  else {failures.push("unsupported door "+b.id);continue;}
  obstacles.push([x,Z-t,X,Z],[x,z,x+t,Z]);
 }
 const clear=(a,b=a)=>{const swept=[Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,Math.max(a[0],b[0])+radius,Math.max(a[1],b[1])+radius];return within(swept)&&!obstacles.some(o=>overlap(swept,o));};
 const n=Math.round(W/f.grid),m=Math.round(H/f.grid),idx=(x,z)=>z*(n+1)+x, pt=(x,z)=>[x*f.grid,z*f.grid];
 const seen=new Set(),q=[];const start=f.spawn.map(v=>Math.round(v/f.grid));if(clear(f.spawn)){q.push(start);seen.add(idx(...start));}else failures.push("spawn blocked");
 for(let i=0;i<q.length;i++){const [x,z]=q[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz,k=idx(a,b);if(a<0||b<0||a>n||b>m||seen.has(k)||!clear(pt(x,z),pt(a,b)))continue;seen.add(k);q.push([a,b]);}}
 const reachable=p=>p.every(v=>Math.abs(v/f.grid-Math.round(v/f.grid))<1e-8)&&seen.has(idx(...p.map(v=>Math.round(v/f.grid))));
 const entries=f.entryPoints.map(p=>({at:p,reachable:reachable(p)}));const uses=f.usePoints.map(u=>({id:u.id,reachable:reachable(u.at)}));
 for(const e of entries)if(!e.reachable)failures.push("entry blocked "+e.at);
 for(const u of uses)if(!u.reachable)failures.push("use blocked "+u.id);
 for(let i=0;i<f.usePoints.length;i++)for(let j=0;j<i;j++){const a=f.usePoints[i],b=f.usePoints[j];if(Math.hypot(a.at[0]-b.at[0],a.at[1]-b.at[1])<2*radius)failures.push("NPC overlap "+a.id+"/"+b.id);}
 return {pass:failures.length===0,failures,entries,uses,reachableGridNodes:seen.size};
}
export function selfTest(f){const positive=validate(f);const narrow=JSON.parse(JSON.stringify(f));narrow.buildings[0].door.width=0.4;const colliding=JSON.parse(JSON.stringify(f));colliding.buildings[1].rect=[7,5,22,14];const negatives={narrowDoorRejected:!validate(narrow).pass,overlapRejected:!validate(colliding).pass};return {positive,negatives,pass:positive.pass&&Object.values(negatives).every(Boolean)};}
const result = selfTest(fixture);
console.log(JSON.stringify(result,null,2));
if (!result.pass) process.exitCode=1;

// Exterior-only compatibility receipt: radii from shared/world/village-solids.ts @ f0366a3531f870a4e0d36e01ceb8e4e8d9126d58.
export function exteriorCheck(f){
 const radius=f.radius,g=f.grid,n=Math.round(f.size[0]/g),m=Math.round(f.size[1]/g);
 // Copy of audited SOLID_R values, not a runtime import. Treat the full proposed footprints as closed.
 const radii={house:2.3,market:2.6,workshop:1.9};
 const solids=f.buildings.map(b=>({id:b.id,rect:b.rect,center:[(b.rect[0]+b.rect[2])/2,(b.rect[1]+b.rect[3])/2],r:radii[b.type]}));
 const clear=(x,z)=>x>=radius&&z>=radius&&x<=f.size[0]-radius&&z<=f.size[1]-radius&&solids.every(s=>{const [a,b,c,d]=s.rect;return !(x>a-radius&&x<c+radius&&z>b-radius&&z<d+radius)&&Math.hypot(x-s.center[0],z-s.center[1])>=s.r+radius;});
 const marks=[{id:"market",at:[5,4.5]},{id:"home",at:[16,4.5]},{id:"workshop",at:[8.5,18]},{id:"yard",at:[12,18]}];
 const start=f.spawn.map(v=>Math.round(v/g)),key=(x,z)=>z*(n+1)+x,seen=new Set(),q=[];
 if(clear(start[0]*g,start[1]*g)){seen.add(key(...start));q.push(start);}
 for(let i=0;i<q.length;i++){const [x,z]=q[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz,k=key(a,b);if(a<0||b<0||a>n||b>m||seen.has(k)||!clear(a*g,b*g)||!clear((x+a)*g/2,(z+b)*g/2))continue;seen.add(k);q.push([a,b]);}}
 const exterior=marks.map(p=>{const s=solids.find(s=>s.id===p.id);const centerDistance=s?Math.hypot(p.at[0]-s.center[0],p.at[1]-s.center[1]):null;return {...p,reachable:seen.has(key(...p.at.map(v=>Math.round(v/g)))),centerDistance,withinNativeCenterArrival:s?centerDistance<=s.r+0.45:null};});
 const interior=f.usePoints.filter(p=>["trader","resident","artisan"].includes(p.id)).map(p=>({id:p.id,blocked:!clear(...p.at)}));
 return {pass:exterior.every(p=>p.reachable)&&interior.every(p=>p.blocked),exterior,interior,reachableGridNodes:seen.size,scope:"local exterior only; no native steering, asset bounds or interaction acceptance"};
}
const exteriorResult = exteriorCheck(fixture);
console.log(JSON.stringify(exteriorResult,null,2));
if (!exteriorResult.pass) process.exitCode=1;

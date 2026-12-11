export const forgeSource="function fitWorkshopRoom(m){\n const t=m.p('main'),floor=.34,wood=C.timberLt,dark=C.timber;\n const door=[-1.76,-.74,0,2],win=[.925,1.475,.87,1.52],side=[-.25,.25,.87,1.47];\n for(const [x,z,rot,w,holes] of [[0,1.61,0,4,[door,win]],[0,-1.61,Math.PI,4,[]],[2,0,Math.PI/2,3.22,[side]],[-2,0,-Math.PI/2,3.22,[side]]])m.at(x,.30,z,rot,()=>{\n   const wall=m.p('wall'),q=m.p('main');\n   for(const [l,r,b,h] of facadeSubtract([-w/2,w/2,.02,2.1],holes))wall.quad([r,b,0],[l,b,0],[l,h,0],[r,h,0],C.white);\n   for(const [l,r,b,h] of facadeSubtract([-w/2,w/2,.04,.12],holes))q.box((l+r)/2,(b+h)/2,-.01,r-l,h-b,.02,dark);\n });\n m.p('main');\n // Stone paving over continuous substrate; no wooden flooring in hot work zone.\n t.box(0,floor-.05,0,4,.094,3.22,C.stoneDk);\n for(let iz=0;iz<7;iz++)for(let ix=0;ix<8;ix++){\n  const w=.5,d=3.22/7,x=-2+w*(ix+.5),z=-1.61+d*(iz+.5);\n  t.box(x,floor-.035,z,w-.009,.07,d-.009,shade(C.stone,.78+.24*hash(ix*17+iz*31)));\n }\n for(let i=0;i<14;i++){const w=4/14,x=-2+w*(i+.5);t.box(x,2.415,0,w-.004,.05,3.22,shade(dark,.71+.15*hash(i+82)));}\n // Existing furnace/coal/bellows owner retains active equipment. Only masonry backing,\n // passive stock, and quench vessel; the station seat is deliberately vacant.\n for(let row=0;row<5;row++)for(let i=0;i<5;i++){\n   const x=-.84+i*.36+(row%2?.06:0);t.box(x,floor+.11+row*.22,-1.53,.35,.208,.15,shade(C.stone,.64+.22*hash(row*13+i)));\n }\n // Empty, non-interactive stone platform: distinct from actual furnace/forge model.\n t.box(-.22,floor+.045,-1.03,1.25,.09,.96,C.stoneDk);\n // Side stock rack, metal billets and charcoal sacks (closed, no fuel accounting).\n for(const z of [.12,1.20])t.box(1.65,floor+.12,z,.55,.24,.12,dark);\n for(const x of [1.43,1.86])t.box(x,floor+.26,.66,.10,.12,1.22,dark);\n for(let k=0;k<3;k++)for(let i=0;i<4;i++)t.box(1.46+i*.125,floor+.34+k*.062,.64,.088,.05,.85-i*.07,shade(C.iron,.84+.20*hash(i+11*k)));\n // Quench tub: staves, open interior, visible water-colored insert (static).\n const cx=1.54,cz=-.93,n=16;\n const p=(r,y,i)=>[cx+r*Math.cos(i*2*Math.PI/n),y,cz+r*Math.sin(i*2*Math.PI/n)];\n for(let i=0;i<n;i++){\n  const c=shade(wood,.79+.22*hash(i+415));\n  t.quad(p(.34,floor,i),p(.38,floor+.54,i),p(.38,floor+.54,i+1),p(.34,floor,i+1),c);\n  t.quad(p(.38,floor+.54,i),p(.335,floor+.54,i),p(.335,floor+.54,i+1),p(.38,floor+.54,i+1),dark);\n  t.quad(p(.335,floor+.54,i),p(.30,floor+.12,i),p(.30,floor+.12,i+1),p(.335,floor+.54,i+1),shade(dark,.75));\n  for(const y of [.12,.42])t.quad(p(.357+.04*y,floor+y-.016,i),p(.357+.04*y,floor+y+.016,i),p(.357+.04*y,floor+y+.016,i+1),p(.357+.04*y,floor+y-.016,i+1),C.iron);\n  t.tri([cx,floor+.12,cz],p(.30,floor+.12,i+1),p(.30,floor+.12,i),C.stoneDk);\n }\n // Shelf for passive stock, no tools or animated item duplicates.\n for(const y of [.35,.90,1.55])t.box(-1.70,floor+y,-.84,.45,.07,.92,wood);\n for(const z of [-1.25,-.43])t.box(-1.88,floor+.80,z,.08,1.60,.08,dark);\n for(let i=0;i<4;i++)t.box(-1.70,floor+.45,-1.16+i*.20,.29,.10,.12,shade(C.iron,.8+.2*hash(i+555)));\n}\n";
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
    "station": [
      -0.22,
      -0.15
    ],
    "stock": [
      0.9,
      0.66
    ],
    "quench": [
      0.7,
      -0.93
    ],
    "shelf": [
      -1.05,
      -0.4
    ],
    "exit": [
      -1.25,
      1.15
    ]
  }
};

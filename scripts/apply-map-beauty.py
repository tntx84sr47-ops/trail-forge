#!/usr/bin/env python3
"""Richer map graphics: Florida yard props, prettier tower, walking NPCs, birds."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:240]}")
    return text.replace(old, new, 1)


NPC_JS = r"""
/* ---------- map beauty: NPCs, birds, yard props ---------- */
let mapNpcs=[],mapBirds=[],mapDecor=null;
function clearMapLife(){
  mapNpcs.forEach(n=>{if(n.g&&n.g.parent)n.g.parent.remove(n.g);});mapNpcs=[];
  mapBirds.forEach(b=>{if(b.g&&b.g.parent)b.g.parent.remove(b.g);});mapBirds=[];
  mapDecor=null;
}
function noRayMesh(m){m.raycast=function(){};m.traverse(o=>{o.raycast=function(){};});return m;}
function makeNpcFigure(style){
  const g=new THREE.Group();
  const skin=new THREE.MeshLambertMaterial({color:style.skin||0xe8c4a0});
  const cloth=new THREE.MeshLambertMaterial({color:style.shirt||0x3a6ea5});
  const pants=new THREE.MeshLambertMaterial({color:style.pants||0x2c3540});
  const hairM=new THREE.MeshLambertMaterial({color:style.hair||0x2a1c14});
  const sc=style.scale||1;
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.34*sc,.48*sc,.2*sc),cloth);torso.position.y=1.05*sc;g.add(torso);
  const hips=new THREE.Mesh(new THREE.BoxGeometry(.32*sc,.28*sc,.18*sc),pants);hips.position.y=.72*sc;g.add(hips);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.16*sc,10,8),skin);head.position.y=1.42*sc;g.add(head);
  if(style.hair!=='none'){const hair=new THREE.Mesh(new THREE.SphereGeometry(.17*sc,8,6),hairM);hair.position.y=1.5*sc;hair.scale.set(1,.7,1.05);g.add(hair);}
  if(style.hat){const hat=new THREE.Mesh(new THREE.CylinderGeometry(.18*sc,.2*sc,.08*sc,10),new THREE.MeshLambertMaterial({color:style.hat}));hat.position.y=1.58*sc;g.add(hat);
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(.28*sc,.28*sc,.02*sc,12),hat.material);brim.position.y=1.54*sc;g.add(brim);}
  const arms=[],legs=[];
  for(const s of[-1,1]){
    const arm=new THREE.Group();arm.position.set(s*.22*sc,1.22*sc,0);g.add(arm);
    const upper=new THREE.Mesh(new THREE.BoxGeometry(.1*sc,.36*sc,.1*sc),cloth);upper.position.y=-.16*sc;arm.add(upper);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.055*sc,6,6),skin);hand.position.y=-.36*sc;arm.add(hand);
    arms.push(arm);
    const leg=new THREE.Group();leg.position.set(s*.1*sc,.58*sc,0);g.add(leg);
    const thigh=new THREE.Mesh(new THREE.BoxGeometry(.12*sc,.34*sc,.12*sc),pants);thigh.position.y=-.16*sc;leg.add(thigh);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(.12*sc,.06*sc,.18*sc),new THREE.MeshLambertMaterial({color:style.shoes||0x1a1512}));shoe.position.set(0,-.36*sc,.02*sc);leg.add(shoe);
    legs.push(leg);
  }
  noRayMesh(g);g.userData.npc=true;
  return {g,arms,legs,sc};
}
function buildMapNpcs(world,rng,SH){
  clearMapLife();
  const styles=[
    {name:'Папа',shirt:0x2f6b4f,pants:0x243040,hair:0x3b2a1c,hat:0x5a4634,scale:1},
    {name:'Мама',shirt:0xc45d7a,pants:0x3a2f4a,hair:0x1a1210,scale:.94},
    {name:'Жаклин',shirt:0x7a5ccc,pants:0x4a3a6a,hair:0x4a2a18,scale:.78},
    {name:'Подросток',shirt:0x2a6f9a,pants:0x1c2430,hair:0x1c1410,scale:.96},
    {name:'Сосед',shirt:0xc48a3a,pants:0x3a4538,hair:0x6a4a2a,hat:0xd8c8a0,scale:1},
    {name:'Почтальон',shirt:0x3a6ea5,pants:0x2c3540,hair:'none',hat:0x1e3a6e,scale:1,shoes:0x222},
    {name:'Джоггер',shirt:0xe07040,pants:0x202830,hair:0x2a1c14,scale:.98},
    {name:'Соседка',shirt:0x5aaa8a,pants:0x3a2f4a,hair:0x5a3a22,scale:.92}
  ];
  const n=Math.min(styles.length, save.gfx==='low'?4:8);
  for(let i=0;i<n;i++){
    const st=styles[i],parts=makeNpcFigure(st);
    const rad=18+rng()*42+i*7,ang0=rng()*Math.PI*2,spd=.85+rng()*.7;
    const dir=rng()<.5?1:-1;
    parts.g.position.set(Math.cos(ang0)*rad,0,Math.sin(ang0)*rad);
    world.add(parts.g);
    mapNpcs.push({...parts,rad,ang:ang0,spd,dir,phase:rng()*6.28,bob:rng()*6.28,name:st.name,style:st});
  }
}
function updMapNpcs(dt){
  if(!mapNpcs.length)return;
  const t=performance.now()*.001;
  mapNpcs.forEach(n=>{
    n.ang+=dt*(n.spd/Math.max(8,n.rad))*n.dir;
    const x=Math.cos(n.ang)*n.rad,z=Math.sin(n.ang)*n.rad;
    const y=H(x,z);
    n.g.position.set(x,y,z);
    n.g.rotation.y=n.ang+(n.dir>0?Math.PI/2:-Math.PI/2);
    n.phase+=dt*n.spd*3.2;
    const swing=Math.sin(n.phase)*.55;
    if(n.legs[0])n.legs[0].rotation.x=swing;if(n.legs[1])n.legs[1].rotation.x=-swing;
    if(n.arms[0])n.arms[0].rotation.x=-swing*.7;if(n.arms[1])n.arms[1].rotation.x=swing*.7;
    n.g.position.y=y+.02+Math.abs(Math.sin(n.phase))*0.03;
    // tiny head look
    n.bob+=dt;n.g.children.forEach(c=>{if(c.geometry&&c.geometry.type==='SphereGeometry'&&c.position.y>1.3*n.sc)c.rotation.y=Math.sin(n.bob*.7)*.15;});
  });
}
function buildMapBirds(world,rng){
  mapBirds=[];
  const n=save.gfx==='low'?6:14;
  const mat=new THREE.MeshLambertMaterial({color:0x2a2a2e,side:THREE.DoubleSide});
  for(let i=0;i<n;i++){
    const g=new THREE.Group();
    const wingL=new THREE.Mesh(new THREE.PlaneGeometry(.55,.12),mat);wingL.position.set(-.22,0,0);wingL.rotation.z=.2;g.add(wingL);
    const wingR=new THREE.Mesh(new THREE.PlaneGeometry(.55,.12),mat);wingR.position.set(.22,0,0);wingR.rotation.z=-.2;g.add(wingR);
    const body=new THREE.Mesh(new THREE.SphereGeometry(.08,6,5),mat);g.add(body);
    noRayMesh(g);
    const rad=30+rng()*90,ang=rng()*6.28,hgt=8+rng()*14,spd=.4+rng()*.5;
    g.position.set(Math.cos(ang)*rad,hgt,Math.sin(ang)*rad);
    world.add(g);
    mapBirds.push({g,wingL,wingR,rad,ang,hgt,spd,phase:rng()*6.28,dir:rng()<.5?1:-1});
  }
}
function updMapBirds(dt){
  mapBirds.forEach(b=>{
    b.ang+=dt*b.spd*.15*b.dir;b.phase+=dt*8;
    const x=Math.cos(b.ang)*b.rad,z=Math.sin(b.ang)*b.rad;
    const y=b.hgt+Math.sin(b.phase*.3)*1.2;
    b.g.position.set(x,y,z);
    b.g.rotation.y=b.ang+(b.dir>0?Math.PI/2:-Math.PI/2);
    const flap=Math.sin(b.phase)*.55;
    b.wingL.rotation.z=.25+flap;b.wingR.rotation.z=-.25-flap;
  });
}
function buildYardDecor(world,rng,SH,map){
  const wood=new THREE.MeshStandardMaterial({color:0x8a6a48,roughness:.9,metalness:0});
  const metal=new THREE.MeshStandardMaterial({color:0x6a7278,roughness:.55,metalness:.35});
  const white=new THREE.MeshStandardMaterial({color:0xece8e0,roughness:.85});
  const green=new THREE.MeshStandardMaterial({color:0x3d6b45,roughness:.92});
  const palmTrunk=new THREE.MeshStandardMaterial({color:0x8a7355,roughness:.95});
  const palmLeaf=new THREE.MeshLambertMaterial({color:0x3f8a4a,side:THREE.DoubleSide});
  // mailbox near tower
  {const post=new THREE.Mesh(new THREE.BoxGeometry(.08,1.1,.08),wood);post.position.set(4.2,H(4.2,-3.5)+.55,-3.5);post.castShadow=SH;world.add(post);
   const box=new THREE.Mesh(new THREE.BoxGeometry(.45,.28,.28),metal);box.position.set(4.2,H(4.2,-3.5)+1.15,-3.5);box.castShadow=SH;world.add(box);
   const flag=new THREE.Mesh(new THREE.BoxGeometry(.18,.06,.02),new THREE.MeshLambertMaterial({color:0xd4452a}));flag.position.set(4.45,H(4.2,-3.5)+1.22,-3.5);world.add(flag);}
  // fence arc around yard (not blocking tower)
  const posts=18;
  for(let i=0;i<posts;i++){
    const a=(i/posts)*Math.PI*1.35-0.4,r=11+Math.sin(i)*.4;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.hypot(x,z)<5)continue;
    const p=new THREE.Mesh(new THREE.BoxGeometry(.12,1.15,.12),wood);p.position.set(x,H(x,z)+.55,z);p.castShadow=SH;world.add(p);
    if(i<posts-1){
      const a2=((i+1)/posts)*Math.PI*1.35-0.4,r2=11+Math.sin(i+1)*.4;
      const x2=Math.cos(a2)*r2,z2=Math.sin(a2)*r2;
      const rail=new THREE.Mesh(new THREE.BoxGeometry(.08,.06,Math.hypot(x2-x,z2-z)*.98),wood);
      rail.position.set((x+x2)/2,H(x,z)+.85,(z+z2)/2);rail.lookAt(x2,H(x,z)+.85,z2);world.add(rail);
    }
  }
  // Florida palms (realMap + dania) — keep clear of tower
  const palmN=map.realMap?(save.gfx==='low'?8:16):6;
  for(let i=0;i<palmN;i++){
    const a=rng()*Math.PI*2,r=22+rng()*55;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.hypot(x,z)<14)continue;
    const h=4.5+rng()*3.5;
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.22,h,7),palmTrunk);
    trunk.position.set(x,H(x,z)+h/2,z);trunk.castShadow=SH;world.add(trunk);
    const top=H(x,z)+h;
    for(let k=0;k<7;k++){
      const leaf=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.35),palmLeaf);
      leaf.position.set(x,top,z);
      leaf.rotation.y=(k/7)*Math.PI*2;leaf.rotation.z=.55+rng()*.25;leaf.rotation.x=(rng()-.5)*.2;
      world.add(leaf);
    }
  }
  // hedge bushes near yard
  const hedgeN=map.realMap?(save.gfx==='low'?20:40):12;
  for(let i=0;i<hedgeN;i++){
    const a=rng()*Math.PI*2,r=13+rng()*28;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.hypot(x,z)<10)continue;
    const bush=new THREE.Mesh(new THREE.SphereGeometry(.7+rng()*.5,8,6),green);
    bush.position.set(x,H(x,z)+.45,z);bush.scale.set(1.2,.75,1.1);bush.castShadow=SH;world.add(bush);
  }
  // street lamps
  const lampN=map.realMap?6:3;
  for(let i=0;i<lampN;i++){
    const a=(i/lampN)*Math.PI*2+0.3,r=28+i*3;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,3.6,6),metal);pole.position.set(x,H(x,z)+1.8,z);world.add(pole);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.18,8,6),new THREE.MeshStandardMaterial({color:0xfff2c4,emissive:0xffd89a,emissiveIntensity:.55,roughness:.4}));
    head.position.set(x,H(x,z)+3.55,z);world.add(head);
    if(SH){const pl=new THREE.PointLight(0xffe0a8,.35,18,2);pl.position.set(x,H(x,z)+3.4,z);world.add(pl);}
  }
  // picnic table
  {const tx=6.5,tz=5.2,y=H(tx,tz);
   const top=new THREE.Mesh(new THREE.BoxGeometry(1.6,.08,.9),wood);top.position.set(tx,y+.78,tz);top.castShadow=SH;world.add(top);
   for(const sx of[-.65,.65]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.08,.75,.08),wood);leg.position.set(tx+sx,y+.38,tz);world.add(leg);}
   const bench=new THREE.Mesh(new THREE.BoxGeometry(1.5,.06,.28),wood);bench.position.set(tx,y+.42,tz+.7);world.add(bench);
   const bench2=bench.clone();bench2.position.set(tx,y+.42,tz-.7);world.add(bench2);}
  // parked car silhouette (decorative)
  if(map.realMap){
    const car=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(4.2,1.1,1.8),new THREE.MeshStandardMaterial({color:0x3a5a7a,roughness:.45,metalness:.2}));body.position.y=.75;car.add(body);
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.2,.85,1.7),new THREE.MeshStandardMaterial({color:0x9ec4e0,roughness:.3,metalness:.1,transparent:true,opacity:.85}));cabin.position.set(-.2,1.45,0);car.add(cabin);
    for(const [wx,wz] of[[-1.3,.95],[1.2,.95],[-1.3,-.95],[1.2,-.95]]){
      const wh=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.22,10),new THREE.MeshLambertMaterial({color:0x1a1a1a}));
      wh.rotation.z=Math.PI/2;wh.position.set(wx,.35,wz);car.add(wh);
    }
    noRayMesh(car);car.position.set(-22,H(-22,14),14);car.rotation.y=.4;world.add(car);
  }
  // Florida lawn tufts near tower even on realMap
  if(map.realMap){
    const lawn=new THREE.MeshLambertMaterial({color:0x5a9a4a,side:THREE.DoubleSide});
    const blade=new THREE.PlaneGeometry(.35,.55);blade.translate(0,.28,0);
    const n=save.gfx==='low'?80:180;
    for(let i=0;i<n;i++){
      const a=rng()*Math.PI*2,r=5+Math.pow(rng(),1.2)*16;
      const x=Math.cos(a)*r,z=Math.sin(a)*r;
      const g1=new THREE.Mesh(blade,lawn);g1.position.set(x,H(x,z),z);g1.rotation.y=rng()*6;world.add(g1);
      const g2=g1.clone();g2.rotation.y+=1.2;world.add(g2);
    }
  }
}
function buildPrettyTower(world,SH){
  const wood=new THREE.MeshStandardMaterial({color:0xa07a58,roughness:.9});
  const dark=new THREE.MeshStandardMaterial({color:0x6a4e38,roughness:.92});
  const roofM=new THREE.MeshStandardMaterial({color:0x5a4030,roughness:.85});
  // roof pyramid
  const roof=new THREE.Mesh(new THREE.ConeGeometry(2.6,1.1,4),roofM);
  roof.position.set(0,EYE-.2,0);roof.rotation.y=Math.PI/4;roof.castShadow=SH;world.add(roof);
  // ladder
  for(let i=0;i<8;i++){
    const rung=new THREE.Mesh(new THREE.BoxGeometry(.9,.05,.05),dark);
    rung.position.set(1.55,EYE-4.2+i*.42,-1.35);world.add(rung);
  }
  const railL=new THREE.Mesh(new THREE.BoxGeometry(.06,3.6,.06),dark);railL.position.set(1.15,EYE-2.5,-1.35);world.add(railL);
  const railR=railL.clone();railR.position.x=1.95;world.add(railR);
  // flag
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,2.2,6),dark);pole.position.set(-1.2,EYE+.4,-1.2);world.add(pole);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.55),new THREE.MeshLambertMaterial({color:0x2f6b4f,side:THREE.DoubleSide}));
  flag.position.set(-.55,EYE+1.1,-1.2);flag.name='yardFlag';world.add(flag);
  // hanging lantern
  const lan=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshStandardMaterial({color:0xffe0a0,emissive:0xffc878,emissiveIntensity:.7}));
  lan.position.set(0,EYE-.55,-1.2);world.add(lan);
}
function enrichRealMapMaterial(tm){
  if(!tm||!tm.map)return tm;
  tm.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       // Florida yard grade: warmer midtones, gentle contrast, soft horizon haze
       diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.92));
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95,0.90,0.78), 0.08);
       diffuseColor.rgb *= vec3(1.05, 1.02, 0.96);
       float luma = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));
       diffuseColor.rgb = mix(vec3(luma), diffuseColor.rgb, 1.12);
      `
    );
  };
  tm.needsUpdate=true;
  return tm;
}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "function buildMapNpcs(" in text and "function enrichRealMapMaterial(" in text:
        print("Map beauty already present")
        return

    # Inject NPC/beauty helpers before buildWorld
    if "function buildMapNpcs(" not in text:
        text = must_replace(
            text,
            "function disposeWorld(){",
            NPC_JS + "\nfunction disposeWorld(){",
            "npc_js",
        )

    # Clear map life on dispose
    text = must_replace(
        text,
        "function disposeWorld(){\n  if(!world)return;scene.remove(world);\n  world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)[].concat(o.material).forEach(m=>m.dispose());});\n  world=null;\n}",
        "function disposeWorld(){\n  clearMapLife();\n  if(!world)return;scene.remove(world);\n  world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)[].concat(o.material).forEach(m=>m.dispose());});\n  world=null;\n}",
        "dispose",
    )

    # Soften realMap: allow some yard life instead of zeroing everything
    text = must_replace(
        text,
        "const rng=mulberry32(11+MAPS.indexOf(map)*7),Q=GFX(),SH=Q.shadows;if(map.realMap){Q.ferns=0;Q.flowers=0;Q.grass=0;Q.patches=0;}",
        "const rng=mulberry32(11+MAPS.indexOf(map)*7),Q=GFX(),SH=Q.shadows;if(map.realMap){Q.ferns=0;Q.flowers=0;Q.grass=0;Q.patches=0;/* yard decor + lawn handled below */}",
        "realmap_q",
    )

    # Enrich satellite material
    text = must_replace(
        text,
        "tm=new THREE.MeshStandardMaterial({map:window.REALMAP_TEX,roughness:.92,metalness:0,color:0xffffff});\n   }else{try{tm=terrainMaterial(map);}catch(e){reportErr('Земля',e);tm=new THREE.MeshLambertMaterial({color:map.ground[0]});}}",
        "tm=enrichRealMapMaterial(new THREE.MeshStandardMaterial({map:window.REALMAP_TEX,roughness:.88,metalness:0,color:0xffffff}));\n   }else{try{tm=terrainMaterial(map);}catch(e){reportErr('Земля',e);tm=new THREE.MeshLambertMaterial({color:map.ground[0]});}}",
        "realmap_mat",
    )

    # Allow light bushes on realMap (Florida hedges) — replace early return
    text = must_replace(
        text,
        "sec('bushes',()=>{\n  if(map.realMap)return; // keep satellite streets readable\n  {const bn=sav?260:200,ltex=leafCardTex(),b=inst(crownGeo(mulberry32(3),20,1,.75,1,.55,1.05),cardM(ltex,true),bn,false),bh=map.bush;\n   scatter(bn,25,480).forEach(([x,z],i)=>{place(b,i,x,z,.6+rng()*.9,.8,.05);b.setColorAt(i,_c.setHSL(bh[0]+rng()*bh[1],Math.min(1,bh[2]+.15),Math.min(.85,bh[3]*1.7+.12+rng()*.1)));});}\n  });",
        "sec('bushes',()=>{\n  if(map.realMap){const bn=save.gfx==='low'?40:90,ltex=leafCardTex(),b=inst(crownGeo(mulberry32(3),20,1,.75,1,.55,1.05),cardM(ltex,true),bn,false),bh=map.bush;\n   scatter(bn,16,120,(x,z,r)=>r>14&&r<95).forEach(([x,z],i)=>{place(b,i,x,z,.55+rng()*.7,.75,.05);b.setColorAt(i,_c.setHSL(.28+rng()*.06,.35+rng()*.15,.28+rng()*.12));});return;}\n  {const bn=sav?260:200,ltex=leafCardTex(),b=inst(crownGeo(mulberry32(3),20,1,.75,1,.55,1.05),cardM(ltex,true),bn,false),bh=map.bush;\n   scatter(bn,25,480).forEach(([x,z],i)=>{place(b,i,x,z,.6+rng()*.9,.8,.05);b.setColorAt(i,_c.setHSL(bh[0]+rng()*bh[1],Math.min(1,bh[2]+.15),Math.min(.85,bh[3]*1.7+.12+rng()*.1)));});}\n  });",
        "bushes_real",
    )

    # Upgrade hunting tower + add yard/NPCs/birds after tower
    text = must_replace(
        text,
        "sec('hunting tower',()=>{\n  EYE=H(0,0)+4.6;\n  {const wood=stdM(barkTex(),0xa07a58,.9);const plat=new THREE.Mesh(new THREE.BoxGeometry(3,.25,3),wood);plat.position.set(0,EYE-1.75,0);plat.castShadow=SH;world.add(plat);\n   for(const sx of[-1,1])for(const sz of[-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(.2,4,.2),wood);l.position.set(sx*1.3,EYE-3.8,sz*1.3);l.castShadow=SH;world.add(l);}\n   const rail=new THREE.Mesh(new THREE.BoxGeometry(3,.12,.12),wood);rail.position.set(0,EYE-.85,-1.45);world.add(rail);}\n  });\n  camera.position.set(0,EYE,0);skyMesh.position.copy(camera.position);\n  blockers.length=0;blockers.push(...solid,animalRoot);\n  calmConditions();\n}",
        "sec('hunting tower',()=>{\n  EYE=H(0,0)+4.6;\n  {const wood=stdM(barkTex(),0xa07a58,.9);const plat=new THREE.Mesh(new THREE.BoxGeometry(3.2,.22,3.2),wood);plat.position.set(0,EYE-1.75,0);plat.castShadow=SH;world.add(plat);\n   for(const sx of[-1,1])for(const sz of[-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(.22,4.1,.22),wood);l.position.set(sx*1.35,EYE-3.85,sz*1.35);l.castShadow=SH;world.add(l);}\n   for(const [dx,dz,sx,sz] of[[0,-1.5,3.2,.1],[0,1.5,3.2,.1],[-1.5,0,.1,3.2],[1.5,0,.1,3.2]]){const rail=new THREE.Mesh(new THREE.BoxGeometry(sx,.14,sz),wood);rail.position.set(dx,EYE-.82,dz);world.add(rail);}\n   try{buildPrettyTower(world,SH);}catch(e){reportErr('Башня',e);}}\n  });\n  sec('yard decor + NPCs',()=>{\n    try{buildYardDecor(world,rng,SH,map);}catch(e){reportErr('Двор',e);}\n    try{buildMapNpcs(world,rng,SH);}catch(e){reportErr('NPC',e);}\n    try{buildMapBirds(world,rng);}catch(e){reportErr('Птицы',e);}\n  });\n  camera.position.set(0,EYE,0);skyMesh.position.copy(camera.position);\n  blockers.length=0;blockers.push(...solid,animalRoot);\n  calmConditions();\n}",
        "tower_npc",
    )

    # Animate NPCs/birds + flag wave in main loop
    text = must_replace(
        text,
        "  for(const a of animals)if(!a.removed)updAnimal(a,dt);\n  animals=animals.filter(a=>{if(a.removed)return false;if(a.state==='dead'&&a.deadT>40){removeAnimal(a);return false;}return true;});\n  GRASS_U.uTime.value+=dt;FOLIAGE_U.uTime.value+=dt;skyU.uTime.value+=dt;",
        "  for(const a of animals)if(!a.removed)updAnimal(a,dt);\n  animals=animals.filter(a=>{if(a.removed)return false;if(a.state==='dead'&&a.deadT>40){removeAnimal(a);return false;}return true;});\n  try{updMapNpcs(dt);updMapBirds(dt);}catch(e){}\n  if(world){const fl=world.getObjectByName('yardFlag');if(fl){fl.rotation.y=Math.sin(performance.now()*.002)*.35;fl.scale.x=1+.08*Math.sin(performance.now()*.003);}}\n  GRASS_U.uTime.value+=dt;FOLIAGE_U.uTime.value+=dt;skyU.uTime.value+=dt;",
        "loop_npc",
    )

    # Slightly nicer Dania sky/fog defaults for atmosphere
    text = must_replace(
        text,
        "{id:'dania',name:'Dania Beach',need:0,desc:'1464 W Dixie Highway — real streets and satellite ground around your home.',\n"
        "   sky:0xb9d6e8,fog:[120,620],hemi:[0xf2f7ff,0x4a5a48,.95],sun:[0xfff2d2,.85],ground:[0x6a8a4a,0x8a9a5a,0x4a6a3a],amp:.08,\n"
        "   trees:35,tree:'acacia',crown:[.28,.05,.32,.14,.22,.07],bush:[.22,.06,.35,.28],rock:0x8a8578,",
        "{id:'dania',name:'Dania Beach',need:0,desc:'1464 W Dixie Highway — real streets and satellite ground around your home.',\n"
        "   sky:0xc5dff0,fog:[140,680],hemi:[0xfff6ea,0x5a6a52,1.05],sun:[0xffe8c4,.95],ground:[0x6a8a4a,0x8a9a5a,0x4a6a3a],amp:.08,\n"
        "   trees:48,tree:'acacia',crown:[.28,.05,.35,.14,.24,.07],bush:[.26,.06,.38,.3],rock:0x8a8578,",
        "dania_atmos",
    )

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()

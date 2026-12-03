import type {ModulePart,LanternId,DungeonId,DungeonModule} from './dungeon-recipes';
import {part} from './dungeon-recipes';
/** Nine painted surface IDs; the source palette remains authoritative. */
export function dungeonSurface(id:DungeonId,m:string,p:ModulePart):number{
 if(p.palette===5)return 3;
 if(m==='rail_segment'||m==='mine_cart')return p.palette===0||p.palette===2?1:3;
 if(id==='root_caves')return p.palette===0||m.startsWith('root')?2:0;
 if(id==='mangrove_maze')return m.includes('root')||p.palette===0||p.palette===8?4:1;
 if(id==='sunken_galleon')return 5;
 if(id==='soot_fort')return 6;
 if(id==='the_sink')return 8;
 if(id==='moon_glade')return 7;
 if(id==='old_mines')return p.palette===0||p.palette===2?1:0;
 return 0;
}
/** Additional geometry stays inside existing W1 floor/wall extents, apart from shallow non-collision trim. */
export function detailModule(id:DungeonId,m:DungeonModule):DungeonModule{
 const p=[...m.parts];const add=(...args:Parameters<typeof part>)=>p.push(part(...args));
 if(m.id==='wall'){
  if(id==='flooded_shrine'||id==='root_caves'||id==='the_sink'||id==='moon_glade'){
   // Staggered coping and carved pilaster face; the masonry atlas supplies small joints.
   add('box',0,2.10,.125,1.99,.16,.075,id==='moon_glade'?9:4);
   for(const s of [-1,1]){add('box',s*.83,1.15,.135,.14,1.82,.09,id==='the_sink'?10:4);add('box',s*.83,.27,.18,.26,.15,.12,3);}
  }else{
   for(const s of [-1,1])add('box',s*.86,1.12,.14,.15,2.13,.09,id==='soot_fort'?6:2);
   add('box',0,1.82,.14,1.8,.12,.09,2);add('box',0,.44,.14,1.8,.12,.09,2);
   if(id==='sunken_galleon')for(let i=0;i<4;i++)add('cylinder',-.75+i*.49,.27,.20,.13,.045,.11,15,Math.PI/2);
  }
 }
 if(m.id==='floor'){
  if(id==='old_mines')for(const x of [-.45,.45])add('box',x,.268,0,.07,.035,1.99,5);
  if(id==='moon_glade'||id==='flooded_shrine')for(const s of [-1,1]){add('box',s*.85,.256,0,.095,.016,1.82,9);add('box',0,.256,s*.85,1.82,.016,.095,9);}
 }
 if(m.id==='root_arch'||m.id==='root_bridge'||m.id==='mangrove_root')for(const s of [-1,1]){add('cylinder',s*.82,.48,.18,.15,1.04,.15,0,0,0,-s*.72);add('cylinder',s*.55,.39,-.15,.12,.87,.12,8,0,0,s*.6);add('cone',s*.93,.17,.23,.20,.33,.20,7,0,0,s*.45);}
 if(m.id==='mine_cart'){for(const s of [-1,1]){add('box',s*.52,.66,0,.06,.09,1.55,5);add('box',s*.52,.41,0,.06,.085,1.55,5);}for(let i=0;i<5;i++)add('box',Math.sin(i*2.4)*.29,.54,Math.cos(i*2.4)*.47,.29,.24,.30,i%2?3:10,.22,i*.3,.18);}
 if(m.id==='hull_rib'){for(const s of [-1,1]){add('cylinder',s*.50,.47,0,.23,1.05,.23,0,0,0,s*.7);add('cylinder',s*.72,1.30,0,.25,.95,.25,6,0,0,-s*.10);}}
 if(m.id==='cargo_barrel'||m.id==='resin_barrel'){for(let i=0;i<8;i++){const a=i*Math.PI/4;add('box',Math.sin(a)*.336,.44,Math.cos(a)*.336,.026,.65,.026,2,0,a);}add('cylinder',0,.94,0,.29,.075,.29,2);}
 return {...m,parts:p};
}
export function lanternCrystal(id:LanternId):{position:[number,number,number];size:[number,number,number]}{switch(id){case 'lake':return {position:[0,2.48,0],size:[1,1.1,1]};case 'forest':return {position:[0,1.98,.04],size:[1.22,1.5,1.15]};case 'meadow':return {position:[0,2.20,0],size:[1.2,1.05,1.2]};case 'ridge':return {position:[0,2.64,0],size:[1.05,1.40,1.05]};case 'lighthouse':return {position:[0,3.87,0],size:[1.5,1.2,1.5]};case 'heart':return {position:[0,1.96,0],size:[2.1,3.4,1.65]};case 'crossroads':return {position:[0,2.50,0],size:[.95,1.1,.95]};}}
export function distinctLantern(id:LanternId):ModulePart[]{const p:ModulePart[]=[];const add=(...args:Parameters<typeof part>)=>p.push(part(...args));const pi=Math.PI;
 switch(id){
 case 'lake': // wooden dock, stilt frame, hanging lantern
  for(const x of [-.57,.57])for(const z of [-.49,.49]){add('cylinder',x,.58,z,.15,1.16,.15,0);add('cylinder',x,1.04,z,.21,.14,.21,9);}
  for(let i=0;i<5;i++)add('box',0,1.17,(i-2)*.23,1.54,.13,.22,i%2?1:0);for(const x of [-.48,.48]){add('cylinder',x,1.83,0,.13,1.28,.13,0);add('cylinder',x*.66,2.48,0,.12,.26,.12,9);}add('box',0,2.79,0,1.11,.13,.62,0);add('cylinder',0,2.69,0,.13,.18,.13,9);add('cylinder',0,2.23,0,.68,.12,.68,9);add('cone',0,2.84,0,.90,.32,.90,2);break;
 case 'forest': // roots clasp the stone, crown of leaves
  add('cylinder',0,.18,0,1.68,.35,1.55,8);add('cylinder',0,.52,0,.92,.36,.91,3);add('cylinder',0,1.06,0,.63,.92,.66,0);for(let i=0;i<6;i++){const a=i*pi/3,x=Math.sin(a),z=Math.cos(a);add('cylinder',x*.53,.57,z*.53,.26,1.25,.26,0,Math.cos(a)*.53,a,-Math.sin(a)*.53);add('cone',x*.71,.24,z*.71,.42,.46,.42,8,Math.cos(a)*.72,a,-Math.sin(a)*.72);add('cylinder',x*.41,1.79,z*.41,.15,.94,.15,6,Math.cos(a)*.22,a,-Math.sin(a)*.22);add('cone',x*.48,2.42,z*.48,.44,.45,.38,7,Math.cos(a)*.78,a,-Math.sin(a)*.78);}add('cylinder',0,1.58,0,.78,.14,.78,9);break;
 case 'meadow': // a grassy mound with woven fence and four-legged shrine
  add('cylinder',0,.19,0,2.12,.37,1.94,7);add('cylinder',0,.44,0,1.43,.19,1.43,4);for(let i=0;i<10;i++){const a=i*pi/5;add('cylinder',Math.sin(a)*.91,.62,Math.cos(a)*.91,.105,.48,.105,0);if(i<8)for(const y of [.55,.77])add('box',Math.sin(a+pi/10)*.88,y,Math.cos(a+pi/10)*.88,.57,.065,.07,1,0,a+pi/10);}
  for(const x of [-.39,.39])for(const z of [-.39,.39])add('cylinder',x,1.36,z,.13,1.64,.13,0);add('cylinder',0,1.87,0,.80,.14,.80,9);add('cone',0,2.76,0,1.34,.72,1.34,9);break;
 case 'ridge': // stepped carved stone shrine, thick buttresses
  add('box',0,.13,0,1.8,.26,1.67,3);add('box',0,.34,0,1.42,.16,1.35,4);add('box',0,.58,0,1.08,.30,1.08,3);add('box',0,1.36,0,.71,1.35,.71,3);for(let i=0;i<4;i++){const a=i*pi/2;add('box',Math.sin(a)*.52,1.54,Math.cos(a)*.52,.25,1.83,.27,4,0,a);add('box',Math.sin(a)*.52,2.38,Math.cos(a)*.52,.36,.22,.36,9,0,a);}add('cylinder',0,2.24,0,.82,.17,.82,4);add('box',0,3.02,0,1.18,.22,1.18,3);add('cone',0,3.36,0,1.18,.48,1.18,4);break;
 case 'lighthouse': // flared stone tower with balcony and glazed crown
  add('cylinder',0,.15,0,2.00,.30,2.00,3);for(let i=0;i<6;i++)add('cylinder',0,.48+i*.50,0,1.56-i*.09,.49,1.56-i*.09,i%3===1?15:3);add('box',0,.83,.78,.37,.78,.10,2);add('box',0,1.96,.65,.18,.34,.09,13);add('cylinder',0,3.34,0,1.91,.20,1.91,4);for(let i=0;i<8;i++){const a=i*pi/4;add('cylinder',Math.sin(a)*.83,3.63,Math.cos(a)*.83,.09,.49,.09,9);add('box',Math.sin(a+pi/8)*.79,3.72,Math.cos(a+pi/8)*.79,.61,.085,.085,9,0,a+pi/8);}add('cylinder',0,3.62,0,1.23,.16,1.23,9);add('cone',0,4.57,0,1.40,.62,1.40,2);break;
 case 'heart': // freestanding crystal surrounded by broken stone petals
  add('cylinder',0,.20,0,2.32,.40,2.32,3);add('cylinder',0,.45,0,1.82,.16,1.82,4);for(let i=0;i<6;i++){const a=i*pi/3,x=Math.sin(a),z=Math.cos(a);add('cone',x*.84,.91,z*.84,.52,1.16,.48,10,Math.cos(a)*.28,a,-Math.sin(a)*.28);add('cone',x*1.13,.54,z*1.13,.33,.79,.33,11,Math.cos(a)*.42,a,-Math.sin(a)*.42);}add('cylinder',0,.72,0,.91,.23,.91,9);break;
 case 'crossroads': // signpost with directional blades, hanging crystal cage
  add('cylinder',0,.11,0,1.2,.22,1.2,3);add('cylinder',0,1.10,0,.27,2.18,.27,0);add('box',0,2.25,0,.94,.16,.21,6,0,.6);for(let i=0;i<3;i++){const a=.55+i*2.05,x=Math.cos(a),z=Math.sin(a),y=1.36+i*.29;add('box',x*.36,y,z*.36,.72,.22,.12,1,0,-a);add('cone',x*.79,y,z*.79,.23,.33,.12,1,0,-a,-pi/2);add('box',x*.40,y+.025,z*.40,.18,.08,.13,9,0,-a);}add('cylinder',0,2.22,0,.64,.13,.64,9);for(let i=0;i<4;i++){const a=i*pi/2;add('cylinder',Math.sin(a)*.30,2.50,Math.cos(a)*.30,.065,.64,.065,9);}add('cone',0,2.94,0,.88,.38,.88,2);break;
 }
 return p;
}

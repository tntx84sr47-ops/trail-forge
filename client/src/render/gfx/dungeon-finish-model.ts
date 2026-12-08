import type {DungeonId} from '../../mobs/dungeon-recipes.ts';
export type DungeonFinish='limestone'|'roots'|'mine'|'mangrove'|'ship'|'fort'|'karst'|'moonstone';
export const DUNGEON_FINISH:Readonly<Record<DungeonId,{finish:DungeonFinish;wet:number;relief:number;tint:readonly [number,number,number]}>>={
 flooded_shrine:{finish:'limestone',wet:.78,relief:.65,tint:[.89,.98,1.01]},
 root_caves:{finish:'roots',wet:.62,relief:.88,tint:[.87,1.01,.83]},
 old_mines:{finish:'mine',wet:.28,relief:.82,tint:[1.05,.96,.85]},
 mangrove_maze:{finish:'mangrove',wet:.88,relief:.72,tint:[.82,1.02,.90]},
 sunken_galleon:{finish:'ship',wet:.92,relief:.58,tint:[.88,.98,1.03]},
 soot_fort:{finish:'fort',wet:.18,relief:.57,tint:[1.04,.92,.83]},
 the_sink:{finish:'karst',wet:.72,relief:.92,tint:[.95,.93,1.04]},
 moon_glade:{finish:'moonstone',wet:.35,relief:.42,tint:[1.01,1.03,1.04]}
};
/** Scalar fields shared by CPU preview and shader. These are stylized finish
 * values on top of the existing painted atlas, not a new atlas or light system. */
export const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
export function smooth(a:number,b:number,x:number){const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);}
export function surfaceFinish(u:number,v:number,worldY:number,wet:number,relief:number,wood:boolean){
 const wave=Math.sin(u*8.2+Math.sin(v*3.1)*1.15)*Math.cos(v*5.7+Math.sin(u*2.6));
 const grain=wood?Math.sin(u*28+Math.sin(v*2.1)*1.4):Math.sin(u*21+Math.sin(v*12))*Math.sin(v*17);
 const seam=wood?1-smooth(.015,.085,Math.abs(Math.sin(u*3.7+Math.sin(v*1.3)*.11))):1-smooth(.035,.16,Math.abs(Math.sin(v*5.4+Math.sin(u*2.1)*.24)));
 const damp=wet*(1-smooth(.15,1.3,worldY))*(.45+.55*smooth(-.35,.7,wave));
 const shade=1+relief*(.065*wave+.035*grain-.13*seam)-.20*damp;
 return {shade,damp,seam,grain};
}

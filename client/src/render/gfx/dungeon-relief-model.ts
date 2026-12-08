import type {DungeonId} from '../../mobs/dungeon-recipes.ts';
export interface ReliefPanel {x:number;y:number;w:number;h:number;tilt:number;color:string}
const stones:Partial<Record<DungeonId,readonly [string,string,string]>>={
 flooded_shrine:['#8e9386','#787e73','#a2a597'],
 root_caves:['#6f7767','#5e6559','#818778'],
 the_sink:['#797681','#686773','#908b91'],
 moon_glade:['#ada99d','#9a9b90','#bcb6a4']
};
const timbers:Partial<Record<DungeonId,readonly [string,string,string]>>={
 old_mines:['#67513b','#7c6045','#4b4235'],
 mangrove_maze:['#59694e','#6d7659','#454f3c'],
 sunken_galleon:['#625449','#7c6953','#4c5148'],
 soot_fort:['#806048','#92735a','#604935']
};
const hash=(n:number)=>{const h=Math.sin(n*127.1+41.7)*43758.5453;return h-Math.floor(h);};
/** Shallow visual inlay in central existing wall face, never doorway/gate.
 * Existing pilasters at +/- .83, coping at 2.10, lower base at .15.
 * Max 18 panels per wall; near view only. */
export function wallRelief(id:DungeonId,seed:number):ReliefPanel[]{
 const a:ReliefPanel[]=[];const p=stones[id]??timbers[id];if(!p)return a;
 if(stones[id]){
   // Irregular courses, small staggered slabs; preserve border and trim.
   for(let row=0;row<5;row++){
    const y=.49+row*.32, count=row%2?4:3;
    for(let j=0;j<count;j++){
      const w=1.43/count,x=-.715+w*(j+.5),k=seed+row*17+j;
      a.push({x:x+(hash(k)-.5)*.025,y:y+(hash(k+4)-.5)*.025,w:w-.025,h:.28,tilt:(hash(k+8)-.5)*.018,color:p[Math.floor(hash(k+3)*3)]!});
    }
   }
 }else{
   // Split vertical grain panels between existing horizontal rails.
   for(let i=0;i<7;i++){
     const k=seed+i*19,x=(i-3)*.202;
     a.push({x,y:1.13+(hash(k)-.5)*.025,w:.178,h:1.18,tilt:(hash(k+8)-.5)*.014,color:p[Math.floor(hash(k+5)*3)]!});
   }
 }
 return a;
}

import { dungeonModules, part, type DungeonId, type DungeonModule, type ModulePart } from './dungeon-recipes';

/** A replacement for the existing doorway recipe, not a new renderer or room.
 * Uses the same box batch, painted atlas and authoritative dungeon palette.
 * Keep a 1.60m x 2.40m local opening and fit between the existing wall stubs.
 * The visible doorway does not define collision, navigation or quest entry. */
export function dungeonEntryArt(id: DungeonId): DungeonModule {
  const original = dungeonModules(id).find(m => m.id === 'doorway')!;
  const main = original.parts[0]!.palette, edge = original.parts[2]!.palette;
  const parts: ModulePart[] = [];
  // DungeonArtLayout's local +Z points inward; details face the outside approach (-Z).
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,c:number) => parts.push(part('box',x,y,-z,w,h,d,c));
  const stone = original.material === 'stone';
  // Footings and jambs remain outside the central approach. The thicker depth
  // makes the structure read as masonry or timber rather than a flat sign.
  for (const s of [-1,1]) {
    box(s*.945,.045,0,.29,.49,.58,edge);
    if (stone) {
      for(let i=0;i<5;i++) box(s*.945,.30+(i+.5)*.42,0,.28,.416,.42+(i%2)*.035,i%2?main:edge);
      box(s*.945,2.385,0,.29,.13,.49,edge);
    } else {
      box(s*.945,1.30,0,.26,2.20,.39,main);
      for(const y of [.38,2.24]) box(s*.945,y,0,.29,.14,.47,edge);
    }
  }
  box(0,2.56,0,2.18,.32,.48,main);
  // Distinct region-specific crowns and details; no new texture or material.
  switch(id) {
    case 'flooded_shrine':
      box(0,2.775,0,2.18,.11,.56,4); box(0,2.93,0,.84,.20,.44,3);
      for(const x of [-.70,0,.70]) box(x,2.56,.256,.15,.14,.035,9); break;
    case 'root_caves':
      for(const s of [-1,1]) {box(s*.945,1.08,.245,.15,1.38,.11,0);box(s*.945,.46,-.245,.17,.56,.11,7);}
      box(0,2.77,0,1.95,.10,.56,0);box(-.56,2.91,0,.63,.18,.38,7);break;
    case 'old_mines':
      box(0,2.76,0,2.16,.13,.54,2);
      for(const s of [-1,1]) for(const y of [.65,1.95,2.56]) box(s*.945,y,.24,.13,.09,.06,5); break;
    case 'mangrove_maze':
      for(const s of [-1,1]) for(const y of [.56,.68,2.19,2.31]) box(s*.945,y,0,.29,.055,.50,9);
      box(0,2.76,0,1.92,.13,.56,8);break;
    case 'sunken_galleon':
      box(0,2.79,0,1.94,.15,.55,2);
      for(const s of [-1,1]) for(const y of [.78,1.22,1.66,2.10]) box(s*.945,y,.22,.095,.095,.075,5);
      box(0,2.56,.26,.52,.19,.05,13);break;
    case 'soot_fort':
      box(0,2.78,0,2.18,.12,.56,6);
      for(const x of [-.84,-.42,0,.42,.84]) box(x,2.95,0,.28,.22,.40,2);break;
    case 'the_sink':
      box(0,2.78,0,2.08,.12,.54,3);box(-.60,2.94,0,.82,.20,.39,4);
      for(const s of [-1,1]) box(s*.945,1.44,.235,.12,.29,.07,10);break;
    case 'moon_glade':
      box(0,2.76,0,2.18,.10,.56,9);box(0,2.94,0,.48,.26,.43,4);
      for(const x of [-.68,-.34,0,.34,.68]) box(x,2.56,.26,.11,.11,.04,9);break;
  }
  return {...original, parts};
}

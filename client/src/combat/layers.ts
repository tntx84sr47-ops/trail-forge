/**
 * B1 stage 2b — every scene object the combat lane draws (mob and boss roots, telegraph decals). Exposed to tests as
 * `window.__tfB1.layers()` (and `feel`: shake / reaction counters) so an e2e can count the draw calls combat adds in the very same frame (hide, render, show).
 * B1 K4: `dg(id, state)` = a dungeon's door / rooms / stations in world metres, `banner` = dungeon banner counters.
 */
import { aimCalmStats, amberHintStats } from './aim-calm'; // S-833d825
import { kickStats } from './kick-fx'; // SURFACE-KICK
import { breathStats } from './breath-fx'; // BEAST-BREATH
import { miniWildStats, wildStats } from './map-wild'; // MAP-WILD
import { creatureShadowStats } from './creature-shadows'; // CREATURE-SHADOWS
import { lairTrailStats } from './lair-trails-view'; // LAIR-COMPASS
import { doorArtStats } from './door-art'; // DUNGEON-DOORS
import { nestArtStats } from './field-render'; // NEST-ART
import { eyeshineStats } from './eyeshine'; // EYESHINE
import { nightLifeStats } from './night-life'; // NIGHT-LIFE
import { duskBatStats } from './dusk-bats'; // DUSK-BATS
import { mapDoorStats } from './map-doors'; // DUNGEON-DOORS
import { frameDtStats } from './frame-dt'; // S-e9a221b
import { squireStats } from './squire-ring'; // SQ1
import { squireChipStats } from './squire-chip'; // SQ3
import type * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { feelStats } from './feel';
import { encounterStats } from './boss-encounter';
import { finishStats } from './boss-finish';
import { mobFinishStats } from './mob-finish'; // S-c95c690
import { boldZonesStats } from './bold-zones-tip'; // S-be00b74
import { heavyStepStats } from './heavy-steps'; // S-5260b51
import { aimFullStats } from './aim-full'; // S-37225f5
import { aimRankStats } from './aim-rank'; // S-3f80030
import { dizzyStarStats } from './dizzy-stars'; // S-a94c516
import { tierPipStats } from './tier-pips'; // S-79ec6c1
import { landMarkerStats } from './land-marker'; // S-1c8c657
import { firstAidStats, legendStats, hcCardStats } from './first-fight-aid'; // S-a9f217c; S-ed05fea; S-d7450bf
import { aimIdleStats } from './aim-idle'; // S-90dc1cf
import { brokenThrowStats } from './broken-throw'; // S-d002f2c
import { shakeDustStats } from './shake-dust'; // S-d47587d
import { meterBoostStats } from './meter-boost'; // S-05f4d6a
import { readyFlashStats, spanStats } from './crossbow-span'; // S-8925503; S-1bf426b
import { strawRenderStats } from './straw-target-render'; // S-fbd6b06
import { quiverStats } from './quiver-badge'; // S-2ea8414
import { mapLairStats } from './map-lairs'; // MAP-LAIRS
import { lairArtStats } from './lair-art'; // LAIR-ART
import { bossMarkStats } from './boss-marks'; // BOSS-GROUND-MARKS
import { pcHintStats } from './pc-ranged-hint'; // S-1bf19c5
import { jacCheerStats } from './jac-cheer'; // S-cefbbfb
import { bossRingStats } from './boss-ring-chip'; // S-bc7fcfe
import { fireRingStats } from './fire-ring';
import { weaponChipStats } from './weapon-chip';
import { bannerStats } from './dungeon-banner';
import { captureHintStats } from './capture-hints';
import { DUNGEON_DEFS, doorAt, roomAt, stationAt } from '../../../shared/combat/dungeons.ts';
import { spaceProvider } from '../../../shared/combat/space-provider.ts';
import { shotStats } from './shot-model';
import { waitVoiceStats } from './wait-voice';
import { glanceStats } from './glance';
import { turnTipStats } from './turn-tip';
import { dodgeStats } from './dodge-praise';
import { slingStats } from './sling-charge';
import { cueStats } from './behaviour-cues';
import { poiseChipStats } from './poise-chip';
import { sepStats } from '../../../shared/combat/separation.ts';
import { duskTipStats } from './dusk-tip';
import { herdStats } from '../../../shared/combat/herd-separation.ts';
import { bossDizzyStats, dizzyStats } from './dizzy-pose';
import { pileOwnerStats } from './pile-owner';

export const combatLayers: THREE.Object3D[] = [];

function dungeonGeometry(id: string, state: GameState) {
  const d = spaceProvider().dungeons(state).find((x) => x.id === id);
  const def = DUNGEON_DEFS[id];
  if (!d || !def) return null;
  return {
    boss: d.boss,
    door: doorAt(d),
    rooms: def.rooms.map((r) => ({ kind: r.kind, ...roomAt(d, r), stations: Array.from({ length: r.n ?? 0 }, (_, i) => stationAt(d, r, i)) })),
  };
}

export function registerCombatLayer(o: THREE.Object3D): void {
  combatLayers.push(o);
  if (typeof window !== 'undefined') (window as unknown as { __tfB1?: unknown }).__tfB1 = { layers: () => combatLayers, feel: feelStats, banner: bannerStats, capture: captureHintStats, dg: dungeonGeometry, encounter: encounterStats, finish: finishStats, fire: fireRingStats, weapon: weaponChipStats, shots: shotStats, waitVoice: waitVoiceStats, glance: glanceStats, turnTip: turnTipStats, dodge: dodgeStats, sling: slingStats, cues: cueStats, poise: poiseChipStats, sep: sepStats, herd: herdStats, aimCalm: aimCalmStats, amberHint: amberHintStats, frameDt: frameDtStats, squire: squireStats, squireChip: squireChipStats, dusk: duskTipStats, dizzy: dizzyStats, bossDizzy: bossDizzyStats, piles: pileOwnerStats, mobFinish: mobFinishStats, boldZones: boldZonesStats, heavySteps: heavyStepStats, aimFull: aimFullStats, aimRank: aimRankStats, dizzyStars: dizzyStarStats, tierPips: tierPipStats, landMarker: landMarkerStats, firstAid: firstAidStats, legend: legendStats, aimIdle: aimIdleStats, brokenThrow: brokenThrowStats, shakeDust: shakeDustStats, hcCard: hcCardStats, meterBoost: meterBoostStats, span: spanStats, readyFlash: readyFlashStats, straw: strawRenderStats, quiver: quiverStats, pcHint: pcHintStats, jacCheer: jacCheerStats, bossRing: bossRingStats, mapLairs: mapLairStats, lairArt: lairArtStats, bossMarks: bossMarkStats, kick: kickStats, breath: breathStats, wild: wildStats, miniWild: miniWildStats, cshadow: creatureShadowStats, lairTrails: lairTrailStats, doorArt: doorArtStats, mapDoors: mapDoorStats, nestArt: nestArtStats, eyeshine: eyeshineStats, nightLife: nightLifeStats, bats: duskBatStats };
}

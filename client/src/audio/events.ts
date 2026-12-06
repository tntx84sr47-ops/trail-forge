import type {GameEvent} from '../../../shared/types.ts';
import type {SoundName} from './bank';
export const EVENT_COVERAGE:Record<GameEvent['type'],string>={land:'soft/hard',splash:'splash',interact:'silent: generic target',toast:'contextual or silent',capture:'capture',chop:'silent: duplicate gatherHit',build:'build',fx:'contextual or silent',sound:'allowlist',gatherHit:'material',craft:'craft',craftHit:'station',story:'goal / build / splash',mob:'hit: net/lasso/dart; voices and telegraphs via A3 in combat/mob-render',boss:'client/src/combat/boss-render.ts plays the A3 boss voices; only net/lasso/dart hits use the generic bank'};
export function eventSound(e:GameEvent,tool?:string|null):SoundName|null{
  switch(e.type){
    case 'land':return e.soft?'land-soft':'land-hard';case 'splash':return 'splash';case 'capture':return 'capture';case 'chop':return null;
    case 'build':return 'build';case 'craft':return 'craft';
    case 'craftHit':return e.station==='furnace'?'craft-furnace':e.station==='campfire'?'craft-campfire':'craft-workbench';
    case 'gatherHit':return e.kind==='tree'?'hit-wood':e.kind==='stone'||e.kind==='clay'?'hit-stone':e.kind==='scrap'||e.kind==='ore'||e.kind==='iron'?'hit-metal':e.kind==='water'?'hit-water':'hit-grass';
    case 'story':return e.name==='bridge_built'?'build':e.name==='row'?'splash':e.name==='cast'?'lasso':e.name==='fawn_seen'?null:'goal';
    case 'boss':return e.name==='hit'?(e.how==='net'?'net':e.how==='lasso'?'lasso':'dart'):null;
    case 'mob':return e.name==='hit'?(e.how==='net'?'net':e.how==='lasso'?'lasso':'dart'):null;
    case 'interact':return null;case 'sound':return e.name==='travel'?'travel':null;
    case 'fx':return e.name==='hurt'?'hurt':e.name==='collapse'?'demolish':e.name==='throw'?(tool==='net_gun'?'net':tool==='lasso'?'lasso':'dart'):null;
    case 'toast':switch(e.key){
      case 'toast.craft_queue_full':return 'queue-full';
      case 'toast.craft_locked':case 'toast.craft_station':case 'toast.need':case 'toast.locked':case 'toast.bag_full':return 'ui-error';
      case 'toast.lock_on':case 'toast.lock_off':return 'door-lock';case 'toast.eat':return 'eat';case 'toast.drink':return 'drink';case 'toast.skill_up':return 'skill-point';case 'toast.dialog_quest_done':return 'goal';case 'toast.lasso':return 'lasso';
      case 'toast.horse_dash':return 'horse-dash';
      case 'toast.horse_fed':case 'toast.horse_fed_full':return 'horse-feed';
      case 'toast.horse_hurt':case 'toast.horse_downed':return 'horse-hurt';
      case 'toast.seasonal':return 'seasonal-chime';
      case 'toast.pack_loaded':return 'pack-load';
      case 'toast.pack_delivered':case 'toast.pack_sold':return 'pack-deliver';
      case 'toast.pack_cancelled':return 'pack-cancel';
      case 'toast.horse_summon':case 'toast.horse_ready':return 'horse-snort';
      case 'toast.horse_dismiss':return 'horse-mount';
      case 'toast.horse_follow':case 'toast.horse_stay':return 'ui-tab';
      case 'toast.capture':case 'toast.gathered':case 'toast.gather_cleared':case 'toast.demolished':case 'toast.travel_arrived':case 'toast.level_up':return null;
      default:return 'ui-toast';
    }
    default:{const exhaustive:never=e;return exhaustive;}
  }
}

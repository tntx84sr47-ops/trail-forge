import type {GameEvent,GameState} from '@shared/types.ts';
import {inQuietHours} from '@shared/parental.ts';
import {AA_HORSE} from '@shared/horse-aa.ts';
import {hungerWarn,livingSlowWarn,livingWarnSound} from '@shared/horse-living-hud.ts';
import {packApproachSound,packDestGuide,type PackDestPhase} from '@shared/pack-dest-guide.ts';
import {audioEngine,type Point} from './engine';
import {SOUNDS,type SoundName} from './bank';
import {eventSound} from './events';
import {screenFeel,installFeelBridge} from '../feel/screen-feel';
import {haptics} from '../feel/haptics';
import {hapticOn} from '../ui/play-flags.ts'; // ==== GROK ==== ?haptic=0 silences the buzzes
export type SfxMaterial='wood'|'stone'|'grass'|'metal';
export class Sfx {
  master=.8;muted=false;readonly log:string[]=[];
  private eventDriven=false;private initialized=false;
  private previousLevel=0;private previousAnim='';private previousWater=false;private previousMounted=false;private previousPanel:GameState['panel']=null;
  private animalAt=0;private quiet=true;private quietAt=-Infinity;private reduced=false;private feelInstalled=false;
  private nextDoors=0;private readonly openDoors=new Map<string,boolean>();private readonly buildStages=new Map<string,string|undefined>();
  private previousQueue=-1;private queueShrank=false;private completedCraft=false;
  private previousDashT=0;
  /** G216: last haul approach phase (null = no pack / no dest). */
  private previousPackPhase:PackDestPhase|null=null;
  /** G223: last living-mount warn flags. */
  private previousLivingWarn:{hungerLow:boolean;slow:boolean}|null=null;
  unlockOnGesture():void{
    audioEngine.unlockOnGesture();if(this.feelInstalled)return;this.feelInstalled=true;installFeelBridge();
    if(typeof matchMedia==='function'){const m=matchMedia('(prefers-reduced-motion: reduce)');this.reduced=m.matches;const change=(e:MediaQueryListEvent)=>{this.reduced=e.matches;};if(m.addEventListener)m.addEventListener('change',change);else m.addListener(change);}
  }
  play(name:SoundName,pos?:Point):void{if(audioEngine.play(name,pos)){this.log.push(name);if(this.log.length>64)this.log.shift();}}
  sync(st:GameState,camera:Point,matrix:ArrayLike<number>,dt=0):void{
    this.eventDriven=true;const hardcore=st.parental.profile==='adult'&&st.parental.hardcoreUnlocked&&!st.familyMode;
    const wall=Date.now();if(wall>=this.quietAt){this.quiet=inQuietHours(st.parental);this.quietAt=wall+1000;}
    audioEngine.configure(st.audio.master,st.audio.muted,this.quiet,st.batterySaver,hardcore,st.parental.profile==='adult');audioEngine.listener(camera,matrix);
    screenFeel.configure(st.batterySaver,this.reduced);haptics.configure(st.batterySaver,this.reduced,st.a11y.vibrate && hapticOn());screenFeel.update(dt);
    if(this.queueShrank&&!this.completedCraft)this.play('queue-cancel');
    let queue=0;for(const q of st.craftQueue)queue+=q.qty;this.queueShrank=this.previousQueue>=0&&queue<this.previousQueue;this.previousQueue=queue;this.completedCraft=false;
    const tamed=st.horses.find((h)=>h.tamed);
    const dashT=tamed?.dashT??0;
    const packPhase=packDestGuide(st)?.phase??null;
    const livingWarn=tamed
      ?{
        hungerLow:hungerWarn(tamed.hunger??AA_HORSE.maxHunger,tamed.maxHunger??AA_HORSE.maxHunger),
        slow:livingSlowWarn(tamed),
      }
      :{hungerLow:false,slow:false};
    if(this.initialized){
      if(st.vitals.level>this.previousLevel){this.play('level-up');haptics.pulse('level');}
      if(st.player.anim==='jump'&&this.previousAnim!=='jump')this.play('jump');
      // G379: water exit sting + soft hit haptic
      if(!st.player.inWater&&this.previousWater){this.play('water-exit');haptics.pulse('hit');}
      // G357: water enter splash + soft hit haptic
      if(st.player.inWater&&!this.previousWater){this.play('splash');haptics.pulse('hit');}
      // G248: mount edge thud + soft horse haptic (pairs with G244/G245 gains)
      if(st.player.mounted&&!this.previousMounted){this.play('horse-mount');this.play('horse-snort');haptics.pulse('horse');}
      // G160/G249: Dash whoosh + horse haptic when dashT arms (ArcheAge-style punch)
      if(dashT>0&&this.previousDashT<=0){this.play('horse-dash');haptics.pulse('horse');}
      // G216/G222: haul approach near / deliver-ready stings + soft haptic
      const approach=packApproachSound(this.previousPackPhase,packPhase);
      if(approach){this.play(approach);haptics.pulse('pack');}
      // G223/G228: living-mount hungry / slowed edge snort + soft haptic
      const living=livingWarnSound(this.previousLivingWarn,livingWarn);
      if(living){this.play(living);haptics.pulse('horse');}
      // G349/G350: panel open / tab / close → soft hit haptic with UI chrome
      if(st.panel!==this.previousPanel){this.play(st.panel?(this.previousPanel?'ui-tab':'ui-open'):'ui-close');haptics.pulse('hit');}
    }
    this.initialized=true;this.previousLevel=st.vitals.level;this.previousAnim=st.player.anim;this.previousWater=st.player.inWater;this.previousMounted=st.player.mounted;this.previousPanel=st.panel;this.previousDashT=dashT;this.previousPackPhase=packPhase;this.previousLivingWarn=livingWarn;
    const now=audioEngine.ctx?.currentTime??0;
    if(now>=this.nextDoors&&now>0){this.nextDoors=now+.25;
      for(const b of st.builds){
        if((b.x-camera.x)**2+(b.z-camera.z)**2>20**2)continue;
        if(b.id==='door'||b.id==='gate'||b.id==='crate'){
          const value=!!b.open,previous=this.openDoors.get(b.uid);if(previous!==undefined&&previous!==value)this.play(b.id==='crate'?'chest':value?'door-open':'door-close',b);this.openDoors.set(b.uid,value);
        }
        const prior=this.buildStages.get(b.uid);if(prior!==undefined&&prior!=='done'&&b.stage==='done')this.play('build-complete',b);this.buildStages.set(b.uid,b.stage);
      }
      // Bounded history for long sessions and world resets.
      if(this.openDoors.size>512)this.openDoors.clear();if(this.buildStages.size>1024)this.buildStages.clear();
    }
    if(now>=this.animalAt&&now>0){this.animalAt=now+4+Math.random()*4;let nearest:GameState['animals'][number]|undefined,best=18*18;for(const a of st.animals){if(a.dead)continue;const d=(a.x-camera.x)**2+(a.z-camera.z)**2;if(d<best){best=d;nearest=a;}}
      if(nearest){const k=nearest.kind;let name:SoundName='animal-small';if(nearest.fear>0.5)name='animal-fear';else if(k==='wolf')name='animal-wolf';else if(k==='alligator'||k==='crocodile')name='animal-crocodile';else if(k.startsWith('anolis')||k==='gecko'||k==='skink'||k==='iguana')name='animal-lizard';else if(Object.prototype.hasOwnProperty.call(SOUNDS,'animal-'+k))name=('animal-'+k) as SoundName;else if(k==='fish'||k==='snook'||k==='tarpon')name='splash';this.play(name,nearest);}
    }
  }
  handle(ev:GameEvent,st:GameState):void{
    const n=eventSound(ev,st.hotbar[st.hotbarIndex]);let pos:Point|undefined;
    if('x'in ev&&'y'in ev&&'z'in ev&&ev.x!==undefined&&ev.y!==undefined&&ev.z!==undefined)pos=ev as Point;
    if(ev.type==='build'){const b=st.builds.find(v=>v.uid===ev.id);if(b)pos=b;}
    if(n)this.play(n,pos);
    if(ev.type==='gatherHit'){const axe=st.hotbar[st.hotbarIndex]==='axe';if(ev.kind==='tree'&&ev.felled){this.play('tree-fall',pos);screenFeel.trigger('tree');haptics.pulse(axe?'axe':'tree');}else haptics.pulse(axe?'axe':'hit');}
    else if(ev.type==='craft'){this.completedCraft=true;haptics.pulse('craft');}
    else if(ev.type==='capture')haptics.pulse('capture');
    // G251/G252/G347: haul load / deliver / sold / cancel / already/none/far toast → pack haptic
    else if(ev.type==='toast'&&(ev.key==='toast.pack_loaded'||ev.key==='toast.pack_delivered'||ev.key==='toast.pack_sold'||ev.key==='toast.pack_cancelled'||ev.key==='toast.pack_already'||ev.key==='toast.pack_none'||ev.key==='toast.pack_far'||ev.key==='toast.pack_ready'))haptics.pulse('pack');
    // G253/G254/G263/G272/G348: living-mount care / summon / mode / dash / bag / far toast → horse haptic
    else if(ev.type==='toast'&&(ev.key==='toast.horse_fed'||ev.key==='toast.horse_fed_full'||ev.key==='toast.horse_hurt'||ev.key==='toast.horse_downed'||ev.key==='toast.horse_summon'||ev.key==='toast.horse_ready'||ev.key==='toast.horse_dismiss'||ev.key==='toast.horse_follow'||ev.key==='toast.horse_stay'||ev.key==='toast.horse_dash'||ev.key==='toast.horse_far'||ev.key==='toast.horse_feed_bad'||ev.key==='toast.horse_dash_no'||ev.key==='toast.horse_bag_put'||ev.key==='toast.horse_bag_take'||ev.key==='toast.horse_bag_heavy'||ev.key==='toast.horse_bag_full'||ev.key==='toast.horse_bag_need'))haptics.pulse('horse');
    // G259: seasonal liveops toast → soft calendar haptic with chime
    else if(ev.type==='toast'&&ev.key==='toast.seasonal')haptics.pulse('liveops');
    // G274: quest done / skill-up toast → level haptic with goal/skill dings
    else if(ev.type==='toast'&&(ev.key==='toast.dialog_quest_done'||ev.key==='toast.skill_up'))haptics.pulse('level');
    // G325: eat / drink toast → soft hit haptic with consume stings
    else if(ev.type==='toast'&&(ev.key==='toast.eat'||ev.key==='toast.drink'))haptics.pulse('hit');
    // G326: capture toast → capture haptic (pairs with net/lasso sting)
    else if(ev.type==='toast'&&ev.key==='toast.capture')haptics.pulse('capture');
    // G327/G346: travel arrived / signpost open toast → pack haptic (travel fantasy)
    else if(ev.type==='toast'&&(ev.key==='toast.travel_arrived'||ev.key==='toast.travel_open'))haptics.pulse('pack');
    // G328: craft done / crafted toast → craft haptic
    else if(ev.type==='toast'&&(ev.key==='toast.craft_done'||ev.key==='toast.crafted'||ev.key==='toast.crafted_grade'))haptics.pulse('craft');
    // G331: demolished toast → tree haptic (heavy crash)
    else if(ev.type==='toast'&&ev.key==='toast.demolished')haptics.pulse('tree');
    // G332: level-up toast → level haptic (pairs with vitals edge fanfare)
    else if(ev.type==='toast'&&ev.key==='toast.level_up')haptics.pulse('level');
    // G333: gather toast → hit haptic (pairs with gatherHit sting)
    else if(ev.type==='toast'&&(ev.key==='toast.gathered'||ev.key==='toast.gather_cleared'))haptics.pulse('hit');
    // G336: lock on/off toast → hit haptic (pairs with door-lock sting)
    else if(ev.type==='toast'&&(ev.key==='toast.lock_on'||ev.key==='toast.lock_off'))haptics.pulse('hit');
    // G340: build place feedback toasts → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.build_refund'||ev.key==='toast.build_far'||ev.key==='toast.build_drag'))haptics.pulse('hit');
    // G343: craft queued toast → craft haptic
    else if(ev.type==='toast'&&ev.key==='toast.craft_queued')haptics.pulse('craft');
    // G344: denial toasts → hit haptic (pairs with ui-error)
    else if(ev.type==='toast'&&(ev.key==='toast.bag_full'||ev.key==='toast.need'||ev.key==='toast.locked'||ev.key==='toast.craft_locked'||ev.key==='toast.craft_station'||ev.key==='toast.craft_queue_full'))haptics.pulse('hit');
    // G355: hard land → hit haptic (pairs with land-hard sting)
    else if(ev.type==='land'&&!ev.soft){screenFeel.trigger('land');haptics.pulse('hit');}
    // G358: soft land → soft hit haptic
    else if(ev.type==='land'&&ev.soft)haptics.pulse('hit');
    // G356: lightning fx → liveops haptic with thunder screen feel
    else if(ev.type==='fx'&&ev.name==='lightning'){screenFeel.trigger('thunder');haptics.pulse('liveops');}
    // G360: lasso toast → capture haptic (pairs with lasso sting)
    else if(ev.type==='toast'&&ev.key==='toast.lasso')haptics.pulse('capture');
    // G361: miss toast → soft hit haptic
    else if(ev.type==='toast'&&ev.key==='toast.miss')haptics.pulse('hit');
    // G362: XP earn toast → level haptic
    else if(ev.type==='toast'&&ev.key==='toast.xp_earn')haptics.pulse('level');
    // G363: fatigue toast → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.fatigue'||ev.key==='toast.fatigue_rest'))haptics.pulse('hit');
    // G364: rematch reward toast → capture haptic (loot sting)
    else if(ev.type==='toast'&&ev.key==='toast.rematch_reward')haptics.pulse('capture');
    // G365: save loaded / ready toast → level haptic
    else if(ev.type==='toast'&&(ev.key==='toast.saved'||ev.key==='toast.save_loaded'))haptics.pulse('level');
    // G367: farm plant/ready/harvest toast → craft haptic
    else if(ev.type==='toast'&&(ev.key==='toast.farm_plant'||ev.key==='toast.farm_ready'||ev.key==='toast.farm_harvest'))haptics.pulse('craft');
    // G368: ward / family-safe toast → liveops haptic
    else if(ev.type==='toast'&&(ev.key==='toast.ward_on'||ev.key==='toast.family_safe'))haptics.pulse('liveops');
    // G369: Adam / Jac companion toasts → pack haptic (family travel)
    else if(ev.type==='toast'&&(ev.key==='toast.adam_carry'||ev.key==='toast.adam_down'||ev.key==='toast.adam_far'||ev.key==='toast.jac_follow'||ev.key==='toast.jac_wait'||ev.key==='toast.jac_firstlogin'||ev.key==='toast.jac_play'||ev.key==='toast.jac_already'||ev.key==='toast.jac_no_hardcore'))haptics.pulse('pack');
    // G370: village trade/deliver/gift/peace toast → pack haptic
    else if(ev.type==='toast'&&(ev.key==='toast.village_trade'||ev.key==='toast.village_deliver'||ev.key==='toast.village_gift'||ev.key==='toast.village_peace'||ev.key==='toast.village_built'||ev.key==='toast.village_tier'||ev.key==='toast.village_caravan'))haptics.pulse('pack');
    // G371: barter deny / cant_place / labor_low → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.barter_unfair'||ev.key==='toast.barter_empty'||ev.key==='toast.barter_reserve'||ev.key==='toast.barter_stock'||ev.key==='toast.cant_place'||ev.key==='toast.labor_low'||ev.key==='toast.gather_far'))haptics.pulse('hit');
    // G373: native combat toast → hit / capture
    else if(ev.type==='toast'&&(ev.key==='toast.native_hit'||ev.key==='toast.native_hostile'||ev.key==='toast.native_raid'||ev.key==='toast.native_routed'))haptics.pulse('hit');
    else if(ev.type==='toast'&&(ev.key==='toast.native_defeat'||ev.key==='toast.native_trade'||ev.key==='toast.native_hire'||ev.key==='toast.native_gift'||ev.key==='toast.native_care'))haptics.pulse('capture');
    // G374: village raid/war toast → liveops haptic
    else if(ev.type==='toast'&&(ev.key==='toast.village_raid'||ev.key==='toast.village_raid_repel'||ev.key==='toast.village_war'))haptics.pulse('liveops');
    // G375: new_game toast → level haptic
    else if(ev.type==='toast'&&ev.key==='toast.new_game')haptics.pulse('level');
    // G390: gather resource toasts → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.wood'||ev.key==='toast.stone'||ev.key==='toast.fiber'||ev.key==='toast.scrap'||ev.key==='toast.wood_adam'||ev.key==='toast.stone_adam'||ev.key==='toast.fiber_adam'||ev.key==='toast.scrap_adam'))haptics.pulse('hit');
    // G391: native hire-end / deny / need-wood → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.native_hire_end'||ev.key==='toast.native_no_hire'||ev.key==='toast.native_need_wood'))haptics.pulse('hit');
    // G392: hire brought loot toast → capture haptic
    else if(ev.type==='toast'&&ev.key==='toast.hire_brought')haptics.pulse('capture');
    // G398: cart hitch/move/deny toast → horse haptic
    else if(ev.type==='toast'&&(ev.key==='toast.cart_hitched'||ev.key==='toast.cart_moved'||ev.key==='toast.cart_far'||ev.key==='toast.cart_full'||ev.key==='toast.cart_need_horse'))haptics.pulse('horse');
    // G399: market buy/sell/deny toast → pack haptic
    else if(ev.type==='toast'&&(ev.key==='toast.market_bought'||ev.key==='toast.market_sold'||ev.key==='toast.market_far'||ev.key==='toast.market_full'||ev.key==='toast.market_no_coins'||ev.key==='toast.market_stock'))haptics.pulse('pack');
    // G400: parcel send/got/full/wait toast → pack haptic
    else if(ev.type==='toast'&&(ev.key==='toast.parcel_sent'||ev.key==='toast.parcel_got'||ev.key==='toast.parcel_full'||ev.key==='toast.parcel_waiting'))haptics.pulse('pack');
    // G401: pet / husbandry toast → capture haptic
    else if(ev.type==='toast'&&(ev.key==='toast.pet_feed'||ev.key==='toast.pet_find'||ev.key==='toast.pet_help'||ev.key==='toast.pet_walk'||ev.key==='toast.husbandry_feed'||ev.key==='toast.husbandry_tame'))haptics.pulse('capture');
    // G402: job board toast → pack / hit
    else if(ev.type==='toast'&&(ev.key==='toast.job_claimed'||ev.key==='toast.job_started'||ev.key==='toast.job_done'||ev.key==='toast.job_cancelled'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.job_blocked'||ev.key==='toast.job_limit'||ev.key==='toast.job_stale'))haptics.pulse('hit');
    // G407: dialog diplomacy / quest toast → pack / hit / level
    else if(ev.type==='toast'&&(ev.key==='toast.dialog_peace'||ev.key==='toast.dialog_ally'||ev.key==='toast.dialog_quest'||ev.key==='toast.dialog_child'||ev.key==='toast.dialog_elder'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.dialog_peace_fail'||ev.key==='toast.dialog_ally_fail'||ev.key==='toast.dialog_no_quest'||ev.key==='toast.dialog_war_block'))haptics.pulse('hit');
    else if(ev.type==='toast'&&ev.key==='toast.dialog_war')haptics.pulse('liveops');
    // G408: player exchange toast → pack / hit
    else if(ev.type==='toast'&&(ev.key==='toast.exch_opened'||ev.key==='toast.exch_invited'||ev.key==='toast.exch_done'||ev.key==='toast.exch_changed'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.exch_busy'||ev.key==='toast.exch_far'||ev.key==='toast.exch_failed'||ev.key==='toast.exch_cancelled'))haptics.pulse('hit');
    // G409: market order toast → pack / hit
    else if(ev.type==='toast'&&(ev.key==='toast.order_placed'||ev.key==='toast.order_claimed'||ev.key==='toast.order_filled'||ev.key==='toast.order_closed'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.order_cancelled'||ev.key==='toast.order_expired'||ev.key==='toast.order_limit'||ev.key==='toast.order_self'||ev.key==='toast.order_stale'))haptics.pulse('hit');
    // G410: freight contract toast → pack / hit
    else if(ev.type==='toast'&&(ev.key==='toast.fr_accepted'||ev.key==='toast.fr_done'||ev.key==='toast.fr_paid'||ev.key==='toast.fr_picked'||ev.key==='toast.fr_posted'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.fr_cancelled'||ev.key==='toast.fr_expired'||ev.key==='toast.fr_late'||ev.key==='toast.fr_late_hauler'||ev.key==='toast.fr_limit'))haptics.pulse('hit');
    // G411: tool wear / upgrade toast → hit / craft
    else if(ev.type==='toast'&&(ev.key==='toast.tool_broke'||ev.key==='toast.tool_broken'||ev.key==='toast.tool_broken_family'||ev.key==='toast.tool_too_weak'||ev.key==='toast.tool_weak'||ev.key==='toast.tool_max'))haptics.pulse('hit');
    else if(ev.type==='toast'&&ev.key==='toast.tool_upgraded')haptics.pulse('craft');
    // G412: quest start/step/reward toast → level haptic
    else if(ev.type==='toast'&&(ev.key==='toast.quest_start'||ev.key==='toast.quest_step'||ev.key==='toast.quest_done'||ev.key==='toast.quest_reward'))haptics.pulse('level');
    // G418: work-order toast → pack / hit
    else if(ev.type==='toast'&&(ev.key==='toast.wo_posted'||ev.key==='toast.wo_claimed'||ev.key==='toast.wo_delivered'||ev.key==='toast.wo_done'||ev.key==='toast.wo_paid'||ev.key==='toast.wo_grade'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.wo_cancelled'||ev.key==='toast.wo_expired'||ev.key==='toast.wo_limit'))haptics.pulse('hit');
    // G419: boss reward toast → capture haptic
    else if(ev.type==='toast'&&(ev.key==='toast.boss_reward'||ev.key==='toast.boss_gear_0'||ev.key==='toast.boss_gear_1'||ev.key==='toast.boss_gear_2'||ev.key==='toast.boss_gear_3'))haptics.pulse('capture');
    // G420: B1 thief toast → hit / capture
    else if(ev.type==='toast'&&(ev.key==='toast.b1_steal'||ev.key==='toast.b1_steal_crate'||ev.key==='toast.b1_dig'))haptics.pulse('hit');
    else if(ev.type==='toast'&&ev.key==='toast.b1_drop')haptics.pulse('capture');
    // G421: photo toast → capture / hit
    else if(ev.type==='toast'&&(ev.key==='toast.photo_new'||ev.key==='toast.photo_again'))haptics.pulse('capture');
    else if(ev.type==='toast'&&(ev.key==='toast.photo_none'||ev.key==='toast.photo_only'))haptics.pulse('hit');
    // G422: PIN toast → level / hit
    else if(ev.type==='toast'&&(ev.key==='toast.pin_set'||ev.key==='toast.pin_ok'))haptics.pulse('level');
    else if(ev.type==='toast'&&(ev.key==='toast.pin_bad'||ev.key==='toast.pin_wrong'||ev.key==='toast.pin_need'))haptics.pulse('hit');
    // G423: profession up toast → level haptic
    else if(ev.type==='toast'&&(ev.key==='toast.prof_up_forager'||ev.key==='toast.prof_up_miner'||ev.key==='toast.prof_up_smith'||ev.key==='toast.prof_up_tailor'||ev.key==='toast.prof_up_woodcutter'))haptics.pulse('level');
    // G427: fertilizer toast → craft / hit
    else if(ev.type==='toast'&&(ev.key==='toast.fert_ok'||ev.key==='toast.fert_ready'||ev.key==='toast.fert_done'))haptics.pulse('craft');
    else if(ev.type==='toast'&&ev.key==='toast.fert_far')haptics.pulse('hit');
    // G428: earthworks toast → craft / hit
    else if(ev.type==='toast'&&ev.key==='toast.earth_done')haptics.pulse('craft');
    else if(ev.type==='toast'&&(ev.key==='toast.earth_blocked'||ev.key==='toast.earth_child'||ev.key==='toast.earth_stale'))haptics.pulse('hit');
    // G429: pack lost/stolen/deny leftovers → pack / hit
    else if(ev.type==='toast'&&(ev.key==='toast.pack_lost'||ev.key==='toast.pack_stolen'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.pack_wrong_dest'||ev.key==='toast.pack_same'||ev.key==='toast.pack_no_dest_coins'||ev.key==='toast.pack_steal_family'))haptics.pulse('hit');
    // G430: season change toast → liveops haptic
    else if(ev.type==='toast'&&(ev.key==='toast.season_wet'||ev.key==='toast.season_dry'))haptics.pulse('liveops');
    // G431: family store / deny toast → pack / hit
    else if(ev.type==='toast'&&ev.key==='toast.family_ok')haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.family_denied'||ev.key==='toast.family_no_kill'))haptics.pulse('hit');
    // G437: refit toast → craft / hit
    else if(ev.type==='toast'&&(ev.key==='toast.refit_swift'||ev.key==='toast.refit_sturdy'||ev.key==='toast.refit_steady'||ev.key==='toast.refit_plain'))haptics.pulse('craft');
    else if(ev.type==='toast'&&(ev.key==='toast.refit_bench'||ev.key==='toast.refit_same'))haptics.pulse('hit');
    // G438: save error toast → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.save_err_cut'||ev.key==='toast.save_err_decode'||ev.key==='toast.save_err_empty'||ev.key==='toast.save_err_future'||ev.key==='toast.save_err_old'||ev.key==='toast.save_invalid'))haptics.pulse('hit');
    // G439: multiplayer gate toast → hit haptic
    else if(ev.type==='toast'&&(ev.key==='toast.mp_child_unsafe'||ev.key==='toast.mp_hardcore_adults_only'||ev.key==='toast.mp_host_only'||ev.key==='toast.mp_offline'||ev.key==='toast.mp_unknown_player'))haptics.pulse('hit');
    // G440: spawn / crop / load / repair toast
    else if(ev.type==='toast'&&(ev.key==='toast.spawn_bag'||ev.key==='toast.spawn_base'||ev.key==='toast.spawn_cleared'))haptics.pulse('pack');
    else if(ev.type==='toast'&&ev.key==='toast.spawn_need')haptics.pulse('hit');
    else if(ev.type==='toast'&&(ev.key==='toast.crop_excellent'||ev.key==='toast.crop_good'||ev.key==='toast.crop_standard'))haptics.pulse('craft');
    else if(ev.type==='toast'&&(ev.key==='toast.load_heavy'||ev.key==='toast.load_over'||ev.key==='toast.repair_need_kit'))haptics.pulse('hit');
    else if(ev.type==='toast'&&ev.key==='toast.repair_full')haptics.pulse('craft');
    // G441: trader / upkeep / room / skill / access toast
    else if(ev.type==='toast'&&(ev.key==='toast.trader_paid'||ev.key==='toast.trader_small'||ev.key==='toast.upkeep_paid'||ev.key==='toast.upkeep_full'||ev.key==='toast.room_restored'||ev.key==='toast.access_set'))haptics.pulse('pack');
    else if(ev.type==='toast'&&(ev.key==='toast.room_not_loaded'||ev.key==='toast.skill_no'))haptics.pulse('hit');
    else if(ev.type==='toast'&&ev.key==='toast.skill_point')haptics.pulse('level');
    // G445: combat / survival toast → hit / capture
    else if(ev.type==='toast'&&(ev.key==='toast.bitten'||ev.key==='toast.drowned'||ev.key==='toast.knocked_out'||ev.key==='toast.collapse'||ev.key==='toast.out_of_breath'||ev.key==='toast.animal_down'))haptics.pulse('hit');
    else if(ev.type==='toast'&&(ev.key==='toast.carcass'||ev.key==='toast.bank_rescue'))haptics.pulse('capture');
    // G446: inventory / equip / wear toast → craft / hit
    else if(ev.type==='toast'&&(ev.key==='toast.equipped'||ev.key==='toast.unequipped'||ev.key==='toast.used'||ev.key==='toast.repaired'||ev.key==='toast.kit_placed'||ev.key==='toast.recipes_unlocked'))haptics.pulse('craft');
    else if(ev.type==='toast'&&(ev.key==='toast.dropped'||ev.key==='toast.item_broke'||ev.key==='toast.container_full'||ev.key==='toast.decayed'||ev.key==='toast.station_broken'||ev.key==='toast.wear10'||ev.key==='toast.wear25'))haptics.pulse('hit');
    // G447: meta / parental / chat toast → level / hit / liveops
    else if(ev.type==='toast'&&(ev.key==='toast.file_saved'||ev.key==='toast.goal_set'||ev.key==='toast.helper_sent'||ev.key==='toast.level_slot'||ev.key==='toast.science'||ev.key==='toast.resold'||ev.key==='toast.landmark_near'))haptics.pulse('level');
    else if(ev.type==='toast'&&(ev.key==='toast.chat_blocked'||ev.key==='toast.nick_bad'||ev.key==='toast.no_support'||ev.key==='toast.quiet'||ev.key==='toast.fullscreen_ios'||ev.key==='toast.error_report'||ev.key==='toast.break_time'))haptics.pulse('hit');
  }
  // ActionFx remains untouched. Suppress its duplicate sounds after event integration.
  hit(material:SfxMaterial):void{if(!this.eventDriven)this.play(`hit-${material}`);}
  treeFall():void{if(!this.eventDriven)this.play('tree-fall');}craft():void{if(!this.eventDriven)this.play('craft');}build():void{if(!this.eventDriven)this.play('build');}pickup():void{this.play('pickup');}
}

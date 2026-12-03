import {A3_IDS,type A3SoundId} from './a3-defs';import {a3Player} from './a3-player';import {audioEngine} from './engine';
/** Call on boss state/phase changes, not each frame. B1 pauses ordinary MusicDirector while active. */
export class BossMusic{private names:A3SoundId[]=[];private epoch=0;private boss='';private phase=0;private start=0;
 async sync(bossId:string,phase:1|2|3,seed:number):Promise<void>{if(this.boss===bossId&&this.phase===phase)return;const generation=++this.epoch;if(this.boss!==bossId){this.stopNames();this.start=audioEngine.ctx?.currentTime??0;}this.boss=bossId;this.phase=phase;const wanted=A3_IDS.filter(n=>n.startsWith(bossId+'_music_')&&Number(n.at(-1))<=phase);for(const n of this.names)if(!wanted.includes(n))a3Player.stop(n);this.names=this.names.filter(n=>wanted.includes(n));audioEngine.setMusicEnvelope(1,false);for(const n of wanted){if(this.names.includes(n))continue;await a3Player.prepare(n,0,seed);if(generation!==this.epoch)return;const offset=(audioEngine.ctx?.currentTime??this.start)-this.start;if(a3Player.play(n,{variant:0,seed,loop:true,offset,gain:.8}))this.names.push(n);}}
 private stopNames(){for(const n of this.names)a3Player.stop(n);this.names.length=0;}
 stop(){this.epoch++;this.stopNames();this.boss='';this.phase=0;audioEngine.setMusicEnvelope(0,false);}
}

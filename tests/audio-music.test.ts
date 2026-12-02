import {describe,it,expect} from 'vitest';
import {phrasePlan,musicMood,MusicDirector,CROSSFADE_SEC,type MusicSink} from '../client/src/audio/music';
describe('A1 deterministic adaptive music',()=>{
  it('same seed and phrase yield the same sequence and bounded duration/pause',()=>{
    for(let i=0;i<40;i++){const a=phrasePlan(21,i);expect(a).toEqual(phrasePlan(21,i));expect(a.duration).toBeGreaterThanOrEqual(40);expect(a.duration).toBeLessThanOrEqual(90);expect(a.pause).toBeGreaterThanOrEqual(30);expect(a.pause).toBeLessThanOrEqual(60);}
    expect(phrasePlan(21,0).notes).not.toEqual(phrasePlan(22,0).notes);expect(CROSSFADE_SEC).toBe(4);
  });
  it('tension only under adult Hardcore context',()=>{
    const c={timeOfDay:.95,weather:'clear',nearFire:false,nearWater:false,focus:false,lowHp:true,hardcore:false};
    expect(musicMood(c)).toBe('night');expect(musicMood({...c,hardcore:true})).toBe('tension');expect(musicMood({...c,focus:true})).toBe('focus');
  });
  it('enforces the pause and passes panel ducking to the sink',()=>{
    const d=new MusicDirector();const calls:string[]=[];let gain=1,duck=false;
    const sink:MusicSink={play:(n)=>{calls.push(n);return true;},setMusicEnvelope:(v,k)=>{gain=v;duck=k;}};
    d.start();d.tick(0,1,'day',false,sink);expect(gain).toBe(0);d.tick(4,1,'day',true,sink);expect(gain).toBeGreaterThan(0);expect(duck).toBe(true);
    const plan=phrasePlan(1,0);d.tick(plan.duration+.01,1,'day',false,sink);expect(gain).toBe(0);const n=calls.length;d.tick(plan.duration+plan.pause-.5,1,'day',false,sink);expect(calls).toHaveLength(n);d.tick(plan.duration+plan.pause+.1,1,'day',false,sink);expect(d.probe(plan.duration+plan.pause+.1).phase).toBe('phrase');
  });
});

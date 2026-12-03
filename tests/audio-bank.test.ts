import {describe,it,expect} from 'vitest';
import {SOUND_NAMES,PEAK_LIMIT,synthesize} from '../client/src/audio/bank';
import {VoicePool} from '../client/src/audio/voices';
import {EVENT_COVERAGE,eventSound} from '../client/src/audio/events';
describe('A1 bank',()=>{
  it('three finite, distinct variants below -12 dBFS',()=>{
    expect(SOUND_NAMES.length).toBeGreaterThanOrEqual(70);
    for(const name of SOUND_NAMES){const a=synthesize(name,0),b=synthesize(name,1);expect(a.some((v,i)=>v!==b[i])).toBe(true);
      for(const pcm of [a,b,synthesize(name,2)]){let peak=0;for(const v of pcm){if(!Number.isFinite(v))throw Error(name);peak=Math.max(peak,Math.abs(v));}expect(peak,name).toBeLessThanOrEqual(PEAK_LIMIT);}}
  });
  it('covers current events and avoids duplicate tree and capture',()=>{
    expect(Object.keys(EVENT_COVERAGE).sort()).toEqual(['boss','build','capture','chop','craft','craftHit','fx','gatherHit','interact','land','mob','sound','splash','story','toast'].sort());
    expect(eventSound({type:'chop',x:0,z:0})).toBeNull();expect(eventSound({type:'gatherHit',kind:'tree',item:'wood',qty:1,x:0,y:0,z:0,felled:true})).toBe('hit-wood');
    expect(eventSound({type:'craftHit',station:'campfire',x:0,y:0,z:0})).toBe('craft-campfire');expect(eventSound({type:'toast',key:'toast.capture'})).toBeNull();
  });
  it('caps voices, steals oldest low priority, cooldown and battery limit',()=>{
    const p=new VoicePool();let stopped=0;
    for(let i=0;i<8;i++){expect(p.reserve('hit-wood',1,i*.1)).toBe(true);p.add({name:'hit-wood',priority:1,started:i*.1,ends:10,stop:()=>{stopped++;}});}
    expect(p.reserve('hit-wood',1,.71)).toBe(false);expect(p.reserve('capture',4,1)).toBe(true);p.add({name:'capture',priority:4,started:1,ends:10,stop:()=>{stopped++;}});
    expect(stopped).toBe(1);expect(p.active).toHaveLength(8);expect(p.active[0]?.started).toBe(.1);p.setLimit(4);expect(p.active).toHaveLength(4);expect(p.active.some(v=>v.name==='capture')).toBe(true);
  });
});

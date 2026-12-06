import {describe,it,expect} from 'vitest';
import {ScreenFeel} from '../client/src/feel/screen-feel';
import {hapticAllowed} from '../client/src/feel/haptics';
import {AudioEngine} from '../client/src/audio/engine';
import {parseMix,DEFAULT_MIX} from '../client/src/audio/mix';
describe('A1 feel, preferences and safety',()=>{
  it('limits displacement to 3 cm and clears within .25 seconds',()=>{
    for(const reason of ['tree','land','thunder'] as const){const f=new ScreenFeel();f.trigger(reason);for(let i=0;i<25;i++){f.update(.01);expect(Math.hypot(f.offset.x,f.offset.y,f.offset.z)).toBeLessThanOrEqual(.03);}expect(f.offset).toEqual({x:0,y:0,z:0});}
  });
  it('disables shake/haptics in saver and reduced-motion',()=>{
    const f=new ScreenFeel();f.trigger('tree');f.update(.06);f.configure(true,false);expect(f.offset).toEqual({x:0,y:0,z:0});f.trigger('tree');f.update(.06);expect(f.offset).toEqual({x:0,y:0,z:0});
    expect(hapticAllowed(false,false,true,true)).toBe(true);expect(hapticAllowed(true,false,true,true)).toBe(false);expect(hapticAllowed(false,true,true,true)).toBe(false);expect(hapticAllowed(false,false,false,true)).toBe(false);expect(hapticAllowed(false,false,true,false)).toBe(false);
  });
  it('accounts for continuous beds in the total voice budget',()=>{
    const e=new AudioEngine();e.reserveBeds(3);e.configure(1,false,false,false,false);expect(e.voices.limit+e.continuousVoices).toBe(8);e.configure(1,false,false,true,false);expect(e.voices.limit+e.continuousVoices).toBe(4);
  });
  it('validates persisted bus gains and does not persist master/mute in mix',()=>{
    expect(parseMix('bad json')).toEqual(DEFAULT_MIX);
    // Invalid ambience falls back to DEFAULT_MIX.ambience (G193: 1)
    expect(parseMix('{"effects":5,"music":-2,"ambience":"bad","master":0.5}')).toEqual({
      effects: 1,
      music: 0,
      ambience: DEFAULT_MIX.ambience,
    });
  });
});

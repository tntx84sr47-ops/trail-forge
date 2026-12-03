import {synthesizeA3} from './a3-dsp.ts';import {specFor,type A3SoundId} from './a3-defs.ts';
/** Worker should generate the PCM at rate=c.sampleRate. This helper rejects mismatches. */
export function a3SpaceBuffer(c:Pick<AudioContext,'sampleRate'|'createBuffer'>,id:A3SoundId,pcm:Float32Array,rate:number):AudioBuffer{if(specFor(id).kind!=='ir'||rate!==c.sampleRate)throw Error('A3 IR must use native sample rate');const b=c.createBuffer(1,pcm.length,c.sampleRate);b.getChannelData(0).set(pcm);return b;}
/** Pure-test/diagnostic helper, not called in live playback. */
export function makeA3SpaceBuffer(c:Pick<AudioContext,'sampleRate'|'createBuffer'>,id:A3SoundId):AudioBuffer{return a3SpaceBuffer(c,id,synthesizeA3(id,0,c.sampleRate),c.sampleRate);}

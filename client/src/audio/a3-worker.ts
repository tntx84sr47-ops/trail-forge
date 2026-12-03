import {synthesizeA3} from './a3-dsp.ts';
import type {A3SoundId} from './a3-defs.ts';
type Job={id:string;name:A3SoundId;variant:number;rate:number;seed:number;duration?:number};
const scope=self as unknown as {onmessage:((e:MessageEvent<Job>)=>void)|null;postMessage:(value:unknown,transfer:Transferable[])=>void};
scope.onmessage=({data:j})=>{try{const pcm=synthesizeA3(j.name,j.variant,j.rate,j.seed,j.duration);scope.postMessage({id:j.id,pcm},[pcm.buffer as ArrayBuffer]);}catch(e){scope.postMessage({id:j.id,error:String(e)},[]);}};

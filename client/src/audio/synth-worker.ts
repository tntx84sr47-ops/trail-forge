import {synthesize,type SoundName} from './bank';
import {bedLoop,type BedLoop} from './material';
type Job={id:string;name:SoundName|BedLoop;variant:number;bed:boolean};
const scope=self as unknown as {onmessage:((e:MessageEvent<Job>)=>void)|null;postMessage:(v:unknown,transfer:Transferable[])=>void};
scope.onmessage=({data:j})=>{try{const pcm=j.bed?bedLoop(j.name as BedLoop,j.variant):synthesize(j.name as SoundName,j.variant);scope.postMessage({id:j.id,pcm},[pcm.buffer as ArrayBuffer]);}catch{scope.postMessage({id:j.id,error:true},[]);}};

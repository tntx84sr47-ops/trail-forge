import {impulseResponse} from './material';
import type {Environment} from './env';
export function createSpaceBuffer(c:Pick<AudioContext,'sampleRate'|'createBuffer'>,env:Environment):AudioBuffer{
  const pcm=impulseResponse(env,c.sampleRate),b=c.createBuffer(1,pcm.length,c.sampleRate);b.getChannelData(0).set(pcm);return b;
}
/** Crossfade wet sends; precompute at native sample rate, never assign an active convolver. */
export class SpaceMixer{
  private nodes:ConvolverNode[]=[];private gains:GainNode[]=[];private buffers=new Map<Environment,AudioBuffer>();
  private active=0;private env:Environment='field';private pending:Environment='field';private readyAt=0;private on=false;
  private c:AudioContext;private source:GainNode;
  constructor(c:AudioContext,source:GainNode,output:GainNode){this.c=c;this.source=source;
    for(const e of ['field','forest','water','inside'] as const)this.buffers.set(e,createSpaceBuffer(c,e));
    for(let i=0;i<2;i++){const n=c.createConvolver(),g=c.createGain();n.normalize=false;n.buffer=this.buffers.get('field')!;g.gain.value=0;n.connect(g).connect(output);this.nodes.push(n);this.gains.push(g);}
  }
  update(env:Environment,battery:boolean):void{
    const now=this.c.currentTime;this.pending=env;
    if(battery){if(this.on){for(let i=0;i<2;i++){this.source.disconnect(this.nodes[i]!);this.gains[i]!.gain.cancelScheduledValues(now);this.gains[i]!.gain.setValueAtTime(0,now);}this.on=false;}return;}
    if(!this.on){for(const n of this.nodes)this.source.connect(n);this.on=true;this.gains[this.active]!.gain.setTargetAtTime(this.level(this.env),now,.04);}
    if(this.pending===this.env||now<this.readyAt)return;
    const old=this.active,next=1-old;this.nodes[next]!.buffer=this.buffers.get(this.pending)!;
    const a=this.gains[old]!.gain,b=this.gains[next]!.gain;a.cancelScheduledValues(now);b.cancelScheduledValues(now);a.setValueAtTime(a.value,now);b.setValueAtTime(0,now);a.linearRampToValueAtTime(0,now+.28);b.linearRampToValueAtTime(this.level(this.pending),now+.28);this.active=next;this.env=this.pending;this.readyAt=now+.30;
  }
  private level(e:Environment):number{return e==='inside'?.18:e==='forest'?.09:e==='water'?.07:.035;}
}

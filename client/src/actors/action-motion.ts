import {clamp,smooth} from './locomotion';
export type ActionKind='chop'|'mine'|'hammer'|'harvest'|'craft'|'eat'|'drink'|'pickup'|'lasso'|'net'|'capture'|'mount'|'dismount'|'clap';
export interface ActionSample {windup:number;strike:number;recovery:number;weight:number}
export function actionDuration(k:ActionKind):number{return k==='eat'||k==='drink'?1.3:k==='capture'||k==='clap'?1.15:k==='mount'||k==='dismount'?.65:k==='craft'?.6:.8;}
/** Contact at normalized .58, smooth transitions to rest. */
export function actionSample(out:ActionSample,p:number):ActionSample{
  p=clamp(p,0,1);out.windup=smooth(p/.32)*(1-smooth((p-.32)/.26));
  out.strike=smooth((p-.32)/.26)*(1-smooth((p-.58)/.42));out.recovery=smooth((p-.58)/.42);out.weight=1-out.recovery;return out;
}
export interface MotionEvent {type:string;kind?:string;name?:string;key?:string;soft?:boolean;pid?:string}
export function actionForEvent(ev:MotionEvent,tool?:string|null):ActionKind|null {
  if(ev.type==='gatherHit')return ev.kind==='tree'?'chop':ev.kind==='stone'||ev.kind==='scrap'||ev.kind==='iron'?'mine':'harvest';
  if(ev.type==='craftHit')return 'craft';if(ev.type==='build')return 'hammer';if(ev.type==='capture')return 'capture';
  if(ev.type==='fx'&&ev.name==='throw')return tool==='net_gun'?'net':tool==='lasso'?'lasso':null;
  if(ev.type==='toast'){if(ev.key==='toast.eat')return 'eat';if(ev.key==='toast.drink')return 'drink';if(ev.key==='toast.lasso')return 'lasso';if(ev.key==='toast.level_up')return 'clap';}
  return null;
}

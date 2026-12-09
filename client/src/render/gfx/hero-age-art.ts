import young from '../../../../data/art-manifest/hero-authored-morphs.json';
import targets from '../../../../data/art-manifest/hero-authored-age-targets.json';
export type HeroAgeArt={age:number;height:number;width:number;depth:number;headScale:number;child:number;mature:number};
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
/** Visual prototype only. Peak level 42.0 and the final 100 levels are owner
 * rules; no maximum level is invented for the actual game. A finite cap is
 * needed for the reverse leg. Infinite/undefined cap means stay at peak. */
export function heroVisualAgeAtLevel(level:number,maxLevel?:number):number{
 const lv=Number.isFinite(level)?Math.max(1,level):1;
 if(lv<=42)return mix(14,42,smooth((lv-1)/41));
 if(maxLevel===undefined||!Number.isFinite(maxLevel)||maxLevel<142)return 42;
 return mix(42,14,smooth((lv-(maxLevel-100))/100));
}
export function heroAgeArt(age:number):HeroAgeArt{
 const a=clamp(Number.isFinite(age)?age:25,14,42);
 const growth=smooth((a-14)/11),maturity=smooth((a-25)/17);
 // These are visual art pilot proportions, not clinical growth standards.
 return {age:a,height:mix(.86,1,growth),width:mix(.82,1,growth)*(1+.045*maturity),
 depth:mix(.86,1,growth)*(1+.025*maturity),headScale:mix(.96,1,growth),
 child:.28*(1-growth),mature:.30*maturity};
}
export function heroAgeDeltas(age:number):{head:number[];eyes:number[]}{
 const p=heroAgeArt(age);
 const part=(key:'head'|'eyes')=>young[key].map((v,i)=>v*(1-p.child-p.mature)+(targets.child[key][i]??v)*p.child+(targets.old[key][i]??v)*p.mature);
 return {head:part('head'),eyes:part('eyes')};
}

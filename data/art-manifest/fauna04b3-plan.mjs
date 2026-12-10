import {wildPlan} from "./fauna04a-motion-plan.mjs";
export function smallGait04(kind,mode){
 const a={gecko:[.78,.085,.76,.015,.005,.002],skink:[.83,.085,.75,.014,.005,.002],gopher_tortoise:[1.65,.045,.86,.009,.004,.001],armadillo:[.90,.11,.73,.025,.010,.003],opossum:[.86,.14,.70,.032,.014,.004],iguana:[1.02,.105,.76,.019,.005,.002],anolis_green:[.69,.080,.73,.016,.005,.002],anolis_brown:[.69,.080,.73,.016,.005,.002]}[kind];if(!a)throw Error("kind");
 const [p,s,d,l,drop,bob]=a,v=mode==="stand"?[p,0,1,0,drop*.3,0]:mode==="walk"?a:mode==="run"?[p*.70,s*1.32,d-.13,l*1.15,drop*1.25,bob*1.25]:null;if(!v)throw Error("mode");const [period,stride,duty,lift,dy,by]=v;const factor=kind==='armadillo'?.65:kind==='gopher_tortoise'?.55:.70;return {period,stride:stride*factor,duty,lift:lift*factor,drop:dy*factor,bob:by*factor,offset:mode==="run"&&kind!=="gopher_tortoise"?[.5,0,0,.5]:[.5,0,.25,.75]};
}
export function smallPlan04(mesh,from,to,cycle,options={}){return wildPlan(mesh,from,to,cycle,{...options,gaitFn:smallGait04});}

/** Foot-local silhouette contract, metres. No changes to the original ground
 * anchor, foot pivot, collision shape or equipment socket. */
export const BOOT_LIMITS={floor:-.009,heel:-.06,toe:.21,shaft:.185};
export function bootProfile(){
 return [
 [.012,.065,.055,.122],[.025,.067,.061,.139],[.047,.067,.062,.137],
 [.065,.055,.061,.125],[.083,.029,.061,.096],[.106,.006,.063,.070],
 [.137,0,.067,.065],[.165,0,.066,.064],[.185,0,.065,.064]
 ];
}
export function soleProfile(){
 return [[-.009,.066,.055,.123],[-.002,.066,.060,.130],[.013,.067,.064,.139],[.024,.067,.061,.139]];
}
const gauss=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function leatherDetails(x,y,z,a){
 const instep=gauss(y,.082,.035),crease=Math.sin((y+.011*Math.cos(a*2))*160)*instep;
 const welt=gauss(y,.028,.005),cuff=gauss(y,.172,.006);
 const front=clamp((z-.035)/.045),toe=gauss(z,.172,.040)*gauss(y,.045,.034);
 const seam=gauss(x,.033,.008)+gauss(x,-.033,.008);
 const tongue=front*gauss(x,0,.037)*gauss(y,.12,.043);
 const cross=front*gauss(y,.122,.037)*gauss(x,0,.041)*(.5+.5*Math.cos(y*230+Math.abs(x)*40))**4;
 const d=.0018*crease+.0015*cuff+.0012*welt+.0014*tongue+.0012*cross;
 return {d,tone:clamp(.95-.06*welt-.07*cuff-.08*cross-.025*front*seam+.075*toe+.022*crease,.76,1.05)};
}
export function soleDetail(y,a){
 const t=clamp((y+.009)/.023),lug=(.5+.5*Math.cos(a*28))**3;
 return {d:.0022*lug*(1-t),tone:.89+.08*lug};
}

/** Actual live villager tunic cross-section, shared by the base lathe and
 * wardrobe fit. Radius in the x plane, y in unscaled body metres. */
export const TUNIC_DEPTH = .74;
export function villagerTunicProfile(female: boolean): [number, number][] {
  return female
    ? [[0,.66],[.25,.66],[.22,.8],[.17,.95],[.165,1.02],[.19,1.2],[.2,1.3],[.18,1.41],[.09,1.48],[0,1.49]]
    : [[0,.7],[.23,.7],[.205,.82],[.18,.95],[.185,1.05],[.205,1.22],[.215,1.33],[.19,1.42],[.09,1.48],[0,1.49]];
}
const F=widest(villagerTunicProfile(true)),M=widest(villagerTunicProfile(false));
function widest(profile: [number, number][]): [number, number][] {
  const out:[number,number][]=[];
  for(const p of profile){
    const last=out[out.length-1];
    if(last&&last[1]===p[1])last[0]=Math.max(last[0],p[0]);
    else out.push([...p]);
  }
  return out;
}
export function tunicRadiusAt(yLocal:number,female:boolean):number {
  const y=yLocal+.9,profile=female?F:M;
  if(y<profile[0]![1]||y>profile[profile.length-1]![1])return 0;
  for(let i=1;i<profile.length;i++){
    const [r0,y0]=profile[i-1]!,[r1,y1]=profile[i]!;
    if(y<=y1)return r0+(r1-r0)*(y-y0)/(y1-y0);
  }
  return 0;
}
/** Map hero-authored garment vertices into live tunic space, then push the
 * elliptical radial coordinate outside the underlying cloth. Soft maximum
 * preserves radial layer ordering instead of collapsing trim onto the panel.
 * This is a geometric clearance fit, not cloth physics or arm collision. */
export function fitVillagerCostume(x:number,y:number,z:number,female:boolean):[number,number,number] {
  const depth=z*.807-.0276;
  const r=Math.hypot(x,depth/TUNIC_DEPTH);
  const body=tunicRadiusAt(y,female);
  if(r<1e-8||body<=0)return [x,y,depth];
  const floor=body+.027;
  const delta=r-floor;
  const adjusted=floor+Math.max(delta,0)+Math.log1p(Math.exp(-Math.abs(delta)*100))/100;
  const k=adjusted/r;
  return [x*k,y,depth*k];
}

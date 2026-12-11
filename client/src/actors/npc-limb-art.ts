/** Authored live-villager garment/anatomy envelopes in the existing unscaled
 * body frame. These are rigid joint-local shells with overlapping ends, not
 * a new deformable skin, rig, IK solution or hero mesh. */
export type LimbProfile = [radius: number, y: number][];
export type LimbPart = 'sleeve'|'forearm'|'thigh'|'shin'|'boot-shaft'|'boot-foot';
export function limbProfile(part:LimbPart): LimbProfile {
  switch(part){
    // Full sleeve from a rounded shoulder into the elbow instead of a
    // separate spherical cap and uniform capsule.
    case 'sleeve': return [[0,1.105],[.054,1.105],[.061,1.14],[.064,1.20],[.072,1.27],[.085,1.34],[.094,1.39],[.083,1.435],[.048,1.465],[0,1.478]];
    // Round overlapping elbow, fuller proximal forearm, narrowed wrist.
    case 'forearm': return [[0,.865],[.034,.865],[.036,.895],[.040,.93],[.048,.985],[.053,1.045],[.052,1.09],[.045,1.135],[.026,1.157],[0,1.163]];
    case 'thigh': return [[0,.405],[.044,.405],[.066,.43],[.072,.46],[.076,.52],[.086,.62],[.094,.74],[.088,.83],[.058,.89],[0,.905]];
    case 'shin': return [[0,.165],[.055,.165],[.060,.21],[.067,.26],[.073,.33],[.067,.40],[.068,.46],[.058,.50],[.034,.523],[0,.53]];
    case 'boot-shaft': return [[0,.045],[.066,.045],[.070,.075],[.066,.12],[.072,.167],[.079,.184],[.077,.199],[.064,.202],[0,.202]];
    // Closed flattened sole and tapered instep, widened in depth by caller.
    case 'boot-foot': return [[0,.012],[.065,.012],[.075,.021],[.078,.043],[.075,.062],[.060,.085],[.039,.106],[0,.111]];
  }
}
export function limbRadiusAt(profile:LimbProfile,y:number):number {
  let r=0;
  for(let i=1;i<profile.length;i++){
    const [r0,y0]=profile[i-1]!,[r1,y1]=profile[i]!;
    if(y<y0||y>y1)continue;
    r=Math.max(r,y0===y1?Math.max(r0,r1):r0+(r1-r0)*(y-y0)/(y1-y0));
  }
  return r;
}

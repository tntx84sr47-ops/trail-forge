// Pinned skeleton review recipe; not a seat or gameplay placement change.
export const marine28Recipes=Object.freeze({
 rowboat:Object.freeze({offset:Object.freeze([-.12,.12]),pitch:.06,footZ:.52}),
 ferry:Object.freeze({offset:Object.freeze([-.27,.24]),pitch:.06,footZ:.62})
});
export function marine28Sample(pilot,kind,phase,effort=1){
 const r=marine28Recipes[kind];if(!r)throw Error('kind');return pilot.sample(kind,phase,effort,r.offset,r.pitch,r.footZ);
}
export function marine28Angles(pilot,sample){
 if(!sample.ok)throw Error('unreachable');const g=pilot.globals(sample.pose),angle=(a,b,c)=>{const u=a.map((x,i)=>x-b[i]),v=c.map((x,i)=>x-b[i]);return Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,i)=>s+x*v[i],0)/Math.hypot(...u)/Math.hypot(...v))))*180/Math.PI;};
 return sample.contacts.map(c=>{const j=n=>g[pilot.id(n+'.'+c.suffix)].t;return {side:c.suffix,elbow:angle(j('shoulder'),j('elbow'),j('wrist')),knee:angle(j('hip'),j('knee'),j('ankle'))};});
}

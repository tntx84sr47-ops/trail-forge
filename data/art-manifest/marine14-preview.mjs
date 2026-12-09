// Actual solved joints and sampled rope centreline, not skin render.
import {createMarineContactPilot} from './marine11-contact.mjs';
import {reviewMarineRope} from './marine14-review.mjs';
export function marineRopePreview(doc){
 const rig=createMarineContactPilot(doc),W=960,H=420;let out="";
 for(const [row,mode] of ["moor","net"].entries()){
 const review=reviewMarineRope(doc,{mode,slack:mode==="moor"?.18:.4});if(!review.ok)throw Error(review.reason);const study=review.variants[0].study;
 for(const [i,t] of [0,.25,.5,.75].entries()){
 const f=study.sample(t),g=rig.globals(f.pose),x0=i*240,y0=row*210,pt=p=>[x0+65+(p[2]-.2)*100+p[0]*38,y0+184-p[1]*92],joint=n=>g[rig.id(n)].t,line=(a,b,c,w)=>`<path d="M${pt(a).join(" ")}L${pt(b).join(" ")}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
 out+=`<rect x="${x0+1}" y="${y0+1}" width="238" height="208" rx="5" fill="#e3e9e1"/><text x="${x0+120}" y="${y0+16}" text-anchor="middle" font-size="11">${mode==="moor"?"MOORING":"NET LINE"} · ${Math.round(t*100)}%</text>`;
 out+=line([0,0,-.28],[0,0,1.6],"#859489",2)+line(joint("core"),joint("neck"),"#314945",5);
 for(const side of ["L","R"])for(const chain of [["core","hip."+side,"knee."+side,"ankle."+side],["core","shoulder."+side,"elbow."+side,"wrist."+side]])for(let j=1;j<chain.length;j++)out+=line(joint(chain[j-1]),joint(chain[j]),"#314945",3);
 for(let j=1;j<f.points.length;j++)out+=line(f.points[j-1],f.points[j],"#967247",3);
 for(const c of f.hands){const [x,y]=pt(c.actual);out+=`<circle cx="${x}" cy="${y}" r="3.4" fill="#218269"/>`;}const [x,y]=pt(f.anchor);out+=`<circle cx="${x}" cy="${y}" r="4" fill="#b58a49"/>`;
 out+=`<text x="${x0+120}" y="${y0+202}" text-anchor="middle" font-size="10">L ${f.length.toFixed(3)}m · straightness ${f.straightness.toFixed(3)}</text>`;
 }}
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g font-family="sans-serif" fill="#314945">${out}</g></svg>`;
}

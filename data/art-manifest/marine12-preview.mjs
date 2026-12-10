// Actual solved hero joints on schematic pier/deck supports; no skin rendering.
import {reviewBoarding} from './marine12-review.mjs';
import {createMarineContactPilot} from './marine11-contact.mjs';
export function marineBoardPreview(doc){
 const review=reviewBoarding(doc,{gap:.2,pierY:.57});if(!review.ok)throw Error(review.reason);
 const study=review.study,rig=createMarineContactPilot(doc),W=1000,H=260;let out="";
 for(const [i,t] of [0,.25,.5,.75,1].entries()){
 const a=study.sample(t),g=rig.globals(a.pose),x0=i*200,pt=p=>[x0+100+(p[2]+3.4)*85+p[0]*20,215-p[1]*85],joint=n=>g[rig.id(n)].t;
 const line=(p,q,c,w)=>`<path d="M${pt(p).join(" ")}L${pt(q).join(" ")}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
 out+=`<rect x="${x0+1}" y="1" width="198" height="258" rx="6" fill="#e3e9e1"/><text x="${x0+100}" y="20" text-anchor="middle" font-size="11" font-weight="bold">${["READY","LEAD STEP","TRANSFER","TRAIL STEP","ABOARD"][i]}</text>`;
 out+=line([0,study.pierY,-4.52],[0,study.pierY,study.pierEnd],"#92704a",8)+line([0,study.deckY,study.edge],[0,study.deckY,-2.24],"#94774e",8);
 out+=line(joint("core"),joint("neck"),"#344b48",5);
 for(const side of ["L","R"])for(const chain of [["core","hip."+side,"knee."+side,"ankle."+side],["core","shoulder."+side,"elbow."+side,"wrist."+side]])for(let j=1;j<chain.length;j++)out+=line(joint(chain[j-1]),joint(chain[j]),"#344b48",3);
 for(const c of a.feet){const [x,y]=pt(c.actual);out+=`<circle cx="${x}" cy="${y}" r="3.8" fill="${c.swing?"#b37b32":"#218269"}"/>`;}
 out+=`<text x="${x0+100}" y="245" font-size="10" text-anchor="middle">t = ${(t*study.duration).toFixed(2)} s</text>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g font-family="sans-serif" fill="#344b48">${out}</g></svg>`;
}

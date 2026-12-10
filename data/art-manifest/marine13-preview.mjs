// Actual solved skeleton + projected cargo triangles, no skin or lighting.
import {reviewCargo} from './marine13-review.mjs';
import {createMarineContactPilot} from './marine11-contact.mjs';
export function marineCargoPreview(doc){
 const r=reviewCargo(doc,"fish-crate",{height:.65,destination:.75,reach:.55,load:.5});if(!r.ok)throw Error(r.reason);const rig=createMarineContactPilot(doc),W=960,H=280;let out="";
 for(const [i,t] of [0,.25,.5,.75,1].entries()){
 const f=r.study.sample(t),g=rig.globals(f.pose),ox=i*192,pt=p=>[ox+90+(p[2]-.25)*78+p[0]*35,246-p[1]*126],joint=n=>g[rig.id(n)].t,edge=(a,b,c,w)=>`<path d="M${pt(a).join(" ")}L${pt(b).join(" ")}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
 out+=`<rect x="${ox+1}" y="1" width="190" height="278" rx="5" fill="#e3e9e1"/><text x="${ox+96}" y="18" font-size="11" text-anchor="middle">${["GRASPED","LIFT","TRANSFER","LOWER","SUPPORTED"][i]}</text>`;
 out+=edge([0,0,-.25],[0,0,.95],"#87948b",2)+edge(joint("core"),joint("neck"),"#314945",5);
 const p=r.study.mesh.positions;for(let j=0;j<p.length;j+=9){const v=[0,3,6].map(k=>pt(p.slice(j+k,j+k+3).map((x,l)=>x+f.object[l])).map(x=>x.toFixed(2)).join(" "));out+=`<path d="M${v[0]}L${v[1]}L${v[2]}Z" fill="#a28253" fill-opacity=".19" stroke="#70563e" stroke-width=".35"/>`;}
 for(const side of ["L","R"])for(const chain of [["core","hip."+side,"knee."+side,"ankle."+side],["core","shoulder."+side,"elbow."+side,"wrist."+side]])for(let j=1;j<chain.length;j++)out+=edge(joint(chain[j-1]),joint(chain[j]),"#314945",3);
 for(const c of [...f.hands,...f.feet]){const [x,y]=pt(c.actual);out+=`<circle cx="${x}" cy="${y}" r="3.3" fill="#218269"/>`;}
 out+=`<text x="${ox+96}" y="267" font-size="10" text-anchor="middle">base Y ${f.object[1].toFixed(2)} m</text>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g font-family="sans-serif" fill="#314945">${out}</g></svg>`;
}

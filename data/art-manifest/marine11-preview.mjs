// Actual hero joint and contact projection. No skin mesh or game screenshot.
import {createMarineContactPilot} from './marine11-contact.mjs';
export function marineContactPreview(doc){
 const p=createMarineContactPilot(doc),names=doc.nodes.map(n=>n.name),frames=[0,.28,.56,.78],out=[],W=960,H=300;
 for(let i=0;i<4;i++){
  const a=p.sample("rowboat",frames[i],1,[-.18,.16],"compact"),g=p.globals(a.pose),cx=i*240+120,cy=205,s=78,pt=v=>[cx+(v[0]*.8-v[2]*.6)*s,cy-(v[1]-.19*v[0]-.23*v[2])*s],get=n=>g[names.indexOf(n)].t;
  const line=(a,b,color,w)=>`<path d="M${pt(a).join(" ")}L${pt(b).join(" ")}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`,dot=(v,c,r)=>`<circle cx="${pt(v)[0]}" cy="${pt(v)[1]}" r="${r}" fill="${c}"/>`;
  let body=line(get("core"),get("neck"),"#394c49",6);
  for(const side of ["L","R"]){for(const chain of [["core","shoulder."+side,"elbow."+side,"wrist."+side],["core","hip."+side,"knee."+side,"ankle."+side]])for(let j=1;j<chain.length;j++)body+=line(get(chain[j-1]),get(chain[j]),"#394c49",4);}
  for(const c of a.contacts){body+=line(c.oar.grip,c.oar.blade,"#926838",4)+dot(c.grip,"#167967",4)+dot(c.footTarget,"#167967",4)+dot(c.oar.pivot,"#cfaf60",3);}
  out.push(`<rect x="${i*240+2}" y="2" width="236" height="263" rx="5" fill="#e2e9e3"/><path d="M${i*240+9} 205H${(i+1)*240-9}" stroke="#709b9a" stroke-dasharray="4 4"/><text x="${cx}" y="18" font-size="12" font-weight="bold" text-anchor="middle">${["CATCH","DRIVE","RELEASE","RECOVERY"][i]}</text>${body}<text x="${cx}" y="280" font-size="12" text-anchor="middle">Phase ${frames[i].toFixed(2)} · 2 hands / 2 feet</text>`);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f0f2ee"/><g font-family="sans-serif" fill="#304b48">${out.join("")}</g></svg>`;
}

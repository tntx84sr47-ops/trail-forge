// Extracted exact MARINE-06 oar pose; no wake dependency.
export function marineOarPose({side,phase,effort=1,kind="rowboat"}){
 if(![-1,1].includes(side)||!Number.isFinite(phase)||!Number.isFinite(effort)||effort<0||effort>1||!["rowboat","ferry","skiff"].includes(kind))throw Error("oar request");
 const t=((phase%1)+1)%1,ease=x=>x*x*(3-2*x),drive=t<.56,q=drive?ease(t/.56):ease((t-.56)/.44),sweep=drive?-.5+q:.5-q;
 const dip=drive?-.21-.16*Math.sin(Math.PI*q):-.21+.80*Math.sin(Math.PI*q);
 const pivot=kind==="ferry"?[side*1.03,.43,-1]:kind==="skiff"?[side*.70,.48,.65]:[side*.60,.34,.35];
 // Oar source points blade along -Y and handle along +Y. Set vector pivot -> blade.
 const len=1.40,dy=(dip-pivot[1])*effort+(.18-pivot[1])*(1-effort),z=effort*Math.sin(sweep)*1.1,dx=side*Math.sqrt(Math.max(0,len*len-dy*dy-z*z));
 const direction=[dx/len,dy/len,z/len],blade=pivot.map((x,i)=>x+direction[i]*len),grip=pivot.map((x,i)=>x-direction[i]*.69);
 return {pivot,direction,blade,grip,drive,immersion:Math.max(0,-blade[1]),phase:t};
}

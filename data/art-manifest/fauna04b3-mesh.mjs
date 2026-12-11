import {smallProfile04} from "./fauna04b3-profiles.mjs";
import {buildFauna04} from "./fauna04a-mesh.mjs";
import {motionMath} from "./fauna03-motion-ik.mjs";
export function buildSmall04(kind,tier="near",{normalized=false}={}){
 const d=smallProfile04(kind),m=buildFauna04(kind,tier,d),M=motionMath(),{sub,cross,len}=M,cl=x=>Math.max(0,Math.min(1,x));
 for(let i=0;i<m.positions.length;i+=3){const [x,y,z]=m.positions.slice(i,i+3);
 if(kind==="armadillo"&&z>-.205&&z<.16&&y>.255){const f=cl((y-.255)/.09)*cl((.14-Math.abs(x))/.055);m.positions[i+1]+=f*.006*(.5+.5*Math.cos((z+.20)*Math.PI*2/.045));}
 if(kind==="iguana"&&z>-.24&&z<.29&&y>.24){const f=cl(1-Math.abs(x)/.025)*cl((y-.24)/.04);m.positions[i+1]+=f*(.019+.013*Math.cos((z+.24)*Math.PI*2/.075));}
 if(kind==='gopher_tortoise'&&z>-.155&&z<.14&&y>.25){const j=i/3,sp=m.bones.findIndex(b=>b.name==='spine');m.joints.splice(j*4,4,sp,0,0,0);m.weights.splice(j*4,4,1,0,0,0);}
 if(d.reptile&&kind!=='gopher_tortoise'&&z>.15&&z<.29&&y>.12&&y<.20){const f=cl(1-Math.abs(x)/.033)*cl((.20-y)/.06);m.positions[i+1]-=f*(kind==="iguana"?.035:.019);}
 }
 m.normals.fill(0);for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(j=>m.positions.slice(j*3,j*3+3)),n=cross(sub(b,a),sub(c,a));if(len(n)<1e-12)throw Error("degenerate");for(const j of ids)for(let k=0;k<3;k++)m.normals[j*3+k]+=n[k];}for(let i=0;i<m.normals.length;i+=3){const l=len(m.normals.slice(i,i+3));for(let k=0;k<3;k++)m.normals[i+k]/=l;}
 const sc=normalized?1:d.scale;
 if(sc!==1){m.positions=m.positions.map(x=>x*sc);m.bones=m.bones.map(b=>({...b,pos:b.pos.map(x=>x*sc)}));m.legs=m.legs.map(l=>({...l,hip:l.hip.map(x=>x*sc),knee:l.knee.map(x=>x*sc),ankle:l.ankle.map(x=>x*sc),rx:l.rx*sc,rz:l.rz*sc}));}
 return {...m,scale:sc,normalized,componentPolicy:"single connected body; sculpted surface crest and armor relief"};
}

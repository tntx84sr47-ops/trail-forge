// M3u: low-poly separate oral components, metre units in pinned hero head space.
// Provisional dimensions; no reviewed oral anatomy, gum seal or production fit.
const mm=x=>x*.001;
const centers=[[4,161],[11,159],[17,155],[22,147],[25,137],[27,125],[27,113]];
const widths=[6.4,5.9,6,7,8,9,9],depths=[5,5,5.8,6.8,7.4,8.6,8.6];
const signed=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
function solid(name,center,rx,ry,rz,angle=0,{sides=12,rings=6,power=.65}={}){
 const p=[],ix=[],c=Math.cos(angle),s=Math.sin(angle);
 function point(x,y,z){p.push(center[0]+c*x-s*z,center[1]+y,center[2]+s*x+c*z);}
 point(0,-ry,0);
 for(let j=1;j<rings;j++){const t=-Math.PI/2+Math.PI*j/rings,scale=Math.cos(t);for(let i=0;i<sides;i++){const a=2*Math.PI*i/sides;point(rx*scale*signed(Math.cos(a),power),ry*Math.sin(t),rz*scale*signed(Math.sin(a),power));}}
 const top=p.length/3;point(0,ry,0);
 for(let i=0;i<sides;i++){const k=(i+1)%sides;ix.push(0,1+i,1+k);for(let j=0;j<rings-2;j++){const a=1+j*sides+i,b=1+j*sides+k;ix.push(a,a+sides,b,b,a+sides,b+sides);}const a=1+(rings-2)*sides;ix.push(top,a+k,a+i);}
 // Establish outward winding from signed volume, independent of ring convention.
 let vol=0;for(let i=0;i<ix.length;i+=3){const [a,b,c]=ix.slice(i,i+3).map(j=>p.slice(j*3,j*3+3).map((x,k)=>x-center[k]));vol+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);}
 if(vol<0)for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];
 return {name,p,ix,center};
}
export function oralKit({scale=1,depthOffset=0,upperY=-.0515,lowerY=-.0615}={}){
 if(![scale,depthOffset,upperY,lowerY].every(Number.isFinite)||scale<.6||scale>1.2||Math.abs(depthOffset)>.02||upperY<=lowerY)throw Error('invalid oral dimensions');
 const parts=[];
 for(const row of ['upper','lower'])for(const sign of [-1,1])for(let i=0;i<centers.length;i++){
 const [x,z]=centers[i],a=centers[Math.max(0,i-1)],b=centers[Math.min(6,i+1)],theta=Math.atan2(b[1]-a[1],sign*(b[0]-a[0]));
 const center=[mm(sign*x),row==='upper'?upperY:lowerY,mm(z)+depthOffset],height=i<3?4.1:3.5;
 const tooth=solid(row+'_'+(sign<0?'L':'R')+'_'+(i+1),center,mm(widths[i]/2*scale),mm(height*scale),mm(depths[i]/2*scale),theta);
 parts.push({...tooth,parent:row==='upper'?'head':'jaw',kind:'tooth'});
 }
 const tongue=solid('tongue',[0,-.073,.133+depthOffset],.016*scale,.0045*scale,.024*scale,0,{sides:20,rings:10,power:1});
 parts.push({...tongue,parent:'jaw',kind:'tongue'});
 return parts;
}
export function oralPose(parts,fit,rotateJaw,w,{tongueLift=0}={}){
 if(!Number.isFinite(w)||w<0||w>1||!Number.isFinite(tongueLift)||tongueLift<0||tongueLift>1)throw Error('invalid oral pose');
 return parts.map(part=>({...part,p:Array.from({length:part.p.length/3},(_,i)=>{const p=part.p.slice(i*3,i*3+3);if(part.kind==='tongue')p[1]+=.003*tongueLift*Math.max(0,Math.min(1,(p[2]-part.center[2])/.024));return part.parent==='jaw'?rotateJaw(p,fit,w):p;}).flat()}));
}

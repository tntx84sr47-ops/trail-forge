// Head-local optical components, original analytic geometry; separate candidate attachments.
export function faunaEyeAnchors(mesh){
 const spec={deer:{y:1.49,z:.725,r:.025,forward:.32,iris:[.19,.093,.036],pupilAspect:2.35},boar:{y:.638,z:.645,r:.017,forward:.34,iris:[.13,.063,.027],pupilAspect:1.35},raccoon:{y:.356,z:.313,r:.014,forward:.53,iris:[.095,.048,.022],pupilAspect:1.05}}[mesh.kind];
 if(!spec)throw Error("species");
 const P=i=>mesh.positions.slice(i*3,i*3+3),head=mesh.bones.findIndex(q=>q.name==="head"),out=[];
 if(head<0)throw Error("head");
 for(const sign of [-1,1]){let best=-Infinity,hit=-1;for(let i=0;i<mesh.indices.length;i+=3){if(mesh.kind==="boar"&&i/3>=mesh.parts[0].count)continue;const [a,b,c]=mesh.indices.slice(i,i+3).map(P),den=(b[2]-c[2])*(a[1]-c[1])+(c[1]-b[1])*(a[2]-c[2]);if(Math.abs(den)<1e-12)continue;
 const u=((b[2]-c[2])*(spec.y-c[1])+(c[1]-b[1])*(spec.z-c[2]))/den,v=((c[2]-a[2])*(spec.y-c[1])+(a[1]-c[1])*(spec.z-c[2]))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-8)continue;const x=(u*a[0]+v*b[0]+w*c[0])*sign;if(x>best){best=x;hit=i/3;}}
 if(hit<0||best<=0)throw Error("eye anchor surface");
 const n=[sign*Math.sqrt(1-spec.forward**2),0,spec.forward],up=[0,1,0],right=[n[2],0,-n[0]],surface=[sign*best,spec.y,spec.z],center=surface.map((v,i)=>v-n[i]*spec.r*.46);
 out.push({side:sign<0?"L":"R",head,surface,center,localCenter:center.map((v,i)=>v-mesh.bones[head].pos[i]),axis:n,up,right,radius:spec.r,iris:spec.iris,pupilAspect:spec.pupilAspect,sourceFace:hit});
 }return out;
}
export function buildFaunaEye(anchor,{blink=0,yaw=0,pitch=0,segments=24}={}){
 if(![blink,yaw,pitch].every(Number.isFinite)||blink<0||blink>1||Math.abs(yaw)>.24||Math.abs(pitch)>.18||![16,24,32].includes(segments))throw Error("eye params");
 const R=anchor.radius,add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a)),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const view=unit(add(anchor.axis,add(mul(anchor.right,Math.tan(yaw)),mul(anchor.up,Math.tan(pitch))))),right=unit(cross(anchor.up,view)),up=cross(view,right),positions=[],normals=[],colors=[],indices=[],parts=[];
 function v(d,color,r=R){const i=positions.length/3;positions.push(...add(anchor.localCenter,mul(d,r)));normals.push(...d);colors.push(...color);return i;}
 const tri=(a,b,c)=>indices.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 // Closed opaque globe with anatomically inspired dark iris and pupil rings.
 // Specular material models a smooth corneal surface without transparent sorting.
 const pupil=[.004,.003,.002],iris=anchor.iris,limbus=[.021,.013,.009],sclera=[.12,.095,.077],rings=[];
 const pole=v(view,pupil);for(const [a,col,aspect] of [[.24,pupil,anchor.pupilAspect],[.28,pupil,anchor.pupilAspect],[.31,mix(iris,pupil,.35),anchor.pupilAspect],[.48,iris,1.25],[.64,mix(iris,limbus,.4),1],[.74,limbus,1],[.93,sclera,1],[1.24,sclera,1],[1.57,sclera,1],[2.1,sclera,1],[2.65,sclera,1]]){const ring=[];for(let k=0;k<segments;k++){const t=k*2*Math.PI/segments,theta=a*Math.sqrt(Math.cos(t)**2+Math.sin(t)**2/aspect**2),d=add(mul(view,Math.cos(theta)),mul(add(mul(right,Math.cos(t)),mul(up,Math.sin(t))),Math.sin(theta))),fiber=.82+.18*(.5+.5*Math.cos(11*t+3*a));ring.push(v(d,col===iris?mul(col,fiber):col));}rings.push(ring);}
 for(let k=0;k<segments;k++)tri(pole,rings[0][k],rings[0][(k+1)%segments]);for(let j=0;j<rings.length-1;j++)for(let k=0;k<segments;k++){const n=(k+1)%segments;quad(rings[j][k],rings[j+1][k],rings[j+1][n],rings[j][n]);}
 const back=v(mul(view,-1),sclera);for(let k=0;k<segments;k++)tri(rings.at(-1)[k],back,rings.at(-1)[(k+1)%segments]);parts.push({name:"globe",start:0,count:indices.length/3,roughness:.16,metallic:0});
 // Lid shells are fixed to the head axis rather than the rotating globe. Upper/lower
 // edges approach the same spherical latitude at blink=1. Not welded to surrounding fur.
 const aperture=.88,upper=.59*(1-blink)-.035*blink,lower=-.48*(1-blink)-.035*blink;
 for(const side of [1,-1]){const start=indices.length/3,edge=side>0?upper:lower,ring=[],rows=4,N=segments;
 const sample=(x,y)=>{const z=Math.sqrt(Math.max(0,1-x*x-y*y)),d=add(add(mul(anchor.right,x),mul(anchor.up,y)),mul(anchor.axis,z));return v(unit(d),mix([.035,.025,.02],[.105,.075,.055],Math.min(1,Math.abs(y-edge)*3)),R*1.032);};
 const left=sample(-aperture,0),last=sample(aperture,0);
 for(let j=1;j<N;j++){const x=-aperture*Math.cos(Math.PI*j/N),h=Math.sqrt(Math.max(0,1-(x/aperture)**2)),a=edge*h,b=side*aperture*h;ring.push(Array.from({length:rows+1},(_,i)=>sample(x,a+(b-a)*i/rows)));}
 for(let k=0;k<rows;k++)tri(left,ring[0][k],ring[0][k+1]);for(let j=0;j<ring.length-1;j++)for(let k=0;k<rows;k++)quad(ring[j][k],ring[j+1][k],ring[j+1][k+1],ring[j][k+1]);for(let k=0;k<rows;k++)tri(ring.at(-1)[k],last,ring.at(-1)[k+1]);
 parts.push({name:side>0?"upperLid":"lowerLid",start,count:indices.length/3-start,roughness:.71,metallic:0});
 }
 // Orient each face using the outward radial field; lid boundaries are intentionally open.
 for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3),p=positions.slice(a*3,a*3+3),q=positions.slice(b*3,b*3+3),s=positions.slice(c*3,c*3+3),sub=(a,b)=>a.map((x,k)=>x-b[k]),n=cross(sub(q,p),sub(s,p));if(dot(n,normals.slice(a*3,a*3+3))<0)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];}
 return {positions,normals,colors,indices,parts,anchor,blink,yaw,pitch,space:"head-local metres",aperture:{upper,lower,width:aperture},globeRadius:R,lidRadius:R*1.032};
}

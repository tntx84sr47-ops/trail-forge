// FAUNA-02C: local conforming facial refinement; original body/hooves and rig retained.
export function deerCoatMesh(base){
 const m={...base,positions:[...base.positions],normals:[...base.normals],colors:[...base.colors],joints:[...base.joints],weights:[...base.weights],indices:[]},P=m.positions,edge=new Map();
 const pos=i=>P.slice(i*3,i*3+3),key=(a,b)=>Math.min(a,b)+":"+Math.max(a,b),head=p=>p[2]>.62&&p[1]>1.24;
 // Subdivide facial side and nose edges only, conforming shared edges. Preserve original support geometry.
 for(let i=0;i<base.indices.length;i+=3){const ids=base.indices.slice(i,i+3);for(let k=0;k<3;k++){const a=ids[k],b=ids[(k+1)%3],u=pos(a),v=pos(b),c=u.map((x,j)=>(x+v[j])/2);if(head(u)&&head(v)&&((Math.abs(c[0])>.06&&c[2]<.89&&c[1]<1.57)||c[2]>.875))edge.set(key(a,b),[a,b]);}}
 const midpoint=new Map();for(const [k,[a,b]] of edge){const i=P.length/3,ap=pos(a),bp=pos(b);P.push(...ap.map((x,j)=>(x+bp[j])/2));for(let j=0;j<3;j++){m.normals.push((base.normals[a*3+j]+base.normals[b*3+j])/2);m.colors.push((base.colors[a*3+j]+base.colors[b*3+j])/2);}
 const weights=new Map();for(const id of [a,b])for(let j=0;j<4;j++){const w=base.weights[id*4+j]*.5,bone=base.joints[id*4+j];if(w)weights.set(bone,(weights.get(bone)??0)+w);}const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,x)=>s+x[1],0);for(let j=0;j<4;j++){m.joints.push(top[j]?.[0]??0);m.weights.push((top[j]?.[1]??0)/sum);}midpoint.set(k,i);}
 const tri=(a,b,c)=>m.indices.push(a,b,c);
 for(let i=0;i<base.indices.length;i+=3){const [a,b,c]=base.indices.slice(i,i+3),x=midpoint.get(key(a,b)),y=midpoint.get(key(b,c)),z=midpoint.get(key(c,a)),n=[x,y,z].filter(v=>v!==undefined).length;
 if(!n)tri(a,b,c);else if(n===3){tri(a,x,z);tri(x,b,y);tri(z,y,c);tri(x,y,z);}
 else if(n===1){if(x!==undefined){tri(a,x,c);tri(x,b,c);}else if(y!==undefined){tri(b,y,a);tri(y,c,a);}else{tri(c,z,b);tri(z,a,b);}}
 else if(x===undefined){tri(c,z,y);tri(z,a,b);tri(z,b,y);}else if(y===undefined){tri(a,x,z);tri(x,b,c);tri(x,c,z);}else{tri(b,y,x);tri(y,c,a);tri(y,a,x);}
 }
 // Local relief: gently convex eyeball region, recessed tear duct, narrower muzzle tip. No disconnected spheres.
 const gauss=(x,y,sx,sy)=>Math.exp(-((x/sx)**2+(y/sy)**2));for(let i=0;i<P.length/3;i++){const [x,y,z]=pos(i),side=Math.sign(x),sx=Math.abs(x);if(z>.67&&z<.91&&y>1.32&&y<1.56&&sx>.045){
 const eye=gauss(z-.755,y-1.493,.037,.027),duct=gauss(z-.795,y-1.477,.021,.015);P[i*3]+=side*(.009*eye-.0025*duct)*Math.min(1,(sx-.045)/.045);}
 if(z>.89&&y>1.23&&y<1.44){const t=Math.min(1,(z-.89)/.07);P[i*3]*=1-.065*t;}}
 // Recalculate smooth welded normals after relief.
 m.normals=Array(P.length).fill(0);for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),[a,b,c]=ids.map(pos),u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(Math.hypot(...n)<1e-10)throw Error("degenerate");for(const id of ids)for(let q=0;q<3;q++)m.normals[id*3+q]+=n[q];}
 for(let i=0;i<m.normals.length;i+=3){const l=Math.hypot(...m.normals.slice(i,i+3));for(let q=0;q<3;q++)m.normals[i+q]/=l;}
 return {...m,refinedEdges:edge.size,baseVertices:base.positions.length/3};
}

// Oar-local split bearing collar; uses the same rigid transform as the existing oar.
// Cosmetic moving insert, no mechanical bearing or hinge simulation.
export function marine25Bearing(oar){
 if(oar.tags||!oar.sockets?.pivot||!oar.sockets?.blade)return oar;
 const P=oar.positions.slice(),N=oar.normals.slice(),C=oar.colors.slice(),U=oar.uv.slice(),old=P.length/9;
 const outer=.044,inner=.034,half=.024,K=10,start=Math.PI/6,span=5*Math.PI/3;
 const pt=(j,r,y)=>[Math.cos(start+span*j/K)*r,y,Math.sin(start+span*j/K)*r];
 function tri(a,b,c){const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(l<1e-10)throw Error('degenerate bearing');for(const p of [a,b,c]){P.push(...p);N.push(...n.map(x=>x/l));C.push(.10,.11,.115);U.push(p[0],p[1]);}}
 function quad(a,b,c,d){tri(a,b,c);tri(a,c,d);}
 for(let j=0;j<K;j++){const k=j+1,a=pt(j,outer,-half),b=pt(k,outer,-half),c=pt(k,outer,half),d=pt(j,outer,half),e=pt(j,inner,-half),f=pt(k,inner,-half),g=pt(k,inner,half),h=pt(j,inner,half);quad(a,d,c,b);quad(e,f,g,h);quad(a,b,f,e);quad(d,h,g,c);}
 quad(pt(0,outer,-half),pt(0,inner,-half),pt(0,inner,half),pt(0,outer,half));
 quad(pt(K,outer,-half),pt(K,outer,half),pt(K,inner,half),pt(K,inner,-half));
 return {...oar,positions:P,normals:N,colors:C,uv:U,tags:{oar:old,'bearing-iron':P.length/9-old},bearing:{inner,outer,half,segments:K,start:old,count:P.length/9-old}};
}

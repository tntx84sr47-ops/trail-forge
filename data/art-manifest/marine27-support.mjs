import {marine26LiftedBody} from './marine26-lift.mjs';
// Design study: chamfered, tapered timber risers connect raised metal shoes to gunwale/deck.
export function marine27SupportedBody(kind,lod){
 const m=marine26LiftedBody(kind,lod),P=m.positions.slice(),N=m.normals.slice(),C=m.colors.slice(),U=m.uv.slice(),supports=[];
 const tags={...m.tags,'riser-wood':0},color=[.24,.13,.052];
 function tri(a,b,c){const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(l<1e-10)throw Error('riser degeneracy');for(const p of [a,b,c]){P.push(...p);N.push(...n.map(x=>x/l));C.push(...color);U.push(p[0],p[2]);}tags['riser-wood']++;}
 for(const key of ['oarL','oarR']){
 const [x,y,z]=m.sockets[key],side=Math.sign(x),top=y-.100,bottom=kind==='rowboat'?.265:.335,baseX=x-side*(kind==='rowboat'?.025:0);
 const ring=(cx,cy,w,l,b)=>[[-w/2+b,-l/2],[w/2-b,-l/2],[w/2,-l/2+b],[w/2,l/2-b],[w/2-b,l/2],[-w/2+b,l/2],[-w/2,l/2-b],[-w/2,-l/2+b]].map(([a,c])=>[cx+a,cy,z+c]);
 const a=ring(baseX,bottom,kind==='rowboat'?.112:.124,.142,.018),b=ring(x,top,.084,.096,.012),start=P.length/9;
 for(let j=0;j<8;j++){const k=(j+1)%8;tri(a[j],b[j],b[k]);tri(a[j],b[k],a[k]);tri([baseX,bottom,z],a[j],a[k]);tri([x,top,z],b[k],b[j]);}
 supports.push({key,start,count:P.length/9-start,bottom,top,baseX,pivot:m.sockets[key]});
 }
 return {...m,positions:P,normals:N,colors:C,uv:U,tags,supports};
}

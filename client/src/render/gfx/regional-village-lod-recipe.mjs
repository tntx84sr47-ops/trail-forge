/** Review-only compact silhouettes for the EXISTING regional building kit. Local metres, same scale as near. No state or renderer. */
export function regionalLodRecipe(kind, region, detail, w, d) {
 if (!['house','barn','forge','dock','watchtower','mill'].includes(kind) || !['meadow','forest','lake','ridge','lighthouse'].includes(region) || !['mid','far'].includes(detail) || !Number.isFinite(w) || !Number.isFinite(d) || w<=0 || d<=0) throw new Error('invalid regional LOD');
 const parts=[];
 const box=(key,p,size)=>parts.push({shape:'box',key,p,size});
 const roof=(y,rise)=>parts.push({shape:'gable',key:'roof',p:[0,y,0],size:[w+.35,rise,d+.55]});
 const mid=detail==='mid';
 if(kind==='dock'){
   box('wood',[0,.49,0],[w,.12,d]);
   if(mid)for(const x of [-w*.42,w*.42])for(const z of [-d*.45,d*.45])box('edge',[x,.05,z],[.25,1.3,.25]);
 }else if(kind==='watchtower'){
   const top=4.5;
   if(mid) for(const x of [-w*.4,w*.4])for(const z of [-d*.4,d*.4])box('edge',[x,top/2,z],[.26,top,.26]);
   else box('edge',[0,top/2,0],[w*.72,top,d*.72]);
   box('wood',[0,top+.24,0],[w,.70,d]);
   roof(top+1.52,.86);
   if(mid)for(const x of [-w*.4,w*.4])for(const z of [-d*.4,d*.4])box('edge',[x,top+.88,z],[.16,1.3,.16]);
   else box('edge',[0,top+.94,0],[w*.65,1.25,d*.65]);
 }else{
   const floor=region==='lake'||region==='lighthouse'?.36:.18;
   const h=kind==='barn'?3.35:kind==='mill'?3.7:2.65;
   const rise=kind==='barn'?1.6:kind==='mill'?1.35:1.18;
   box('stone',[0,floor/2,0],[w+.12,floor,d+.12]);
   box('wood',[0,floor+h/2,0],[w,h,d]);
   roof(floor+h,rise);
   if(kind==='forge')box('stone',[-w*.29,2.4,-d*.22],[.74,4.8,.76]);
   if(mid){
     box('edge',[0,floor+1,d/2+.015],[Math.min(1.12,w*.26),1.98,.03]);
     for(const x of [-w*.30,w*.30])box('edge',[x,floor+1.53,d/2+.02],[.9,.86,.04]);
   }
 }
 return parts;
}

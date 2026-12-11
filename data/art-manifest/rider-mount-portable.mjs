// M3e stationary mount/dismount contact study; no gameplay authority.
function mountModule(){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>add(mul(a,1-t),mul(b,t)),I=[0,0,0,1],yaw=[0,Math.SQRT1_2,0,Math.SQRT1_2],inv=q=>[-q[0],-q[1],-q[2],q[3]],qx=a=>[Math.sin(a/2),0,0,Math.cos(a/2)],smooth=t=>t*t*(3-2*t);
 function qm(a,b){return [...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];}
 const rot=(q,v)=>qm(qm(q,[...v,0]),inv(q)).slice(0,3);
 function fromTo(a,b){a=unit(a);b=unit(b);return dot(a,b)<-.999999?[...unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0])),0]:unit([...cross(a,b),1+dot(a,b)]);}
 function chain(a,b,c,target,pole){const l1=len(b),l2=len(c),d0=sub(target,a),d=len(d0);if(d>l1+l2-1e-6||d<Math.abs(l1-l2)+1e-6)throw Error('unreachable '+d+' of '+(l1+l2));const u=unit(d0),v=unit(sub(pole,mul(u,dot(u,pole)))),along=(l1*l1-l2*l2+d*d)/(2*d),k=add(a,add(mul(u,along),mul(v,Math.sqrt(Math.max(0,l1*l1-along*along))))),qa=fromTo(b,sub(k,a)),qb=fromTo(c,sub(target,k));return [qa,qm(inv(qa),qb),qb];}
 function create(pilot,hero){const nodes=hero.nodes,ids=new Map(nodes.map((n,i)=>[n.name,i])),id=n=>{if(!ids.has(n))throw Error('missing '+n);return ids.get(n);},parent=nodes.map(()=>-1);nodes.forEach((n,i)=>(n.children||[]).forEach(j=>parent[j]=i));
 const final=pilot.pose('Idle',0),s=final.saddle,root=id('core'),L=final.contacts[0],R=final.contacts[1],groundL=[s[0]+.03,.001,-.89],groundR=[s[0]+.03,.001,-.65],footQ=yaw,handQ=qm(yaw,qx(-Math.PI/2)),sole=[0,-.095,.105],palm=[0,-.05,0];
 // Horse-local staged targets. Mount from negative Z; mirrored path is not claimed.
 // [normalized time, pelvis, pitch, left ball, right ball, right-hand support weight]
 const keys=[
 [0,[s[0]-.105,.85,-.77],.035,groundL,groundR,0],
 [.12,[s[0]-.105,.85,-.72],.10,[s[0]+.03,.19,-.86],groundR,.5],
 [.28,[s[0]-.105,.86,-.65],.16,L.stirrup,groundR,1],
 [.43,[s[0]-.10,1.15,-.53],.22,L.stirrup,[s[0]-.13,.58,-.69],1],
 [.57,[s[0]-.10,1.53,-.40],.24,L.stirrup,[s[0]-.46,1.26,-.62],.7],
 [.71,[s[0]-.065,1.79,-.17],.22,L.stirrup,[s[0]-.47,1.78,-.25],.2],
 [.84,[s[0]-.01,1.80,.00],.12,L.stirrup,[s[0]-.30,1.79,.37],0],
 [1,final.origin,.035,L.stirrup,R.stirrup,0]
 ];
 function sample(direction,t){if(!['mount','dismount'].includes(direction)||!Number.isFinite(t)||t<0||t>1)throw Error('invalid mount sample');const phase=direction==='mount'?t:1-t;let i=0;while(i<keys.length-2&&phase>keys[i+1][0])i++;const a=keys[i],b=keys[i+1],w=smooth((phase-a[0])/(b[0]-a[0])),origin=mix(a[1],b[1],w),pitch=a[2]*(1-w)+b[2]*w,feet=[mix(a[3],b[3],w),mix(a[4],b[4],w)],hold=a[5]*(1-w)+b[5]*w,coreQ=qm(yaw,qx(pitch)),p=nodes.map(n=>({t:[...(n.translation||[0,0,0])],q:[...(n.rotation||I)]}));p[root]={t:origin,q:coreQ};const toLocal=x=>rot(inv(coreQ),sub(x,origin)),contacts=[];
 for(const [index,side,sign] of [[0,'L',-1],[1,'R',1]]){
 const ankle=sub(feet[index],rot(footQ,sole)),shoulder=add(origin,rot(coreQ,p[id('shoulder.'+side)].t)),freeHand=add(shoulder,rot(yaw,[sign*-.02,-.34,.16])),support=[s[0]+.20,s[1]+.025,-.23],grip=final.contacts[index].grip,settle=phase<.70?0:smooth((phase-.70)/.30);let hand=mix(freeHand,grip,settle);if(side==='R')hand=mix(hand,support,hold);
 const wrist=sub(hand,rot(handQ,palm));
 for(const [first,second,last,target,q,pole] of [['hip','knee','ankle',ankle,footQ,[-sign*.8,0,1]],['shoulder','elbow','wrist',wrist,handQ,[-sign*.7,-1,-.25]]]){
 const j=id(first+'.'+side),k=id(second+'.'+side),l=id(last+'.'+side);let sol;try{sol=chain(p[j].t,p[k].t,p[l].t,toLocal(target),pole);}catch(e){throw Error(phase+' '+first+'.'+side+' '+e.message);}p[j].q=sol[0];p[k].q=sol[1];p[l].q=qm(inv(qm(coreQ,sol[2])),q);}
 for(const f of ['index','middle','ring','little','thumb'])for(let j=1;j<=3;j++)p[id(f+'.'+side+'.'+j)].q=qx(-(f==='thumb'?[.4,.5,.25]:[.85,1,.65])[j-1]*Math.max(settle,side==='R'?hold:0));
 contacts.push({side,footTarget:feet[index],handTarget:hand,ground:index===1?phase<=.28:phase===0,stirrup:index===0?phase>=.28:phase===1,handSupport:side==='R'&&hold>1-1e-9});
 }
 p[id('neck')].q=qx(-pitch*.65);const cache=[];function global(j){if(cache[j])return cache[j];const x=p[j],k=parent[j];if(k<0)return cache[j]=x;const g=global(k);return cache[j]={t:add(g.t,rot(g.q,x.t)),q:qm(g.q,x.q)};}
 for(const c of contacts){const a=global(id('ankle.'+c.side)),h=global(id('wrist.'+c.side));c.foot=add(a.t,rot(a.q,sole));c.hand=add(h.t,rot(h.q,palm));}
 return {heroPose:p,horsePose:final.horsePose,contacts,phase,origin,stage:phase<.28?'approach':phase<.57?'rise':phase<.84?'swing':'settle'};}
 return {sample,stationary:final,duration:2.8};
 }
 return {create};
}
export const createMountSequence = mountModule().create;

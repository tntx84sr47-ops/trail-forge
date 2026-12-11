// FAUNA-01 portable static visual studies, original procedural geometry. +Y up, +Z forward; metres. No gameplay.
export function buildFauna(kind,tier="near"){
 if(!["deer","boar","raccoon"].includes(kind)||!["near","mid"].includes(tier))throw Error("unsupported fauna/tier");
 const p=[],n=[],c=[],idx=[],parts=[]; const near=tier==="near";
 const v=(x,y,z)=>[x,y,z],sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)},mix=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t);
 const C={deer:[.32,.16,.075],cream:[.63,.48,.31],dark:[.045,.025,.017],boar:[.13,.085,.059],grey:[.24,.23,.21],mask:[.04,.037,.032],ivory:[.77,.68,.49],inner:[.36,.16,.12]};
 function ell(name,center,axis,radii,col,opts={}){
   const V=norm(axis), U=norm(cross(Math.abs(V[1])>.9?[0,0,1]:[0,1,0],V)), W=cross(U,V), [a,b,d]=radii, sides=opts.sides??(near?8:6), rings=opts.rings??(near?4:3), start=p.length/3, first=idx.length;
   function point(x,y,z){const q=[0,1,2].map(i=>center[i]+U[i]*a*x+V[i]*b*y+W[i]*d*z),nn=norm([0,1,2].map(i=>U[i]*x/a+V[i]*y/b+W[i]*z/d));p.push(...q);n.push(...nn);const tint=opts.tint?opts.tint(x,y,z,q):col;c.push(...tint);}
   point(0,1,0);for(let j=1;j<rings;j++){const theta=j*Math.PI/rings;for(let k=0;k<sides;k++){const phi=k*2*Math.PI/sides;point(Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi));}}point(0,-1,0);
   const bot=p.length/3-1;function tri(A,B,D){const aa=p.slice(A*3,A*3+3),bb=p.slice(B*3,B*3+3),dd=p.slice(D*3,D*3+3),normal=n.slice(A*3,A*3+3);if(dot(cross(sub(bb,aa),sub(dd,aa)),normal)<0)idx.push(A,D,B);else idx.push(A,B,D);}
   for(let k=0;k<sides;k++)tri(start,start+1+k,start+1+(k+1)%sides);
   for(let j=0;j<rings-2;j++)for(let k=0;k<sides;k++){const A=start+1+j*sides+k,B=start+1+j*sides+(k+1)%sides,D=A+sides,E=B+sides;tri(A,D,B);tri(B,D,E);}
   for(let k=0;k<sides;k++){const A=start+1+(rings-2)*sides+k,B=start+1+(rings-2)*sides+(k+1)%sides;tri(A,bot,B);}
   parts.push({name,first,count:idx.length-first});
 }
 function link(name,A,B,w,d,col,opts={}){const delta=sub(B,A);ell(name,mix(A,B,.5),delta,[w,Math.hypot(...delta)*.58,d],col,opts)}
 const E=(name,center,rx,ry,rz,col,opts={})=>ell(name,center,[0,1,0],[rx,ry,rz],col,opts);
 const specs={
 deer:{body:[.24,.28,.56],Y:.96,neck:[[0,.99,.36],[0,1.39,.63]],head:[0,1.44,.72],snout:[0,1.33,.93],legX:.155,front:.35,rear:-.37,knee:.48,ankle:.12,foot:.055,thigh:.078,shin:.038,col:C.deer,ear:.18,tail:.17},
 boar:{body:[.29,.32,.53],Y:.55,neck:[[0,.57,.30],[0,.60,.62]],head:[0,.55,.65],snout:[0,.42,.92],legX:.19,front:.32,rear:-.31,knee:.23,ankle:.085,foot:.045,thigh:.095,shin:.055,col:C.boar,ear:.115,tail:.13},
 raccoon:{body:[.16,.17,.31],Y:.30,neck:[[0,.31,.19],[0,.36,.33]],head:[0,.37,.36],snout:[0,.30,.50],legX:.105,front:.18,rear:-.19,knee:.13,ankle:.045,foot:.025,thigh:.058,shin:.035,col:C.grey,ear:.068,tail:.34}
 };const s=specs[kind],r=s.body;
 E("torso",[0,s.Y,0],...r,s.col,{sides:near?12:8,rings:near?6:4,tint:(x,y,z)=>mix(s.col,kind==="deer"?C.cream:C.grey,Math.max(0,-y-.20)*.55)});
 link("neck",...s.neck,r[0]*.67,r[0]*.72,s.col);const h=kind==="raccoon"?[.12,.115,.14]:kind==="boar"?[.19,.20,.24]:[.135,.16,.18];
 E("head",s.head,...h,s.col,{sides:near?12:8,rings:near?5:4,tint:(x,y,z)=>kind==="raccoon"&&z<-.1&&Math.abs(x)>.38&&y>-.25&&y<.65?C.mask:s.col});
 link("muzzle",s.head,s.snout,h[0]*.52,h[0]*.60,kind==="boar"?C.boar:C.cream);
 E("nose",s.snout,h[0]*.48,h[0]*.30,h[0]*.34,C.dark,{sides:6,rings:3});
 for(const sign of [-1,1]){
   const A=[sign*h[0]*.58,s.head[1]+h[1]*.62,s.head[2]-.035],B=[sign*(h[0]*.70+s.ear*.47),A[1]+s.ear,A[2]-.04];
   link("ear"+sign,A,B,s.ear*.29,s.ear*.19,s.col,{tint:(x,y,z,q)=>q[2]>(A[2]+B[2])*.5?C.inner:s.col});
   if(near)E("eye"+sign,[sign*h[0]*.87,s.head[1]+h[1]*.13,s.head[2]+h[2]*.43],h[0]*.15,h[0]*.11,h[0]*.15,C.dark,{sides:6,rings:3});
   if(kind==="boar"&&near)link("tusk"+sign,[sign*.12,.42,.79],[sign*.16,.49,.91],.021,.022,C.ivory,{sides:6,rings:3});
   for(const [label,z] of [["front",s.front],["hind",s.rear]]){
     const hip=[sign*s.legX,s.Y-r[1]*.38,z],knee=[sign*s.legX,s.knee,z+(label==="hind"?.055:-.035)],ankle=[sign*s.legX,s.ankle,z+(label==="hind"?-.035:.015)];
     link(label+" upper"+sign,hip,knee,s.thigh,s.thigh*.82,s.col);link(label+" lower"+sign,knee,ankle,s.shin,s.shin*.85,s.col);
     E(label+" foot"+sign,[sign*s.legX,s.foot,ankle[2]+s.shin*.35],s.shin*1.18,s.foot,s.shin*1.75,C.dark,{sides:6,rings:3});
   }
 }
 const tailA=[0,s.Y+r[1]*.27,-r[2]*.9],tailB=[0,tailA[1]+(kind==="deer"?.045:-.04),tailA[2]-s.tail];
 link("tail",tailA,tailB,kind==="raccoon"?.069:.045,kind==="raccoon"?.069:.04,kind==="deer"?C.cream:s.col,kind==="raccoon"?{sides:near?10:8,rings:near?12:8,tint:(x,y,z)=>Math.floor((y+1)*3.5)%2===0?C.mask:C.grey}:{});
 return {kind,tier,positions:p,normals:n,colors:c,indices:idx,parts};
}

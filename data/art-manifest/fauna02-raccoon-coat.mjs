// Original raccoon fur and facial mask field. No copied photographs or texture images.
export function raccoonCoatSample(p,variant="silver",seed=37){
 if(!["silver","brown","dark"].includes(variant)||!Number.isInteger(seed))throw Error("coat inputs");
 const [x,y,z]=p,ax=Math.abs(x),cl=t=>Math.max(0,Math.min(1,t)),sm=(a,b,t)=>{let u=cl((t-a)/(b-a));return u*u*(3-2*u);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*cl(t)),g=(a,b,s,t)=>Math.exp(-((a/s)**2+(b/t)**2));
 const hash=(i,j,k)=>{let a=(Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791)^Math.imul(seed,1597334677))>>>0;a=Math.imul(a^(a>>>16),0x45d9f3b)>>>0;a=Math.imul(a^(a>>>16),0x45d9f3b)>>>0;return ((a^(a>>>16))>>>0)/4294967295;};
 function n(a,b,c){let i=Math.floor(a),j=Math.floor(b),k=Math.floor(c),f=[a-i,b-j,c-k].map(v=>v*v*(3-2*v)),v=0;for(let q=0;q<8;q++){const A=q&1,B=(q>>1)&1,C=(q>>2)&1;v+=hash(i+A,j+B,k+C)*(A?f[0]:1-f[0])*(B?f[1]:1-f[1])*(C?f[2]:1-f[2]);}return v;}
 const base={silver:[.26,.245,.215],brown:[.29,.21,.135],dark:[.145,.133,.115]}[variant],pale=[.73,.70,.62],ink=[.021,.018,.016],leg=1-sm(.12,.20,y),tail=1-sm(-.26,-.225,z),head=sm(.215,.275,z)*sm(.235,.29,y),bodyF=n(x*290,y*260,z*75),legF=n(x*280,y*75,z*290),f=bodyF*(1-leg)+legF*leg,coarse=n(x*16,y*17,z*15);
 let color=base.map(v=>v*(.77+.35*coarse+.26*(f-.5)));color=mix(color,ink,sm(.36,.42,y)*(1-head)*.35);
 const cheek=head*g(z-.326,y-.307,.077,.044),brow=head*g(z-.305,y-.394,.068,.029),bridge=head*(1-sm(.022,.046,ax))*sm(.28,.37,z),belly=(1-sm(.16,.235,y))*(1-leg)*(1-tail)*(1-head),earRim=sm(.405,.44,y)*sm(.065,.09,ax);
 color=mix(color,pale,Math.max(cheek*.82,brow*.76,bridge*.78,belly*.68,earRim*.64));
 // Alternating rings transverse to the tail centerline; tapered tip stays dark.
 const ring=.5+.5*Math.cos(2*Math.PI*(-z-.259)/.066),stripe=tail*sm(.36,.62,ring),tip=1-sm(-.65,-.61,z);color=mix(color,base.map(v=>v*1.35),tail*.75);color=mix(color,ink,Math.max(stripe,tip)*.88);
 // Bilateral eye masks follow the sloping lateral face, with pale central bridge.
 const mask=head*g(z-.314,y-(.355-.18*(z-.314)),.063,.036)*sm(.024,.049,ax),eyeD=Math.hypot((z-.313)/.016,(y-.356)/.012),eye=(1-sm(.8,1.25,eyeD))*sm(.04,.065,ax),nose=sm(.407,.422,z),earInner=sm(.408,.435,y)*g(ax-.083,z-.262,.024,.028);
 color=mix(color,ink,sm(.20,.64,mask));color=mix(color,[.007,.006,.005],eye);color=mix(color,[.15,.102,.082],earInner*.62);color=mix(color,[.025,.021,.018],nose);
 const paw=(1-sm(.026,.062,y));color=mix(color,[.064,.054,.048],paw*.72);
 return {color:color.map(cl),roughness:cl(.86+.10*(f-.5)-eye*.57-nose*.29-paw*.17),height:(f-.5)*.00048*(1-Math.max(eye,nose,paw))+(coarse-.5)*.00015,mask,stripe,eye,nose};
}

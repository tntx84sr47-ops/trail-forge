// Original procedural coat; reference markings from FWC and UF/IFAS, no copied images.
export function deerCoatSample(p,variant="summer",seed=17){
 const profiles={summer:{base:[.37,.19,.095],dark:[.205,.092,.042],white:[.82,.75,.59],fur:1},winter:{base:[.30,.258,.202],dark:[.165,.133,.103],white:[.78,.735,.64],fur:1.22},fawn:{base:[.40,.175,.073],dark:[.24,.09,.036],white:[.86,.79,.65],fur:.85}};
 const c=profiles[variant];if(!c||!Number.isInteger(seed))throw Error("coat variant/seed");
 const [x,y,z]=p,ax=Math.abs(x),cl=t=>Math.max(0,Math.min(1,t)),smooth=(a,b,t)=>{const q=cl((t-a)/(b-a));return q*q*(3-2*q);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*cl(t)),g=(v,w,a,b)=>Math.exp(-((v/a)**2+(w/b)**2));
 const hash=(i,j,k)=>{let q=(Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791)^Math.imul(seed,1597334677))>>>0;q=Math.imul(q^(q>>>16),0x45d9f3b)>>>0;q=Math.imul(q^(q>>>16),0x45d9f3b)>>>0;return ((q^(q>>>16))>>>0)/4294967295;};
 function noise(a,b,d){const i=Math.floor(a),j=Math.floor(b),k=Math.floor(d),f=[a-i,b-j,d-k].map(t=>t*t*(3-2*t));let sum=0;for(let n=0;n<8;n++){const A=n&1,B=(n>>1)&1,D=(n>>2)&1;sum+=hash(i+A,j+B,k+D)*(A?f[0]:1-f[0])*(B?f[1]:1-f[1])*(D?f[2]:1-f[2]);}return sum;}
 const leg=1-smooth(.45,.70,y),neck=smooth(.38,.63,z)*smooth(.95,1.25,y),head=smooth(.64,.74,z)*smooth(1.22,1.36,y),ear=smooth(1.53,1.61,y)*smooth(.11,.16,ax),tail=(1-smooth(-.60,-.49,z))*smooth(.86,.94,y);
 // Hair runs largely longitudinally on trunk, down the legs and diagonally along neck.
 const bodyN=noise(x*210,y*180,z*35),legN=noise(x*230,y*42,z*210),neckN=noise(x*190,(y-z*.88)*190,(z+y*.65)*43),f=mix([bodyN],[legN],leg)[0]*(1-neck)+neckN*neck;
 const coarse=noise(x*9,y*10,z*9),medium=noise(x*38,y*32,z*18),shade=.87+.20*coarse+.12*medium+.14*(f-.5);
 let col=mix(c.base,c.dark,smooth(1.04,1.20,y)*(1-head)*.56);col=col.map(v=>v*shade);
 const belly=(1-smooth(.73,.86,y))*(1-leg)*(1-neck),chin=head*(1-smooth(1.337,1.402,y))*smooth(.80,.89,z),throat=neck*g(ax,z-.50,.115,.12)*(1-smooth(1.11,1.29,y)),rump=g(z+.48,y-.88,.145,.19)*(1-smooth(.13,.23,ax)),innerLeg=leg*smooth(.18,.46,y)*(1-smooth(.095,.14,ax))*.75;
 const tailWhite=tail*(1-smooth(.985,1.055,y)),noseBand=head*g(z-.894,y-1.36,.028,.07),eyeRing=head*g(z-.758,y-1.493,.058,.040)*smooth(.065,.095,ax),earInner=ear*g(z-.666,ax-.166,.065,.075);
 let pale=cl(Math.max(belly,chin,throat,rump,innerLeg,tailWhite,noseBand*.82,eyeRing*.72,earInner*.8));col=mix(col,c.white,pale*(.90+.10*medium));
 if(variant==="fawn"){let spots=0;for(let row=0;row<3;row++)for(let j=0;j<9;j++){const cz=-.46+j*.09+(hash(j,row,3)-.5)*.038,cy=1.05-row*.085+(hash(j,row,5)-.5)*.024;spots=Math.max(spots,g(z-cz,y-cy,.021+.006*hash(j,row,8),.014+.005*hash(j,row,9)));}col=mix(col,c.white,smooth(.2,.7,spots)*smooth(.09,.16,ax)*(1-neck)*(1-leg)*.92);}
 // Pigmented facial regions: eye with warm iris, horizontal pupil and dark lid, no baked specular highlight.
 const eyeD=Math.hypot((z-.758)/.030,(y-1.493)/.018),eye=(1-smooth(.93,1.18,eyeD))*smooth(.072,.094,ax)*head,lid=(1-smooth(1.02,1.48,eyeD))*smooth(.07,.093,ax)*head;
 col=mix(col,[.036,.020,.013],lid);const iris=g(z-.761,y-1.493,.018,.012),pupil=g(z-.762,y-1.493,.016,.005);let eyeCol=mix([.018,.012,.009],[.13,.063,.023],iris*.70);eyeCol=mix(eyeCol,[.007,.006,.005],pupil);col=mix(col,eyeCol,eye);
 const nose=head*smooth(.925,.951,z),nostril=nose*g(ax-.030,y-1.347,.016,.011),mouth=head*g(y-(1.329+(z-.90)*.15),z-.902,.0045,.047)*smooth(.028,.05,ax);
 col=mix(col,[.024,.018,.015],nose);col=mix(col,[.007,.006,.005],Math.max(nostril*.9,mouth*.75));const hoof=1-smooth(.055,.098,y);col=mix(col,[.055,.043,.032],hoof);
 const hard=Math.max(eye,nose,hoof),rough=cl((variant==="winter"?.88:.80)+.12*(f-.5)-eye*.56-nose*.27-hoof*.14),height=(f-.5)*.00072*c.fur*(1-hard)+(medium-.5)*.00022*(1-eye);
 return {color:col.map(v=>cl(v)),roughness:rough,height,pale,eye,nose,hoof};
}

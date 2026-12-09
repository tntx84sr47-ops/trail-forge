// Original bristle field, based on Sus scrofa coat/face proportions; no copied textures.
export function boarCoatSample(p,variant="dark",seed=27){
 if(!["dark","russet","grizzled"].includes(variant)||!Number.isInteger(seed))throw Error("variant/seed");
 const [x,y,z]=p,ax=Math.abs(x),cl=t=>Math.max(0,Math.min(1,t)),sm=(a,b,t)=>{const q=cl((t-a)/(b-a));return q*q*(3-2*q);},mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*cl(t)),g=(a,b,s,t)=>Math.exp(-((a/s)**2+(b/t)**2));
 const hash=(a,b,c)=>{let v=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791)^Math.imul(seed,1597334677))>>>0;v=Math.imul(v^(v>>>16),0x45d9f3b)>>>0;v=Math.imul(v^(v>>>16),0x45d9f3b)>>>0;return ((v^(v>>>16))>>>0)/4294967295;};
 function n(a,b,c){const i=Math.floor(a),j=Math.floor(b),k=Math.floor(c),t=[a-i,b-j,c-k].map(v=>v*v*(3-2*v));let v=0;for(let q=0;q<8;q++){const A=q&1,B=(q>>1)&1,C=(q>>2)&1;v+=hash(i+A,j+B,k+C)*(A?t[0]:1-t[0])*(B?t[1]:1-t[1])*(C?t[2]:1-t[2]);}return v;}
 const crest=sm(.75,.91,y)*(1-sm(.04,.15,ax))*(1-sm(.42,.54,z))*sm(-.43,-.25,z),leg=1-sm(.28,.43,y),face=sm(.53,.75,z),bristle=n(x*260,(y-z*.35)*170,z*32)*(1-leg)+n(x*230,y*45,z*205)*leg,coarse=n(x*9,y*10,z*11),fine=n(x*62,y*55,z*38);
 const base={dark:[.115,.080,.058],russet:[.22,.105,.043],grizzled:[.19,.17,.145]}[variant],tip=variant==="grizzled"?[.40,.37,.30]:[.30,.21,.135];
 let color=mix(base,tip,cl((bristle-.48)*1.45)*(.45+.55*coarse));color=color.map(v=>v*(.72+.4*coarse+.14*fine));color=mix(color,[.028,.022,.017],crest*.75+leg*.27);
 const cheek=face*g(z-.65,y-.49,.13,.10)*sm(.07,.12,ax),eyeD=Math.hypot((z-.645)/.023,(y-.638)/.016),eye=(1-sm(.85,1.18,eyeD))*sm(.10,.125,ax),lid=(1-sm(1,1.5,eyeD))*sm(.09,.12,ax);
 color=mix(color,[.22,.15,.10],cheek*.35);color=mix(color,[.023,.014,.01],lid);color=mix(color,[.016,.009,.005],eye);
 const nose=sm(.87,.925,z),nostril=nose*g(ax-.035,y-.435,.018,.015),mouth=face*g(y-(.414+(z-.84)*.22),z-.80,.004,.09)*sm(.04,.08,ax),ear=sm(.78,.86,y)*sm(.11,.17,ax)*sm(.40,.48,z);
 color=mix(color,[.20,.137,.12],Math.max(nose,ear*.5));color=mix(color,[.018,.012,.01],Math.max(nostril*.95,mouth*.8));
 const hoof=1-sm(.045,.085,y);color=mix(color,[.055,.041,.029],hoof);
 return {color:color.map(cl),roughness:cl(.84+.14*(bristle-.5)-eye*.54-nose*.35-hoof*.18),height:(bristle-.5)*(.00115+crest*.00065)*(1-Math.max(nose,eye,hoof))+(fine-.5)*.00028,crest,nose,eye};
}

// M3z isolated two-layer eyelid shell proxy from hero landmarks and measured eye radius. Not an anatomical or integrated asset.
export function lidShell(eye,pivot,landmarks,{blink=0,upperShare=.78,thickness=.00065,clearance=.00065,gap=.00012,columns=24,rows=6,band=.004,radiusScale=.84}={}){
 if(![blink,upperShare,thickness,clearance,gap,band,radiusScale].every(Number.isFinite)||blink<0||blink>1||upperShare<=0||upperShare>=1||thickness<=0||clearance<=0||gap<=0||band<=0||radiusScale<=0||!Number.isInteger(columns)||columns<4||!Number.isInteger(rows)||rows<2)throw Error('invalid shell settings');
 const abs=Math.abs,side=Math.sign(pivot[0]),pairs=landmarks.map(([u,l])=>({x:(abs(u[0])+abs(l[0]))/2,u:u[1],l:l[1]})).sort((a,b)=>a.x-b.x);
 const sample=x=>{let i=0;while(i<pairs.length-2&&x>pairs[i+1].x)i++;const a=pairs[i],b=pairs[i+1],t=Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x)));return [a.u+(b.u-a.u)*t,a.l+(b.l-a.l)*t]};
 const radius=radiusScale*Math.max(...Array.from({length:eye.p.length/3},(_,i)=>Math.hypot(...eye.p.slice(3*i,3*i+3).map((v,j)=>v-pivot[j]))));
 const build=upper=>{const p=[],ix=[],n=(columns+1)*(rows+1),at=(i,j)=>i*(rows+1)+j;
 for(let layer=0;layer<2;layer++)for(let i=0;i<=columns;i++){const x=pairs[0].x+(pairs.at(-1).x-pairs[0].x)*i/columns,[u,l]=sample(x),travel=Math.max(0,u-l-gap),rim=upper?u-blink*upperShare*travel:l+blink*(1-upperShare)*travel,anchor=upper?u+band:l-band;for(let j=0;j<=rows;j++){const y=rim+(anchor-rim)*j/rows,X=side*x,depth=pivot[2]+Math.sqrt(Math.max(0,radius**2-(X-pivot[0])**2-(y-pivot[1])**2))+clearance+layer*thickness;p.push(X,y,depth);}}
 const quad=(a,b,c,d,rev)=>{if(rev)ix.push(a,c,b,a,d,c);else ix.push(a,b,c,a,c,d);};
 const rev=side*(upper?1:-1)<0;
 for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);quad(a,b,c,d,!rev);quad(n+a,n+b,n+c,n+d,rev);}
 const loop=[];for(let i=0;i<=columns;i++)loop.push(at(i,0));for(let j=1;j<=rows;j++)loop.push(at(columns,j));for(let i=columns-1;i>=0;i--)loop.push(at(i,rows));for(let j=rows-1;j>0;j--)loop.push(at(0,j));for(let i=0;i<loop.length;i++){const a=loop[i],b=loop[(i+1)%loop.length];quad(a,b,b+n,a+n,rev);}
 return {p,ix,d:[],layerSize:n};};
 return {upper:build(true),lower:build(false),radius,pivot,blink,thickness,gap};
}

// M4d: localized outer-lower-corner lift and late-blink gap reduction.
// Pinned bilateral M4c exterior grid; order is negative-X then positive-X.
export function cornerLift(x,baseCount,{lift=.003,columns=24,rows=6,width=5,closure=.000059,weights=[0,0,0]}={}){
 if(![lift,width,closure].every(Number.isFinite)||lift<0||width<=0||closure<0||weights.length!==3||weights.some(w=>!Number.isFinite(w)||w<0||w>1))throw Error('invalid corner correction');
 const p=x.p.slice(),n=(columns+1)*(rows+1);if(p.length!==3*(baseCount+4*n))throw Error('unexpected exterior grid');
 for(let s=0;s<2;s++)for(let k=0;k<2;k++)for(let i=0;i<=columns;i++)for(let j=0;j<=rows;j++){
  const id=baseCount+(s*2+k)*n+i*(rows+1)+j,t=Math.max(0,1-(columns-i)/width),v=t*t;
  if(k===1)p[id*3+2]+=lift*v;
  const w=weights[s===0?1:0],c=Math.pow(w,8);
  p[id*3+1]+=(k===0?-1:1)*closure*c*(1-j/rows)**2;
 }
 return {...x,p};
}

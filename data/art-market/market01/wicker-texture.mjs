// Periodic original wicker relief approximation, not a high-poly projection bake.
function wickerTexture(){
  const W=256,H=128,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),tau=2*Math.PI,fract=x=>x-Math.floor(x);
  function surface(u,v){
    // periodic 20 stakes × 12 courses; alternate over/under at every intersection.
    const x=fract(u)*20,y=fract(v)*12,col=Math.floor(x+.5),row=Math.floor(y+.5);
    const dx=Math.abs(x-col),dy=Math.abs(y-row),parity=((col+row)%2+2)%2;
    const stake=Math.sqrt(Math.max(0,1-(dx/.15)**2)),course=Math.sqrt(Math.max(0,1-(dy/.43)**2));
    const over=.12*Math.cos(Math.PI*x)*Math.cos(Math.PI*y);
    const a=stake*(.43+(parity===0?.26:0)),b=course*(.43+(parity===1?.26:0));
    const height=Math.max(a,b)+over*.25,visible=Math.max(stake,course),isStake=a>b;
    const grain=isStake?Math.sin(tau*(u*180+Math.sin(tau*v*3)*.7)):Math.sin(tau*(v*91+Math.sin(tau*u*4)*.8));
    const variation=.055*Math.sin(tau*(u*7+v*5))+.035*Math.cos(tau*(u*13-v*11));
    const value=cl(.18+.71*visible+.10*height+.035*grain*visible+variation*visible);
    return {height,value,rough:cl(.86+.09*(1-visible)+.025*grain),stake:isStake};
  }
  const maps={baseColor:[],normal:[],roughness:[]},n8=x=>Math.round(255*cl(x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
  let min=1,max=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let u=(x+.5)/W,v=(y+.5)/H,s=surface(u,v),dx=(surface(u+1/W,v).height-surface(u-1/W,v).height)*.74,dy=(surface(u,v+1/H).height-surface(u,v-1/H).height)*.74,l=Math.hypot(dx,dy,1);
    let tint=s.stake?[.98,.95,.89]:[1,.98,.94];
    maps.baseColor.push(...tint.map(k=>n8(srgb(s.value*k))));
    maps.normal.push(n8(.5-.5*dx/l),n8(.5-.5*dy/l),n8(.5+.5/l));
    maps.roughness.push(255,n8(s.rough),0);
    min=Math.min(min,s.value);max=Math.max(max,s.value);
  }
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",be=x=>[x>>>24,x>>>16&255,x>>>8&255,x&255];
  function b64(a){let o="";for(let i=0;i<a.length;i+=3){let n=a[i]<<16|(a[i+1]||0)<<8|(a[i+2]||0);o+=alphabet[n>>18&63]+alphabet[n>>12&63]+(i+1<a.length?alphabet[n>>6&63]:"=")+(i+2<a.length?alphabet[n&63]:"=")}return o}
  function crc(a){let c=0xffffffff;for(let b of a){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
  function chunk(name,data){let a=Array.from(name,c=>c.charCodeAt(0)).concat(data);return [...be(data.length),...a,...be(crc(a))]}
  function png(a){let raw=[];for(let y=0;y<H;y++)raw.push(0,...a.slice(y*W*3,(y+1)*W*3));let z=[0x78,1],s1=1,s2=0;for(let i=0;i<raw.length;i+=32768){let b=raw.slice(i,i+32768),n=b.length;z.push(i+n===raw.length?1:0,n&255,n>>8,~n&255,~n>>8&255,...b);for(let x of b){s1=(s1+x)%65521;s2=(s2+s1)%65521}}z.push(...be((s2<<16|s1)>>>0));return [137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(W),...be(H),8,2,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])]}
  let images=[],stats=[];
  for(let [name,a] of Object.entries(maps)){let b=png(a);images.push({name,uri:"data:image/png;base64,"+b64(b)});stats.push({name,bytes:b.length,crc32:crc(b)})}
  // Compare the analytic field across a full period, not opposite texel centers.
  for(let i=0;i<64;i++){let q=i/64;for(let key of ["value","height","rough"]){if(Math.abs(surface(0,q)[key]-surface(1,q)[key])>1e-9||Math.abs(surface(q,0)[key]-surface(q,1)[key])>1e-9)throw Error("periodicity")}}
  return {images,stats,width:W,height:H,valueRange:[min,max]};
}
export {wickerTexture};

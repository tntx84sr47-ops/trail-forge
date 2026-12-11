// Original MARKET-01 procedural texture atlas. No external inputs.
function marketAtlas(kind="potato"){
  const W=128,H=64,S=64,pi=Math.PI,cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
  const hash=(x,y,s)=>{let n=Math.imul(x+101,374761393)^Math.imul(y+193,668265263)^Math.imul(s+17,1442695041);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
  function noise(x,y,s){let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v)}
  function sample(tile,u,v){
    // Repeat neither across atlas tiles nor across wood plank UV edges.
    const f=noise(u*5,v*8,3),g=noise(u*19,v*21,7);
    if(tile===0){
      const knot=Math.exp(-((u-.68)**2*110+(v-.37)**2*32));
      const grain=.5+.5*Math.sin(2*pi*(v*20+.7*noise(u*3,v*5,9)+knot*.8));
      const pore=Math.pow(.5+.5*Math.sin(2*pi*(v*39+.35*noise(u*7,v*8,5))),8);
      const h=.52+.22*grain-.15*pore-.16*knot+.06*g;
      return {h,albedo:[cl(.90+.10*f-.19*pore-.14*knot),cl(.86+.12*f-.18*pore-.13*knot),cl(.80+.14*f-.17*pore-.12*knot)],rough:cl(.79+.13*pore+.045*g)};
    }
    if(kind==="apple"||kind==="pear"){
      const pear=kind==="pear",spot=Math.pow(noise(u*31,v*29,37),pear?4:6),mottle=noise(u*7,v*8,41),fine=noise(u*49,v*45,53);
      const strength=pear?.17:.09,base=cl(.96-.075*mottle-strength*spot+.025*fine);
      return {h:.55-.075*spot+.026*fine,albedo:[base,cl(base-.018*spot),cl(base-.037*spot)],rough:cl((pear?.58:.40)+.16*spot+.08*mottle)};
    }
    if(["cabbage","carrot","onion"].includes(kind)){
      const stripe=.5+.5*Math.sin(2*pi*(u*(kind==="onion"?17:9)+.24*noise(u*5,v*8,91))),fleck=Math.pow(noise(u*39,v*37,13),5),mottle=noise(u*8,v*11,21);
      const vein=kind==="cabbage"?Math.pow(.5+.5*Math.sin(2*pi*(u*8+v*2+.16*noise(u*6,v*9,7))),9):stripe;
      const base=cl(.92-.075*mottle-.09*fleck-.045*vein);
      return {h:.52+.08*vein-.055*fleck+.02*g,albedo:[base,cl(base-.015*fleck),cl(base-.03*fleck)],rough:cl((kind==="onion"?.58:.73)+.12*mottle)};
    }
    if(kind==="stall"){
      const tau=2*pi,warp=.5+.5*Math.sin(tau*(u*19+.08*Math.sin(v*tau*3))),weft=.5+.5*Math.sin(tau*(v*19+.07*Math.sin(u*tau*4)));
      const thread=Math.max(warp,weft),wear=noise(u*6,v*5,73),stain=Math.pow(noise(u*9,v*7,31),3),hem=Math.exp(-Math.pow((v-.025)*50,2))+Math.exp(-Math.pow((v-.975)*50,2));
      const value=cl(.83+.10*thread+.07*wear-.13*stain-.12*hem);
      return {h:.48+.10*thread+.08*hem+.025*g,albedo:[value,cl(value-.025*stain),cl(value-.05*stain)],rough:cl(.83+.10*wear)};
    }
    let eye=0;
    for(const [x,y,r] of [[.18,.25,.052],[.72,.19,.044],[.42,.63,.06],[.84,.77,.04],[.12,.88,.028]]){
      const dx=Math.min(Math.abs(u-x),1-Math.abs(u-x)),dy=v-y;eye=Math.max(eye,Math.exp(-(dx*dx+dy*dy)/(r*r)));
    }
    const freckle=Math.pow(noise(u*42,v*33,13),6),soil=Math.pow(f,3);
    return {h:.60-.30*eye-.13*freckle+.06*g,albedo:[cl(.91-.39*eye-.18*soil-.17*freckle),cl(.88-.43*eye-.22*soil-.18*freckle),cl(.81-.44*eye-.25*soil-.18*freckle)],rough:cl(.71+.21*soil+.13*eye)};
  }
  const maps={baseColor:[],normal:[],orm:[]},n8=x=>Math.round(255*cl(x)),srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const tile=x>=S?1:0;
    // Four-pixel replicated edge gutters around 56x56 usable texels.
    const u=cl((x%S-4)/55),v=cl((y-4)/55),q=sample(tile,u,v),eps=1/55;
    const dx=(sample(tile,cl(u+eps),v).h-sample(tile,cl(u-eps),v).h)*.65;
    const dy=(sample(tile,u,cl(v+eps)).h-sample(tile,u,cl(v-eps)).h)*.65;
    const n=[-dx,-dy,1],l=Math.hypot(...n);
    maps.baseColor.push(...q.albedo.map(z=>n8(srgb(z))));
    maps.normal.push(...n.map(z=>n8(z/l*.5+.5)));
    maps.orm.push(255,n8(q.rough),0);
  }
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function b64(bytes){let out="";for(let i=0;i<bytes.length;i+=3){const n=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);out+=alphabet[n>>18&63]+alphabet[n>>12&63]+(i+1<bytes.length?alphabet[n>>6&63]:"=")+(i+2<bytes.length?alphabet[n&63]:"=")}return out}
  const be=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
  function crc(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
  function chunk(name,data){let type=Array.from(name,c=>c.charCodeAt(0)),all=type.concat(data);return [...be(data.length),...all,...be(crc(all))]}
  function png(rgb){let raw=[];for(let y=0;y<H;y++)raw.push(0,...rgb.slice(y*W*3,(y+1)*W*3));let z=[0x78,0x01],a=1,b=0;for(let i=0;i<raw.length;i+=65535){let p=raw.slice(i,i+65535),n=p.length;z.push(i+n===raw.length?1:0,n&255,n>>8,(~n)&255,(~n)>>8&255,...p);for(const q of p){a=(a+q)%65521;b=(b+a)%65521}}z.push(...be((b<<16|a)>>>0));return [137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(W),...be(H),8,2,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])]}
  const images=Object.entries(maps).map(([name,raw])=>({name,uri:"data:image/png;base64,"+b64(png(raw))}));
  const stats=Object.entries(maps).map(([name,raw])=>({name,pixels:raw.length/3,min:raw.reduce((a,b)=>Math.min(a,b),255),max:raw.reduce((a,b)=>Math.max(a,b),0),pngBytes:png(raw).length}));
  return {images,stats,width:W,height:H};
}
export {marketAtlas};

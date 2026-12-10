/** Offline atlas mip diagnostic: box mip + bilinear sample provenance.
 * Reports fraction of foreign tile contributions, not a GPU/native rendering test.
 */
import {paddingAtlasLayout} from './m34-m36-padding-atlas.mjs';
export function auditPaddingMips(size=512){
 const {tile,gutter,interior}=paddingAtlasLayout(size),levels=[];
 // Independent per-tile indicator texture, averaged through an ordinary box mip chain.
 for(let level=0,n=size;n>=1;level++,n>>=1){
  const scale=2**level;let worst=0,mean=0,count=0;
  const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   const startX=col*tile,startY=row*tile;
   const coverage=(x,y)=>{x=Math.max(0,Math.min(n-1,x));y=Math.max(0,Math.min(n-1,y));return overlap(x*scale,(x+1)*scale,startX,startX+tile)*overlap(y*scale,(y+1)*scale,startY,startY+tile)/(scale*scale);};
   for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
    const u=(startX+gutter+.5+i/8*(interior-1))/scale-.5,v=(startY+gutter+.5+j/8*(interior-1))/scale-.5;
    const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y;
    const own=(1-a)*(1-b)*coverage(x,y)+a*(1-b)*coverage(x+1,y)+(1-a)*b*coverage(x,y+1)+a*b*coverage(x+1,y+1);
    const foreign=1-own;worst=Math.max(worst,foreign);mean+=foreign;count++;
   }
  }
  levels.push({level,size:n,maxForeign:worst,meanForeign:mean/count,samples:count});
 }
 return {size,levels,maxSafeIntegerLod:levels.filter(x=>x.maxForeign<1e-12).at(-1)?.level??-1};
}

/** Mesh submission count from geometry ranges; no dependency on Three in unit tests. */
export function triangleRangeCount(count:number,start:number,length:number,instances:number,groups?:readonly {start:number;count:number;visible:boolean}[]):number{
 const a=Math.max(0,start),b=Math.min(count,a+length);
 const tris=(x:number,y:number)=>Math.floor(Math.max(0,Math.min(b,y)-Math.max(a,x))/3)*instances;
 return groups?groups.reduce((sum,g)=>sum+(g.visible?tris(g.start,g.start+g.count):0),0):tris(0,count);
}

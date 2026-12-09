/** Project pattern coordinates onto the actual front of the rest garment.
 * Return triangle barycentric weights; never guess an unavailable surface. */
export function frontBinding(x,y,positions,indices){
 let best=null,zBest=-Infinity;
 for(let i=0;i<indices.length;i+=3){
  const ids=indices.slice(i,i+3),a=ids[0]*3,b=ids[1]*3,c=ids[2]*3;
  const ax=positions[a],ay=positions[a+1],bx=positions[b],by=positions[b+1],cx=positions[c],cy=positions[c+1];
  const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-12)continue;
  const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,w=1-u-v;
  if(Math.min(u,v,w)<-1e-7)continue;
  const z=u*positions[a+2]+v*positions[b+2]+w*positions[c+2];
  if(z>zBest){best={ids,weights:[u,v,w]};zBest=z;}
 }
 return best;
}
export function shirtPattern(){
 const points=[],indices=[];
 const vertex=(x,y,offset,tone)=>{points.push({x,y,offset,tone});return points.length-1;};
 function strip(x0,x1,y0,y1,rows,offset,tone){
  const start=points.length;
  for(let i=0;i<=rows;i++){const y=y0+(y1-y0)*i/rows;vertex(x0,y,offset,tone);vertex(x1,y,offset,tone);if(i<rows){const k=start+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}}
 }
 strip(-.023,.023,.16,.565,42,.0022,'cloth');
 for(const s of [-1,1]){
  const x=s*.019;
  strip(x-.0018,x+.0018,.168,.558,40,.003,'edge');
  for(let i=0;i<38;i++){const y=.174+i*.010;strip(x-.0006,x+.0006,y,y+.004,1,.0038,'thread');}
 }
 for(const y of [.235,.315,.395,.475,.545]){
  const center=vertex(0,y,.008,'button'),start=points.length;
  for(let i=0;i<16;i++){const a=i*Math.PI/8;vertex(.0075*Math.cos(a),y+.0075*Math.sin(a),.0045,'button');}
  for(let i=0;i<16;i++)indices.push(center,start+i,start+(i+1)%16);
 }
 return {points,indices};
}

/** Project pattern coordinates onto the actual front of the rest garment.
 * Return triangle barycentric weights; never guess an unavailable surface. */
export function frontBinding(x,y,positions,indices,angle=0){
 let best=null,zBest=-Infinity;const ca=Math.cos(angle),sa=Math.sin(angle),tx=i=>positions[i]*ca-positions[i+2]*sa,rz=i=>positions[i]*sa+positions[i+2]*ca;
 for(let i=0;i<indices.length;i+=3){
  const ids=indices.slice(i,i+3),a=ids[0]*3,b=ids[1]*3,c=ids[2]*3;
  const ax=tx(a),ay=positions[a+1],bx=tx(b),by=positions[b+1],cx=tx(c),cy=positions[c+1];
  const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-12)continue;
  const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,w=1-u-v;
  if(Math.min(u,v,w)<-1e-7)continue;
  const z=u*rz(a)+v*rz(b)+w*rz(c);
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
 // Stand collar follows all radial directions, with an opening at centre front.
 const start=points.length,segments=48,rows=[[.596,.002,'edge'],[.603,.004,'cloth'],[.632,.004,'cloth'],[.640,.002,'edge']];
 for(let i=0;i<rows.length;i++){const [y,offset,tone]=rows[i];for(let j=0;j<=segments;j++){const angle=.24+(Math.PI*2-.48)*j/segments;points.push({x:0,y,offset,tone,angle});if(i<rows.length-1&&j<segments){const k=start+i*(segments+1)+j;indices.push(k,k+segments+1,k+1,k+1,k+segments+1,k+segments+2);}}}
 return {points,indices};
}

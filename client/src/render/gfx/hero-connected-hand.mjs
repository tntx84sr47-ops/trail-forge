/** Connected hand pilot with shared palm/digit boundaries.
 * Uses existing 16 joint pivots and no external assets. Wrist remains closed. */
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
export function handDigits(side){return [
 {x:-.025*side,z:0,y:-.052,length:.064,width:.010,thumb:false},
 {x:-.008*side,z:0,y:-.058,length:.071,width:.010,thumb:false},
 {x:.010*side,z:0,y:-.057,length:.066,width:.0095,thumb:false},
 {x:.026*side,z:-.001,y:-.050,length:.052,width:.0085,thumb:false},
 {x:-.033*side,z:.013,y:-.022,length:.048,width:.014,thumb:true}
];}
// Offline diagonal choices from the 42 grip/speed training poses; no runtime fitting.
const diagonalFlips={near:new Set([286,290,293,294,299,300,301,302,307,308,311,312,313,314,317,318,320,322,324,343,344,345,346,349,350,355,356,382,384,385,386,389,390,395,396,397,398,403,404,406,408,409,410,413,414,419,420,439,440,441,442,445,446,451,452,478,479,480,481,482,485,486,489,491,492,493,494,497,499,500,503,505,506,509,510,513,515,516,535,536,537,538,541,542,547,548,576,577,578,581,582,587,588,589,590,595,596,599,600,601,602,605,607,609,610,631,632,633,634,637,638,643,644,669,671,675,677,678,682,683,684,685,686,687,690,691,692,695,696,698,699,706,707,727,728,729,730,736,737,738,739]),mid:new Set([286,291,293,294,296,298,301,302,304,306,319,320,321,322,325,326,331,332,342,345,347,348,349,350,353,354,357,358,361,362,375,376,377,378,381,382,387,388,397,398,401,403,404,405,406,409,410,413,414,417,418,431,432,433,434,437,438,443,444,453,454,456,459,460,461,462,465,466,469,470,473,474,487,488,489,490,493,494,499,500,509,511,514,515,518,519,522,523,524,526,530,531,543,544,545,546,552,553,554,555])};
export function connectedHand(side=1,detail='near'){
 const digits=handDigits(1),positions=[],indices=[],uv=[],skinIndices=[],skinWeights=[],owners=[];
 const add=(p,digit=-1,weights=[[0,1]])=>{const id=positions.length/3;positions.push(...p);uv.push((p[0]+.06)/.12,(p[1]+.14)/.17);owners.push(digit);
 const pairs=weights.filter(a=>a[1]>0).sort((a,b)=>b[1]-a[1]);for(let i=0;i<4;i++){skinIndices.push(pairs[i]?.[0]??0);skinWeights.push(pairs[i]?.[1]??0);}return id;};
 const tri=(a,b,c)=>{if(a!==b&&b!==c&&a!==c)indices.push(a,b,c);};
 let quadIndex=0;const quad=(a,b,c,d)=>{if(diagonalFlips[detail].has(quadIndex++)){tri(a,b,d);tri(b,c,d);}else{tri(a,b,c);tri(a,c,d);}};
 const rows=8,cols=16,front=[],back=[];
 const boundaries=[-.036,-.0165,.001,.018,.035];
 for(let j=0;j<=rows;j++){
  const t=j/rows,y0=.018-.072*t,w=.026+.010*Math.sin(t*Math.PI*.5);
  for(let i=0;i<=cols;i++){
   const k=Math.min(3,Math.floor(i/4)),u=(i-k*4)/4,base=boundaries[k]*(1-u)+boundaries[k+1]*u,x=base*w/.036;
   const d=digits[k],web=Math.sin(Math.PI*u),y=y0+(d.y+.054)*t**4-.005*web*t**5;
   const depth=(.023-.010*t)*(1-.30*Math.abs(base/.036)**2),tipDepth=.010*web;
   const z=depth*(1-t**5)+tipDepth*t**5;
   const shared=j===rows&&i%4===0;
   const a=add([x,y,z]);front.push(a);back.push(shared?a:add([x,y,-z]));
  }
 }
 const get=(a,j,i)=>a[j*(cols+1)+i];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  quad(get(front,j,i),get(front,j+1,i),get(front,j+1,i+1),get(front,j,i+1));
  quad(get(back,j,i),get(back,j,i+1),get(back,j+1,i+1),get(back,j+1,i));
 }
 for(let j=0;j<rows;j++){
  quad(get(front,j,cols),get(front,j+1,cols),get(back,j+1,cols),get(back,j,cols));
  if(j<2||j>=5)quad(get(front,j,0),get(back,j,0),get(back,j+1,0),get(front,j+1,0));
 }
 for(let i=0;i<cols;i++)quad(get(front,0,i),get(front,0,i+1),get(back,0,i+1),get(back,0,i));
 const point=id=>positions.slice(id*3,id*3+3);
 const blendDigit=(k,t)=>{const base=1+3*k;if(t<.55)return [[0,1-smooth(t/.55)],[base,smooth(t/.55)]];
 if(t<1.25){const w=smooth((t-.75)/.5);return [[base,1-w],[base+1,w]];}
 const w=smooth((t-1.75)/.5);return [[base+1,1-w],[base+2,w]];};
 for(let k=0;k<5;k++){
  const d=digits[k],loop=[];
  if(k<4){for(let j=0;j<=4;j++)loop.push(get(front,rows,k*4+j));for(let j=3;j>=1;j--)loop.push(get(back,rows,k*4+j));}
  else {for(let j=2;j<=5;j++)loop.push(get(front,j,0));for(let j=5;j>=2;j--)loop.push(get(back,j,0));}
  const n=loop.length,steps=detail==='near'?12:7;
  let prev=loop;
  // Finger loops start at negative X, through positive Z, to positive X.
  // Thumb starts on palm side and transitions to a slightly splayed digit.
  for(let j=1;j<=steps;j++){
   const t=j/steps,ring=[],f=smooth(t/.35),r=d.width*(k===4?1:.86)*(.98-.22*t)*Math.sqrt(Math.max(.08,1-(Math.max(0,t-.82)/.22)**2)),y=d.y-d.length*t;
   for(let i=0;i<n;i++){
    const a=(k===4?Math.PI*.75:Math.PI)-i*2*Math.PI/n,p=point(loop[i]),cx=d.x-(k===4?.016*Math.sin(t*Math.PI*.5):0),cz=d.z+(k===4?.003*Math.sin(t*Math.PI):0);
    const q=[cx+r*Math.cos(a),y,cz+r*.85*Math.sin(a)];
    const p2=p.map((v,h)=>v*(1-f)+q[h]*f);
    // Make transition progress longitudinally even at low t.
    const u=Math.min(1,t*2.2);p2[1]=k<4?Math.min(p[1]*(1-u)+y*u,p[1]-.04*t):p[1]*(1-u)+y*u;
    ring.push(add(p2,k,blendDigit(k,t*3)));
   }
   for(let i=0;i<n;i++){const h=(i+1)%n;quad(prev[i],prev[h],ring[h],ring[i]);}
   prev=ring;
  }
  const p=prev.reduce((a,id)=>a.map((v,i)=>v+positions[id*3+i]/n),[0,0,0]);p[1]-=.0015;
  const tip=add(p,k,[[1+k*3+2,1]]);for(let i=0;i<n;i++)tri(prev[i],prev[(i+1)%n],tip);
 }
 // Enforce consistent winding from actual shared topology, then outward volume.
 const edges=new Map(),adj=Array.from({length:indices.length/3},()=>[]);
 for(let t=0;t<indices.length/3;t++)for(let j=0;j<3;j++){
  const a=indices[t*3+j],b=indices[t*3+(j+1)%3],key=a<b?a+':'+b:b+':'+a,list=edges.get(key)??[];list.push([t,a<b?1:-1]);edges.set(key,list);
 }
 if([...edges.values()].some(l=>l.length!==2))throw Error('hand topology not closed');
 for(const [[a,s],[b,t]] of edges.values()){adj[a].push([b,s===t?1:0]);adj[b].push([a,s===t?1:0]);}
 const flips=new Int8Array(adj.length).fill(-1),queue=[0];flips[0]=0;for(let i=0;i<queue.length;i++)for(const [j,f] of adj[queue[i]]){const v=flips[queue[i]]^f;if(flips[j]<0){flips[j]=v;queue.push(j);}else if(flips[j]!==v)throw Error('nonorientable hand');}
 if(queue.length!==adj.length)throw Error('disconnected hand');
 for(let i=0;i<flips.length;i++)if(flips[i])[indices[i*3+1],indices[i*3+2]]=[indices[i*3+2],indices[i*3+1]];
 let volume=0;for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3).map(point);volume+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);}
 if(volume<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 if(side<0){for(let i=0;i<positions.length;i+=3)positions[i]*=-1;for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];}
 return {positions,indices,uv,skinIndices,skinWeights,owners};
}

// M3.5 v4 original metric ground inclusions; deterministic offline authoring, no external scans.
export function enrichGround(id,maps,meters,wetness=0,seed=42){
 const n=maps.size;
 if(!Number.isInteger(n)||n<32||n>1024||(n&(n-1))||!Number.isFinite(meters)||meters<=0||!Number.isFinite(wetness)||wetness<0||wetness>1||!Number.isSafeInteger(seed))throw Error("invalid ground detail");
 for(const k of ["albedo","normal","orm"])if(maps[k]?.length!==n*n*4)throw Error("invalid "+k);
 const kinds={forest_loam:[["leaf",38,.035,.095],["twig",13,.035,.13],["chip",45,.008,.027]],trail_clay:[["chip",65,.007,.027],["twig",5,.025,.075]],river_gravel:[["pebble",65,.012,.045]],coastal_sand:[["shell",25,.011,.032],["chip",35,.004,.012]],limestone_outcrop:[["pit",95,.006,.032],["chip",30,.008,.022]],mossy_stone:[["moss",130,.012,.045],["pit",25,.009,.023]]};
 if(!Object.hasOwn(kinds,id))throw Error("unknown ground");
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);},wrap=x=>((x%n)+n)%n,lin=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055,byte=x=>Math.round(255*clamp(x));
 const albedo=maps.albedo.slice(),normal=maps.normal.slice(),orm=maps.orm.slice(),height=new Float32Array(n*n),coverage=new Float32Array(n*n);
 let state=(seed^0x32a5f891^Object.keys(kinds).indexOf(id)*0x19aa3d7)>>>0;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const palettes={leaf:[[139,89,42],[115,69,37],[154,115,62]],twig:[[91,64,40],[126,94,58]],chip:[[142,123,96],[99,84,66]],pebble:[[144,139,128],[100,111,114],[176,157,132]],shell:[[208,188,155],[231,218,189],[163,138,106]],pit:[[72,69,61]],moss:[[82,101,41],[117,128,55],[50,76,32]]};
 const stamps=[];
 for(const [kind,count,min,max] of kinds[id])for(let i=0;i<count;i++){
  const length=min+(max-min)*rand(),aspect=kind==="twig"?.09:kind==="leaf"?.37:kind==="shell"?.72:.65+.25*rand(),cx=rand()*n,cy=rand()*n,ang=rand()*Math.PI*2,col=palettes[kind][Math.floor(rand()*palettes[kind].length)],phase=rand()*6.283;
  stamps.push({kind,cx,cy,length,aspect,ang,col,phase});
 }
 for(const st of stamps){
  const {kind,cx,cy,length,aspect,ang,col,phase}=st,rx=length*n/(2*meters),ry=rx*aspect,co=Math.cos(ang),si=Math.sin(ang);
  // Skip subpixel stamps instead of amplifying them to false physical size.
  if(ry<.45||rx<.8)continue;
  const bound=Math.ceil(rx+2);
  for(let Y=Math.floor(cy)-bound;Y<=Math.floor(cy)+bound;Y++)for(let X=Math.floor(cx)-bound;X<=Math.floor(cx)+bound;X++){
   const dx=X-cx,dy=Y-cy,u=(co*dx+si*dy)/rx,v=(-si*dx+co*dy)/ry,abs=Math.abs(u);
   let d=Math.hypot(u,v),relief=0,detail=1,rough=.8;
   if(kind==="leaf"){d=Math.max(abs,Math.abs(v)/(Math.max(.10,Math.sin(Math.PI*(u+1)/2))));const vein=Math.exp(-Math.abs(v)*14),side=Math.exp(-Math.abs(Math.sin((u+Math.abs(v)*.50)*27+phase))*9)*.3;relief=.0019*(1-clamp(d))+.00065*vein;detail=.82+.20*vein+.15*side;rough=.81;}
   else if(kind==="twig"){d=Math.max(abs,Math.abs(v));relief=.0028*Math.sqrt(Math.max(0,1-v*v));detail=.85+.14*Math.cos(v*6+phase);rough=.85;}
   else if(kind==="pebble"||kind==="chip"){d=Math.hypot(u,v)*(1+.12*Math.sin(Math.atan2(v,u)*5+phase));relief=(kind==="pebble"?.0055:.0017)*Math.sqrt(Math.max(0,1-d*d));detail=.89+.11*Math.cos(u*3+phase);rough=.76;}
   else if(kind==="shell"){d=Math.hypot(u,v);const ridges=.5+.5*Math.cos(Math.atan2(v,u)*13+phase);relief=.0025*Math.max(0,1-d)*(.65+.35*ridges);detail=.82+.20*ridges;rough=.72;}
   else if(kind==="pit"){relief=-.0025*(1-clamp(d))**2;detail=.9;rough=.92;}
   else{d*=1+.22*Math.sin(u*7+phase)*Math.cos(v*8);relief=.0022*Math.max(0,1-d)*(.70+.30*Math.sin(u*13+v*11+phase)**2);detail=.82+.20*Math.sin(u*12+v*7+phase)**2;rough=.95;}
   const aa=Math.min(.5,1/Math.max(1,ry)),alpha=smooth((1-d)/aa)*(kind==="pit"?.52:kind==="moss"?.73:.88);
   if(alpha<=0)continue;
   const p=wrap(Y)*n+wrap(X),j=p*4;
   coverage[p]=Math.max(coverage[p],alpha);height[p]+=relief*alpha;
   for(let c=0;c<3;c++){const target=lin(col[c]/255)*detail*(1-.23*wetness);albedo[j+c]=byte(srgb(lin(albedo[j+c]/255)*(1-alpha)+target*alpha));}
   orm[j]=byte(orm[j]/255*(1-.10*alpha));orm[j+1]=byte((orm[j+1]/255)*(1-alpha)+clamp(rough-.18*wetness)*alpha);
  }
 }
 const at=(x,y)=>height[wrap(y)*n+wrap(x)],scale=n/(2*meters);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const j=(y*n+x)*4,nx=normal[j]/127.5-1,ny=normal[j+1]/127.5-1,nz=Math.max(.05,normal[j+2]/127.5-1);let sx=nx/nz-(at(x+1,y)-at(x-1,y))*scale,sy=ny/nz-(at(x,y+1)-at(x,y-1))*scale;const l=Math.hypot(sx,sy,1);normal[j]=byte(.5+.5*sx/l);normal[j+1]=byte(.5+.5*sy/l);normal[j+2]=byte(.5+.5/l);}
 return {size:n,albedo,normal,orm,coverage};
}

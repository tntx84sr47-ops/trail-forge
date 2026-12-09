// M4e: interior rim return strip. Not a closed anatomical lining.
export function addRimLining(mesh,baseCount,{columns=24,rows=6,depth=.00065,returnY=.0001}={}){
 if(!Number.isInteger(baseCount)||baseCount<0||!Number.isInteger(columns)||columns<2||!Number.isInteger(rows)||rows<1||!Number.isFinite(depth)||depth<=0||!Number.isFinite(returnY)||returnY<0)throw Error('invalid lining settings');
 const p=mesh.p.slice(),ix=mesh.ix.slice(),n=(columns+1)*(rows+1),edges=new Map();
 if(p.length!==3*(baseCount+4*n))throw Error('unexpected M4c grid');
 for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){const a=ix[i+j],b=ix[i+(j+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);if(!edges.has(key))edges.set(key,[]);edges.get(key).push([a,b]);}
 const lining=[];
 for(let s=0;s<2;s++)for(let k=0;k<2;k++){const rim=Array.from({length:columns+1},(_,i)=>baseCount+(s*2+k)*n+i*(rows+1)),back=rim.map(i=>{const j=p.length/3;p.push(p[3*i],p[3*i+1]+(k===0?1:-1)*returnY,p[3*i+2]-depth);return j;});
 for(let j=0;j<columns;j++){const a=rim[j],b=rim[j+1],c=back[j],d=back[j+1],e=edges.get(Math.min(a,b)+':'+Math.max(a,b));if(e?.length!==1)throw Error('rim not boundary');if(e[0][0]===a)lining.push(b,a,c,b,c,d);else lining.push(a,b,d,a,d,c);}
 }
 return {...mesh,p,ix:[...ix,...lining],lining};
}

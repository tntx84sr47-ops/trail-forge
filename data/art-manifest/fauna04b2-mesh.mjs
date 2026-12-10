import {birdProfileB2} from "./fauna04b2-profiles.mjs";
import {buildBird04} from "./fauna04b-mesh.mjs";
import {motionMath} from "./fauna03-motion-ik.mjs";
export function buildBirdB2(kind,tier="near"){
 const d=birdProfileB2(kind),m=buildBird04(kind,tier,d);if(kind!=="peacock")return m;
 const near=tier==="near",count=near?9:7,M=motionMath(),{add,sub,cross,dot,len,mul}=M,fan=[],parent=m.bones.findIndex(b=>b.name==="tail"),head=m.bones.findIndex(b=>b.name==="head");
 function shell(name,centers,rx,ry,joint,color){
 const start=m.indices.length/3,base=m.positions.length/3,N=4,ids=[];
 const push=(p)=>{const i=m.positions.length/3;m.positions.push(...p);m.colors.push(...color);m.joints.push(joint,0,0,0);m.weights.push(1,0,0,0);m.normals.push(0,0,0);return i;};
 for(let j=0;j<centers.length;j++){const row=[];for(let k=0;k<N;k++){const a=k*Math.PI*2/N;row.push(push(add(centers[j],[Math.cos(a)*rx[j],Math.sin(a)*ry[j],0])));}ids.push(row);}
 for(let j=0;j<ids.length-1;j++)for(let k=0;k<N;k++){const n=(k+1)%N;m.indices.push(ids[j][k],ids[j][n],ids[j+1][n],ids[j][k],ids[j+1][n],ids[j+1][k]);}
 const c0=push(centers[0]),c1=push(centers.at(-1));for(let k=0;k<N;k++){const n=(k+1)%N;m.indices.push(c0,ids[0][n],ids[0][k],c1,ids.at(-1)[k],ids.at(-1)[n]);}
 const end=m.indices.length/3,pos=i=>m.positions.slice(i*3,i*3+3);let volume=0;for(let i=start;i<end;i++)volume+=dot(pos(m.indices[i*3]),cross(pos(m.indices[i*3+1]),pos(m.indices[i*3+2])));if(volume<0)for(let i=start;i<end;i++)[m.indices[i*3+1],m.indices[i*3+2]]=[m.indices[i*3+2],m.indices[i*3+1]];
 for(let i=start;i<end;i++){const [a,b,c]=m.indices.slice(i*3,i*3+3),n=cross(sub(pos(b),pos(a)),sub(pos(c),pos(a)));if(len(n)<1e-12)throw Error("degenerate shell");for(const id of [a,b,c])for(let k=0;k<3;k++)m.normals[id*3+k]+=n[k];}for(let i=base;i<m.positions.length/3;i++){const n=m.normals.slice(i*3,i*3+3),l=len(n);if(l===0)throw Error("shell normal");for(let k=0;k<3;k++)m.normals[i*3+k]/=l;}
 m.parts.push({name,start,count:end-start});
 }
 for(let i=0;i<count;i++){const u=i/(count-1)*2-1,root=[u*.064,.49+(.012*(1-Math.abs(u))),-.19-Math.abs(u)*.013],L=1.04-.20*Math.abs(u),w=.080+.014*(1-Math.abs(u)),joint=m.bones.length;m.bones.push({name:"train_"+i,parent,pos:root});const centers=[root,add(root,[0,-.018,-L*.76]),add(root,[0,-.027,-L])];shell("train_"+i,centers,[.011,w,.014],[.0028,.004,.0015],joint,[.07,.29,.15]);fan.push({joint,u,root,length:L,width:w,part:"train_"+i});}
 const h=m.bones[head].pos,root=add(h,[0,.036,-.011]),joint=m.bones.length;m.bones.push({name:"crest",parent:head,pos:root});shell("crest",[root,add(root,[0,.041,-.021]),add(root,[0,.082,-.038])],[.005,.023,.009],[.002,.007,.003],joint,[.045,.29,.24]);
 return {...m,fan,crestJoint:joint,componentPolicy:"closed seated body, wings, train and crest shells; train overlaps intentional"};
}

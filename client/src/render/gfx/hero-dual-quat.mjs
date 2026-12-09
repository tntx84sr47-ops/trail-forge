// Rigid dual-quaternion skinning math. Caller owns scratch arrays; no per-vertex allocation.
export function blendDualQuat(out, transforms, ids, weights, offset) {
 const ref=ids[offset]*8;let x=0,y=0,z=0,w=0,dx=0,dy=0,dz=0,dw=0;
 for(let k=0;k<4;k++){const i=(ids[offset+k]??0)*8,b=weights[offset+k]??0;if(b<=0)continue;
  const sign=transforms[ref]*transforms[i]+transforms[ref+1]*transforms[i+1]+transforms[ref+2]*transforms[i+2]+transforms[ref+3]*transforms[i+3]<0?-1:1;
  const a=b*sign;x+=transforms[i]*a;y+=transforms[i+1]*a;z+=transforms[i+2]*a;w+=transforms[i+3]*a;
  dx+=transforms[i+4]*a;dy+=transforms[i+5]*a;dz+=transforms[i+6]*a;dw+=transforms[i+7]*a;
 }
 const len=Math.hypot(x,y,z,w);
 if(len<1e-8){out[0]=out[1]=out[2]=out[4]=out[5]=out[6]=out[7]=0;out[3]=1;return;}
 const inv=1/len;x*=inv;y*=inv;z*=inv;w*=inv;dx*=inv;dy*=inv;dz*=inv;dw*=inv;
 const d=x*dx+y*dy+z*dz+w*dw;
 out[0]=x;out[1]=y;out[2]=z;out[3]=w;out[4]=dx-d*x;out[5]=dy-d*y;out[6]=dz-d*z;out[7]=dw-d*w;
}

export function rotateQuat(out,q,x,y,z){
 const a=q[0],b=q[1],c=q[2],d=q[3],tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);
 out[0]=x+d*tx+b*tz-c*ty;out[1]=y+d*ty+c*tx-a*tz;out[2]=z+d*tz+a*ty-b*tx;
}

export function dualQuatPoint(out,q,x,y,z){
 rotateQuat(out,q,x,y,z);
 const a=q[0],b=q[1],c=q[2],d=q[3],e=q[4],f=q[5],g=q[6],h=q[7];
 out[0]+=2*(-h*a+e*d-f*c+g*b);out[1]+=2*(-h*b+f*d-g*a+e*c);out[2]+=2*(-h*c+g*d-e*b+f*a);
}

export function packRigidDualQuat(out,offset,x,y,z,w,tx,ty,tz){
 out[offset]=x;out[offset+1]=y;out[offset+2]=z;out[offset+3]=w;
 out[offset+4]=.5*(tx*w+ty*z-tz*y);out[offset+5]=.5*(-tx*z+ty*w+tz*x);
 out[offset+6]=.5*(tx*y-ty*x+tz*w);out[offset+7]=-.5*(tx*x+ty*y+tz*z);
}

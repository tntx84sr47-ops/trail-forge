// G1 reference to Godot _chunk_mesh; not the native collision provider.
export function createNativeMeshHeight(g,bytes,step=1){
 if(![1,5,25].includes(step)||!Number.isInteger(g.n)||g.n<2||(g.n-1)%50||!(bytes instanceof Uint8Array)||bytes.length!==2*g.n*g.n||![g.cell,g.hMin,g.hStep,g.window.minX,g.window.minZ].every(Number.isFinite)||g.cell<=0||g.hStep<=0)throw Error("bad native mesh grid");
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),h=(i,j)=>Math.fround(g.hMin+dv.getUint16((j*g.n+i)*2,true)*g.hStep);
 function height(x,z){const u=(x-g.window.minX)/g.cell,v=(z-g.window.minZ)/g.cell;if(![u,v].every(Number.isFinite)||u<0||v<0||u>g.n-1||v>g.n-1)throw Error("out of grid");
 const i=Math.min(g.n-1-step,Math.floor(u/step)*step),j=Math.min(g.n-1-step,Math.floor(v/step)*step),a=(u-i)/step,c=(v-j)/step,A=h(i,j),B=h(i+step,j),C=h(i,j+step),D=h(i+step,j+step);
 // Godot world.gd _chunk_mesh index order [a,b,c,b,e,c].
 return a+c<=1?A*(1-a-c)+B*a+C*c:B*(1-c)+C*(1-a)+D*(a+c-1);
 }return {height,vertex:h,step};
}

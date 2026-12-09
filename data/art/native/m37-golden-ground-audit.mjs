/** Offline audit of actual WORLD exported uint16 height grid and fixed capture camera.
 * Mirrors WORLD bilinear interpolation with float32 stored heights. Not a native test,
 * collision/visibility check or GPU measurement. */
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a+(b-a)*t;
export function auditGoldenGround(meta,bytes){
 const {n,cell,half,origin,hMin,hStep,bench}=meta??{};
 if(n!==251||cell!==2||half!==250||!Array.isArray(origin)||origin.length!==2||!origin.every(finite)||!finite(hMin)||!finite(hStep)||hStep<=0||!(bytes instanceof Uint8Array)||bytes.byteLength!==n*n*2)throw Error('Invalid WORLD height grid');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const heights=new Float32Array(n*n);
 for(let i=0;i<heights.length;i++){heights[i]=hMin+v.getUint16(i*2,true)*hStep;if(!finite(heights[i]))throw Error('Nonfinite height');}
 function height(x,z){
  if(!finite(x)||!finite(z)||Math.abs(x-origin[0])>half||Math.abs(z-origin[1])>half)throw Error('Camera or sample outside grid');
  const fx=clamp((x-origin[0]+half)/cell,0,n-1.001),fz=clamp((z-origin[1]+half)/cell,0,n-1.001),ix=Math.floor(fx),iz=Math.floor(fz);
  return mix(mix(heights[iz*n+ix],heights[iz*n+ix+1],fx-ix),mix(heights[(iz+1)*n+ix],heights[(iz+1)*n+ix+1],fx-ix),fz-iz);
 }
 const c=bench?.contract?.camera,spots=bench?.spots;
 if(!c||!['back','up','look','lookUp','fovY','near','far'].every(k=>finite(c[k])&&c[k]>0)||c.far<=c.near||c.fovY>=180||!Array.isArray(spots)||spots.map(s=>s.name).join(',')!=='golden-camp,golden-river,golden-market')throw Error('Invalid camera contract');
 const rows=spots.map(s=>{
  if(![s.px,s.pz,s.gy,s.heading].every(finite))throw Error('Invalid spot');
  const y=height(s.px,s.pz),dx=Math.sin(s.heading),dz=Math.cos(s.heading);
  const camera=[s.px-dx*c.back,y+c.up,s.pz-dz*c.back];
  const look=[s.px+dx*c.look,Math.max(y+c.lookUp,height(s.px+dx*c.look,s.pz+dz*c.look)+c.lookUp),s.pz+dz*c.look];
  return {spot:s.name,ground:y,expected:s.gy,error:Math.abs(y-s.gy),camera,look,clearance:camera[1]-height(camera[0],camera[2])};
 });
 const stable=Array.isArray(meta.buildings)&&meta.buildings.some(x=>x?.type==='stable');
 return {status:stable&&rows.every(x=>x.error<=.01&&x.clearance>0)?'GROUND_DATA_PASS':'GROUND_DATA_FAIL',rows,stable,grid:n,bytes:bytes.byteLength,scope:'offline exported terrain and camera coordinates only; no occlusion or native acceptance',visualAccepted:false,deviceAccepted:false};
}

// Capture only on demand, immediately after the game's final render.
// No preserveDrawingBuffer, extra render, polling, or persistent frame copies.
type Pending={resolve:(image:string)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>};
let pending:Pending|undefined;
export function requestQaFrame():Promise<string>{
  if(pending)return Promise.reject(new Error('QA capture already pending'));
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending=undefined;reject(new Error('No rendered frame'));},2500);
    pending={resolve,reject,timer};
  });
}
export function fulfillQaFrame(source:HTMLCanvasElement):void{
  const job=pending;if(!job)return;pending=undefined;clearTimeout(job.timer);
  try{
    if(!source.width||!source.height)throw new Error('Empty game canvas');
    const target=document.createElement('canvas');
    const scale=Math.min(1,1280/Math.max(source.width,source.height));
    target.width=Math.max(1,Math.round(source.width*scale));target.height=Math.max(1,Math.round(source.height*scale));
    const ctx=target.getContext('2d');if(!ctx)throw new Error('Capture unavailable');
    ctx.drawImage(source,0,0,target.width,target.height);
    const image=target.toDataURL('image/jpeg',.86);
    if(!image.startsWith('data:image/jpeg;'))throw new Error('Invalid capture');
    job.resolve(image);
  }catch(e){job.reject(e instanceof Error?e:new Error(String(e)));}
}

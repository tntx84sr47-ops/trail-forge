/** Proposed art-lab pixel budget. Not a production quality governor or hardware benchmark. */
export function deviceArtBudget(device,width,height,dpr,quality){
 const desktop=device==='macbook-m2',target=desktop?2304000:950000;
 const w=Math.max(1,Math.min(7680,Number.isFinite(width)?width:1)),h=Math.max(1,Math.min(4320,Number.isFinite(height)?height:1));
 const tier=quality==='low'?1:quality==='medium'?1.5:2;
 const ratio=Math.min(Math.max(.5,Number.isFinite(dpr)?dpr:1),tier,Math.sqrt(target/(w*h)));
 return {pixelRatio:ratio,pixels:Math.floor(w*ratio)*Math.floor(h*ratio),targetPixels:target,frameTargetMs:1000/60,reviewP95Ms:desktop?22:33.34,sceneDrawCalls:150,interiorDrawCalls:2};
}

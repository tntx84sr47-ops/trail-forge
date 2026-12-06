/** Coarse, privacy-conscious machine classification for graphics QA.
 * Browsers do not reliably expose Apple chip models. Record chip separately, manually.
 */
export function graphicsDeviceProfile(agent,platform,touchPoints,viewportWidth,viewportHeight,dpr){
 const ua=String(agent||'');
 const pl=String(platform||'');
 const touch=Math.max(0,Number(touchPoints)||0);
 const isAppleMobile=/iPhone|iPad|iPod/.test(ua)||(pl==='MacIntel'&&touch>1);
 const os=isAppleMobile?'iOS/iPadOS':(/Macintosh|Mac OS X/.test(ua)||/Mac/.test(pl)?'macOS':/Windows/.test(ua)?'Windows':/Android/.test(ua)?'Android':'Other');
 const browser=/Edg\//.test(ua)?'Edge':/(?:Chrome|CriOS)\//.test(ua)?'Chrome':/(?:Firefox|FxiOS)\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Other';
 const width=Number.isFinite(viewportWidth)?Math.max(0,Math.round(viewportWidth)):0;
 const height=Number.isFinite(viewportHeight)?Math.max(0,Math.round(viewportHeight)):0;
 const ratio=Number.isFinite(dpr)&&dpr>0?Math.round(dpr*100)/100:1;
 return {os,browser,viewport:`${width}x${height}`,dpr:ratio,chip:'not available from browser; record manually'};
}

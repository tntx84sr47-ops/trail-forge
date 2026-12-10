// Review-only geometry. No calendar, weather, runtime or render authority.
export function geometricDayHours(lat,decl){
 if(!Number.isFinite(lat)||!Number.isFinite(decl)||Math.abs(lat)>=90||Math.abs(decl)>23.7)return null;
 const r=Math.PI/180,x=-Math.tan(lat*r)*Math.tan(decl*r);
 return x>=1?0:x<=-1?24:24*Math.acos(x)/Math.PI;
}
const sites=[["baelo","Baelo Claudia",36.1,"coastal Mediterranean"],["tingis","Tingis",35.8,"coastal Mediterranean"],["arelate","Arelate",43.7,"Mediterranean river corridor"],["roma","Roma",41.9,"central Italian"],["vindolanda","Vindolanda",55,"northern Britain"],["athenae","Athenae",38,"eastern Mediterranean"]];
let pass=0,total=0;const check=x=>{total++;if(x)pass++;};
for(let lat=-89;lat<=89;lat++)for(let d=-23;d<=23;d++){const a=geometricDayHours(lat,d),b=geometricDayHours(lat,-d);check(Number.isFinite(a)&&a>=0&&a<=24);check(Math.abs(a+b-24)<1e-10);check(Math.abs(a-geometricDayHours(-lat,-d))<1e-10);}
for(const [id,name,lat] of sites){const w=geometricDayHours(lat,-23.7),e=geometricDayHours(lat,0),s=geometricDayHours(lat,23.7);check(w<12&&s>12);check(Math.abs(e-12)<1e-10);console.log(name,w,e,s);}
for(const [lat,d] of [[90,0],[-90,0],[NaN,0],[0,NaN],[0,24],[Infinity,0]])check(geometricDayHours(lat,d)===null);
console.log(pass+"/"+total+" geometric assertions");if(pass!==total)process.exitCode=1;

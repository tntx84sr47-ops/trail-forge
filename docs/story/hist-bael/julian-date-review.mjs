// Review-only Julian arithmetic; no imports or game mutations. Jan 1 117 is a test epoch, not a campaign decision.
export function julianOrdinal(year,month,day){
 if(!Number.isSafeInteger(year)||year<117||year>145||!Number.isInteger(month)||month<1||month>12||!Number.isInteger(day))return null;
 const lengths=[31,year%4===0?29:28,31,30,31,30,31,31,30,31,30,31];
 if(day<1||day>lengths[month-1])return null;
 return (year-117)*365+Math.floor((year-1)/4)-Math.floor(116/4)+lengths.slice(0,month-1).reduce((a,b)=>a+b,0)+day-1;
}
export function dateFromOrdinal(n){
 if(!Number.isSafeInteger(n)||n<0||n>julianOrdinal(145,12,31))return null;
 let y=117;
 while(y<145&&n>=julianOrdinal(y+1,1,1))y++;
 let m=1;
 while(m<12&&n>=julianOrdinal(y,m+1,1))m++;
 return {year:y,month:m,day:n-julianOrdinal(y,m,1)+1};
}
const max=julianOrdinal(145,12,31);let pass=0;
for(let n=0;n<=max;n++){const d=dateFromOrdinal(n);if(julianOrdinal(d.year,d.month,d.day)===n)pass++;}
console.log(pass+"/"+(max+1)+" date roundtrips");if(pass!==max+1)process.exitCode=1;

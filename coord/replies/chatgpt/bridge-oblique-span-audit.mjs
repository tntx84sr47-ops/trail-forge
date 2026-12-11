// Isolated straight river strip and deck rectangle geometry at 1b752e83aa343f58b11a5f35f774f421dd2612bc.
// Actual authored river widths, synthetic angles/deck widths, not actual generated crossings.
import { readFileSync } from 'node:fs';
function run(g){const widths=[...new Set(g.rivers.map(r=>r.width))];let cases=0,centerFail=0,edgeFail=0,proposedFail=0,over40=0;let rows=[];for(let w of widths)for(let deckW of [3.2,4,4.6])for(let deg of [15,20,30,45,60,75,90]){let a=deg*Math.PI/180,s=Math.sin(a),c=Math.cos(a),old=w+4,need=(w+deckW*c)/s+4;cases++;if(old*s<w-1e-9)centerFail++;if(old*s-deckW*c<w-1e-9)edgeFail++;if(need*s-deckW*c<w-1e-9)proposedFail++;if(need>40)over40++;if(w===8&&deckW===4)rows.push({deg,old,need:+need.toFixed(2),oldEndBankClear:+((old*s-deckW*c-w)/2).toFixed(2)})}return{widths,cases,centerFail,edgeFail,proposedFail,over40,rows}}
console.log(JSON.stringify(run(JSON.parse(readFileSync(process.argv[2]??'data/world-map.json','utf8'))),null,2));

// Nominal footprint/scale witness 1b752e83aa343f58b11a5f35f774f421dd2612bc, from regional-village-buildings.ts and regional-village-live.ts.
// Not measured mesh bounds, no roof/props or actual collision/door traversal.
// Run: node coord/replies/chatgpt/regional-building-role-audit.mjs
function audit(){const rows=[["house",4.6,5.4,2.3],["warehouse",6,7,2.6],["market",6,7,2.6],["hall",6,7,3.3],["workshop",5,5.6,1.9],["forge",5,5.6,1.9],["tower",3.6,3.6,1.8]].map(([type,w,d,r])=>{let s=Math.min(1,2*r/Math.max(w,d));return{type,scale:+s.toFixed(4),nominalCornerR:+(s*Math.hypot(w/2,d/2)).toFixed(3),radius:r,cornerExcess:+(s*Math.hypot(w/2,d/2)-r).toFixed(3),doorHeight:type==="tower"?null:+(1.98*s).toFixed(3)}});return{rows,cornerOutside:rows.filter(x=>x.cornerExcess>0).length,doorBelow175:rows.filter(x=>x.doorHeight!==null&&x.doorHeight<1.75).length}}
console.log(JSON.stringify(audit(),null,2));

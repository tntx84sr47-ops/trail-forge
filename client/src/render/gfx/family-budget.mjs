// FAMILY-RENDER: pure primitive segment policy; only known unmodified factory geometry.
function planFamilyPrimitive(type,p,tier="medium"){
 const caps={low:{sphere:[12,8],head:[16,12],capsule:[4,12],cylinder:12,torus:[6,16]},medium:{sphere:[18,12],head:[24,16],capsule:[6,16],cylinder:16,torus:[8,24]},high:{sphere:[24,18],head:[32,24],capsule:[8,24],cylinder:24,torus:[10,32]}};
 if(!Object.hasOwn(caps,tier)||!p||typeof p!=="object")return null;
 const c=caps[tier],q={...p};let fields=[];
 const cap=(k,limit,min)=>{if(!Number.isSafeInteger(p[k])||p[k]<min)return false;q[k]=Math.min(p[k],limit);fields.push(k);return true};
 if(type==="SphereGeometry"){
  const pair=p.radius>=.15?c.head:c.sphere;
  if(!Number.isFinite(p.radius)||p.radius<=0||!cap("widthSegments",pair[0],3)||!cap("heightSegments",pair[1],2))return null;
 }else if(type==="CapsuleGeometry"){
  if(!Number.isFinite(p.radius)||p.radius<=0||!Number.isFinite(p.length)||p.length<0||!cap("capSegments",c.capsule[0],1)||!cap("radialSegments",c.capsule[1],3))return null;
 }else if(type==="CylinderGeometry"){
  if(!Number.isFinite(p.height)||p.height<=0||!cap("radialSegments",c.cylinder,3)||!cap("heightSegments",1,1))return null;
 }else if(type==="TorusGeometry"){
  if(!Number.isFinite(p.radius)||p.radius<=0||!cap("radialSegments",c.torus[0],3)||!cap("tubularSegments",c.torus[1],3))return null;
 }else if(type==="PlaneGeometry"){
  if(!cap("widthSegments",1,1)||!cap("heightSegments",1,1))return null;
 }else if(type==="BoxGeometry"){
  if(!cap("widthSegments",1,1)||!cap("heightSegments",1,1)||!cap("depthSegments",1,1))return null;
 }else return null;
 return fields.some(k=>q[k]!==p[k])?q:null
}
function familyTriangleEstimate(type,p){
 if(type==="SphereGeometry")return 2*p.widthSegments*p.heightSegments; // conservative, pole triangles omitted by Three
 if(type==="CapsuleGeometry")return 2*p.radialSegments*(2*p.capSegments+1); // approximate upper bound, renderer is authority
 if(type==="CylinderGeometry")return 2*p.radialSegments*(p.heightSegments+(p.openEnded?0:1));
 if(type==="TorusGeometry")return 2*p.radialSegments*p.tubularSegments;
 if(type==="PlaneGeometry")return 2*p.widthSegments*p.heightSegments;
 if(type==="BoxGeometry")return 4*(p.widthSegments*p.heightSegments+p.widthSegments*p.depthSegments+p.heightSegments*p.depthSegments);
 return null
}
function testFamilyBudget(){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};const rows=[
 ["SphereGeometry",{radius:.175,widthSegments:55,heightSegments:42,phiStart:0,phiLength:Math.PI*2,thetaStart:0,thetaLength:Math.PI}],
 ["CapsuleGeometry",{radius:.08,length:.32,capSegments:21,radialSegments:38}],
 ["CylinderGeometry",{radiusTop:.065,radiusBottom:.08,height:.12,radialSegments:35,heightSegments:5,openEnded:false,thetaStart:0,thetaLength:Math.PI*2}],
 ["TorusGeometry",{radius:.225,tube:.028,radialSegments:24,tubularSegments:62,arc:Math.PI*2}],
 ["PlaneGeometry",{width:.28,height:.34,widthSegments:17,heightSegments:21}],
 ["BoxGeometry",{width:.09,height:.055,depth:.04,widthSegments:4,heightSegments:4,depthSegments:4}]];
 for(const [type,params] of rows){const original=JSON.stringify(params);let last=0;for(const tier of ["low","medium","high"]){const p=planFamilyPrimitive(type,params,tier);ok(!!p,"expected lower");const n=familyTriangleEstimate(type,p);ok(n>=last&&n<familyTriangleEstimate(type,params),"monotonic");last=n;for(const k of Object.keys(params))if(!/Segments$/.test(k))ok(p[k]===params[k],"shape preserved");ok(JSON.stringify(params)===original,"pure");ok(planFamilyPrimitive(type,p,tier)===null,"idempotent");}}
 for(let i=3;i<=64;i++)for(let j=2;j<=48;j++){
  const p={radius:i%2?.08:.18,widthSegments:i,heightSegments:j};
  for(const tier of ["low","medium","high"]){const q=planFamilyPrimitive("SphereGeometry",p,tier)||p;ok(q.widthSegments<=i&&q.heightSegments<=j&&q.widthSegments>=3&&q.heightSegments>=2,"no upsample");}
 }
 ok(planFamilyPrimitive("Unknown",{}, "medium")===null,"unknown");ok(planFamilyPrimitive("SphereGeometry",{radius:1,widthSegments:NaN,heightSegments:5})===null,"invalid");
 return {checks,samples:rows.map(([type,p])=>({type,original:familyTriangleEstimate(type,p),medium:familyTriangleEstimate(type,planFamilyPrimitive(type,p,"medium")||p)}))}
}
export {planFamilyPrimitive,familyTriangleEstimate,testFamilyBudget};

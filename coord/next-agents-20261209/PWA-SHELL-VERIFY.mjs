import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=(body,status=200)=>new Response(body,{status,headers:{'content-type':'text/html; charset=utf-8'}});
const scenarios=[
 ['good-html',()=>html('new-shell'),false,200,'new-shell','new-shell'],
 ['404',()=>html('missing',404),false,404,'missing','old-shell'],
 ['503',()=>html('unavailable',503),false,503,'unavailable','old-shell'],
 ['json-200',()=>new Response('json',{headers:{'content-type':'application/json'}}),false,200,'json','old-shell'],
 ['204',()=>new Response(null,{status:204}),false,204,'','old-shell'],
 ['offline',()=>{throw new Error('offline')},false,200,'old-shell','old-shell'],
 ['write-failure',()=>html('new-shell'),true,200,'new-shell','old-shell'],
];
async function run(source,name,net,rejectPut,status,body,expectedShell){
 const handlers={}; let stored=html('old-shell');let putAttempts=0;const pending=[];
 const cache={put:async(key,value)=>{putAttempts++;if(rejectPut)throw Error('quota'); stored=value.clone();},match:async()=>stored.clone()};
 const caches={open:async()=>cache,match:async()=>stored.clone()};
 const self={location:{href:'https://example.invalid/game/sw.js?v=645b1fc',origin:'https://example.invalid'},addEventListener:(event,fn)=>{handlers[event]=fn;}};
 const unhandled=[]; const onRejection=e=>unhandled.push(String(e)); process.on('unhandledRejection',onRejection);
 try {
  vm.runInNewContext(source,{URL,Response,caches,self,fetch:async()=>net()});
  let responsePromise;
  handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://example.invalid/game/'},respondWith:p=>{responsePromise=p;},waitUntil:p=>pending.push(p)});
  const res=await responsePromise; const actualBody=await res.text(); await Promise.allSettled(pending); await new Promise(r=>setImmediate(r));
  const shell=await stored.clone().text();
  return {name,status:res.status,body:actualBody,shell,putAttempts,unhandled:unhandled.length,pass:res.status===status&&actualBody===body&&shell===expectedShell&&unhandled.length===0};
 }finally{process.off('unhandledRejection',onRejection);}
}
for(const file of ['sw-original.js','sw-candidate.js']){
 const source=readFileSync(file,'utf8');let result=[];
 for(const args of scenarios)result.push(await run(source,...args));
 console.log(JSON.stringify({file,passed:result.filter(x=>x.pass).length,total:result.length,result},null,2));
 if(file==='sw-candidate.js'&&result.some(x=>!x.pass))process.exitCode=1;
}

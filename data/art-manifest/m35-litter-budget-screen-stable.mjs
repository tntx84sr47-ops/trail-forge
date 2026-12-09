import {screenFootprint,planScreen} from './m35-litter-budget-screen.mjs';
export function planScreenStable(anchors,cal,camera,{cap=6000,ground=128,previous=null,frame=0,maxChanges=4,minHold=12,improvement=.18}={}){
 if(!Number.isSafeInteger(frame)||frame<0||!Number.isSafeInteger(maxChanges)||maxChanges<1||!Number.isSafeInteger(minHold)||minHold<0||!Number.isFinite(improvement)||improvement<0)throw Error("invalid stability policy");
 const proposal=planScreen(anchors,cal,camera,{cap,ground,previous:previous?.lods});
 if(!previous)return {...proposal,lastChanged:Object.fromEntries(anchors.map(a=>[a.id,frame])),forced:0,changes:0};
 const states=anchors.map(a=>{const lod=previous.lods[a.id],last=previous.lastChanged[a.id];if(![0,1,2].includes(lod)||!Number.isSafeInteger(last)||last>frame)throw Error("invalid previous state");return {a,lod,last,f:screenFootprint(a,cal,camera)}});
 let triangles=ground+states.reduce((s,q)=>s+q.a.cost[q.lod],0),changes=0,forced=0;
 const move=(q,l,force=false)=>{if(l===q.lod)return;triangles+=q.a.cost[l]-q.a.cost[q.lod];q.lod=l;q.last=frame;changes++;forced+=+force};
 // Visibility/budget safety has precedence over cooldown and voluntary change limit.
 for(const q of states)if(!q.f.visible&&q.lod<2)move(q,2,true);
 if(triangles>cap){const downs=states.filter(q=>q.lod<2).sort((a,b)=>(a.f.errors[2]-a.f.errors[a.lod])/(a.a.cost[a.lod]-a.a.cost[2])-(b.f.errors[2]-b.f.errors[b.lod])/(b.a.cost[b.lod]-b.a.cost[2])||a.a.id-b.a.id);for(const q of downs){if(triangles<=cap)break;move(q,2,true)}}
 const available=q=>frame-q.last>=minHold;
 const ups=states.filter(q=>available(q)&&q.lod>proposal.lods[q.a.id]).sort((a,b)=>(b.f.errors[b.lod]-b.f.errors[proposal.lods[b.a.id]])/(b.a.cost[proposal.lods[b.a.id]]-b.a.cost[b.lod])-(a.f.errors[a.lod]-a.f.errors[proposal.lods[a.a.id]])/(a.a.cost[proposal.lods[a.a.id]]-a.a.cost[a.lod])||a.a.id-b.a.id);
 for(const q of ups){if(changes-forced>=maxChanges)break;if(!available(q))continue;
 const target=proposal.lods[q.a.id],cost=q.a.cost[target]-q.a.cost[q.lod],gain=q.f.errors[q.lod]-q.f.errors[target];if(cost<=0||gain<=0)continue;
 const need=Math.max(0,triangles+cost-cap),donors=[];let freed=0,loss=0;
 if(need>0){const ds=states.filter(d=>d!==q&&available(d)&&d.lod<proposal.lods[d.a.id]).map(d=>({d,l:proposal.lods[d.a.id],freed:d.a.cost[d.lod]-d.a.cost[proposal.lods[d.a.id]],loss:d.f.errors[proposal.lods[d.a.id]]-d.f.errors[d.lod]})).filter(d=>d.freed>0).sort((a,b)=>a.loss/a.freed-b.loss/b.freed||a.d.a.id-b.d.a.id);
 for(const d of ds){if(changes-forced+donors.length+1>=maxChanges)break;donors.push(d);freed+=d.freed;loss+=d.loss;if(freed>=need)break}}
 if(freed<need||gain<=loss*(1+improvement))continue;
 for(const d of donors)move(d.d,d.l);move(q,target);
 }
 const lods={},lastChanged={},counts=[0,0,0],byKind={};let proxy=0,visible=0,offscreenFine=0;
 for(const q of states){lods[q.a.id]=q.lod;lastChanged[q.a.id]=q.last;counts[q.lod]++;const v=byKind[q.a.kind]??={counts:[0,0,0],triangles:0};v.counts[q.lod]++;v.triangles+=q.a.cost[q.lod];proxy+=q.f.errors[q.lod];visible+=+q.f.visible;offscreenFine+=+(!q.f.visible&&q.lod<2)}
 return {lods,lastChanged,counts,byKind,triangles,proxy,visible,offscreenFine,requested:proposal.requested,changes,forced};
}

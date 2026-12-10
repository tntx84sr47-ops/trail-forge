import {t as createGame} from './www/trail-forge/game/assets/create-game-DXHhB0PU.js';
import fs from 'node:fs';
const rows=[];
for(const finished of [1,2,3,5]){
 const g=createGame({seed:42,worldV:2}),s=g.state;
 const qty=id=>s.inventory.filter(r=>r.id===id).reduce((n,r)=>n+r.qty,0),snap=()=>({wood:qty('wood'),plank:qty('plank'),lp:s.labor.points,queue:structuredClone(s.craftQueue)});
 g.command({type:'storySkip'});const start=snap();g.command({type:'craftQueue',recipeId:'craft_plank',qty:10});const enqueued=snap();if(!s.craftQueue.length)throw Error('queue missing');let steps=0;while(s.craftQueue[0]&&s.craftQueue[0].progress<s.craftQueue[0].duration/10*finished+0.001&&steps++<500)g.tick(.1);
 const before=snap();g.command({type:'craftCancel',index:0});const once=snap();const saved=g.serialize(),restored=createGame({seed:42,worldV:2});if(!restored.deserialize(saved))throw Error('restore failed');const snapshotRestored=()=>({wood:restored.state.inventory.filter(r=>r.id==='wood').reduce((n,r)=>n+r.qty,0),queue:structuredClone(restored.state.craftQueue)});
 const preReloadCancel=snapshotRestored();restored.command({type:'craftCancel',index:0});const postReloadCancel=snapshotRestored();g.command({type:'craftCancel',index:0});const twice=snap();g.tick(.1);const after=snap();const kept=JSON.stringify(once)===JSON.stringify(twice),restoredKept=JSON.stringify(preReloadCancel)===JSON.stringify(postReloadCancel);rows.push({finished,start,enqueued,before,once,twice,after,preReloadCancel,postReloadCancel,kept,restoredKept});console.log(finished,'once',once.wood,once.queue[0]?.qty,'twice',twice.wood,twice.queue[0]?.qty,'after',after.plank,'repeat kept',kept,'reload kept',restoredKept);
}
fs.writeFileSync('/tmp/tf-w2-07/cancel.json',JSON.stringify(rows,null,2));if(rows.some(r=>!r.kept||!r.restoredKept))process.exitCode=1;

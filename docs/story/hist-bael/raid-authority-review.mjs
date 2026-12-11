// Review-only: pinned create-game case body, break replaced by return for isolation.
// No actual dispatch, network, combat, player authorization, or game test. Synthetic states.
// 44cfb4ac549f6c2f91cb54d97e9a792dbe2f9d71, create-game 3afa35b42d825b4d216e518b8d3f46e56134cd8e, rules 048dfc76f4e3524cac59a1cd7b799d5b9bdedc57.
// Diagnostics are observed isolated behaviors, not a claim of reachable exploit or intended policy.
function raidHelp(state,cmd,pending){
          const raid = state.raids.find((r) => r.id === cmd.raidId);
          if (!raid) return;
          if (cmd.side === 'peace') {
            raid.phase = 'retreat';
            const a = state.villages.find((v) => v.id === raid.fromId);
            const b = state.villages.find((v) => v.id === raid.toId);
            if (a && b) {
              a.relations[b.id] = Math.min(100, (a.relations[b.id] ?? 0) + 15);
              b.relations[a.id] = Math.min(100, (b.relations[a.id] ?? 0) + 15);
              a.relations.player = Math.min(100, (a.relations.player ?? 0) + 5);
              b.relations.player = Math.min(100, (b.relations.player ?? 0) + 5);
            }
            pending.push({ type: 'toast', key: 'toast.village_peace' });
          } else if (cmd.side === 'defend') {
            raid.strength = Math.max(1, raid.strength - 3);
            const b = state.villages.find((v) => v.id === raid.toId);
            if (b) b.relations.player = Math.min(100, (b.relations.player ?? 0) + 8);
          } else {
            raid.strength += 3;
            const a = state.villages.find((v) => v.id === raid.fromId);
            if (a) a.relations.player = Math.min(100, (a.relations.player ?? 0) + 6);
          }
}
const gentle=s=>!!s.familyMode||!(s.parental?.hardcoreUnlocked||s.combat?.hc===1);
const hardcoreRules=s=>!gentle(s);
function run(){
 const results=[];const add=(name,ok,diagnostic=false)=>results.push({name,ok,diagnostic});
 const fresh=()=>({raids:[{id:"R1",fromId:"A",toId:"B",phase:"march",strength:10,maxStrength:10}],villages:[{id:"A",relations:{B:-50,player:0}},{id:"B",relations:{A:-50,player:0}}],familyMode:true,parental:{hardcoreUnlocked:false},vitals:{stamina:100},coins:20});
 for(const [familyMode,unlock,hc,expected] of [[true,false,0,false],[true,true,1,false],[false,false,0,false],[false,true,0,true],[false,false,1,true]])add("combat rules "+[familyMode,unlock,hc].join("/"),hardcoreRules({familyMode,parental:{hardcoreUnlocked:unlock},combat:{hc}})===expected);
 let s=fresh(),p=[],cmd={raidId:"R1",side:"peace"};
 raidHelp(s,cmd,p);add("peace baseline",s.raids[0].phase==="retreat"&&s.villages[0].relations.B===-35&&s.villages[1].relations.player===5&&p.length===1);
 raidHelp(s,cmd,p);add("repeated peace changes relations again",s.villages[0].relations.B===-20&&s.villages[1].relations.player===10&&p.length===2,true);
 s=fresh();raidHelp(s,{raidId:"R1",side:"defend"},[]);add("defend baseline",s.raids[0].strength===7&&s.villages[1].relations.player===8);
 for(let i=0;i<8;i++)raidHelp(s,{raidId:"R1",side:"defend"},[]);add("repeat defend at floor still changes relation",s.raids[0].strength===1&&s.villages[1].relations.player===72,true);
 s=fresh();raidHelp(s,{raidId:"R1",side:"attack"},[]);add("attack exceeds initial maximum",s.raids[0].strength===13&&s.raids[0].maxStrength===10,true);
 s=fresh();raidHelp(s,{raidId:"R1",side:"invalid-test-value"},[]);add("unknown side reaches fallback branch",s.raids[0].strength===13,true);
 s=fresh();s.raids[0].phase="retreat";raidHelp(s,{raidId:"R1",side:"attack"},[]);add("retreat phase still mutable",s.raids[0].strength===13,true);
 s=fresh();const before=JSON.stringify(s);raidHelp(s,{raidId:"absent",side:"peace"},[]);add("unknown raid no mutation",JSON.stringify(s)===before);
 s=fresh();raidHelp(s,{raidId:"R1",side:"attack"},[]);add("family flag does not gate copied aggregate handler",!hardcoreRules(s)&&s.raids[0].strength===13&&s.coins===20&&s.vitals.stamina===100,true);
 return results;
}
const result=run();for(const row of result)console.log(JSON.stringify(row));
console.log(result.filter(x=>x.ok).length+"/"+result.length+" expected outcomes");
if(result.some(x=>!x.ok))process.exitCode=1;

import { describe, it, expect } from 'vitest';
import { socialKind, socialPartner, socialNod, type SocialResident } from '../client/src/actors/npc-social';
const day={talkId:null,night:false,deep:false};
const resident:SocialResident={id:'a',villageId:'v',x:0,y:0,z:0,yaw:0,anim:'idle',profession:'farmer',taskKind:'idle',taskTargetId:'rest:hearth',cargo:null,hostile:false,hiredT:0,hp:100,knockedOutT:0};
const b:SocialResident={...resident,id:'b',z:2,yaw:Math.PI};
describe('agent07 social attention',()=>{
 it('pairs mutual nearest participants, not a third observer',()=>{
  const c={...b,id:'c',z:2.8};
  for(const peers of [[resident,b,c],[c,b,resident],[b,resident,c]]){
   expect(socialPartner(resident,peers,day)?.id).toBe('b');
   expect(socialPartner(b,peers,day)?.id).toBe('a');
   expect(socialPartner(c,peers,day)).toBeNull();
  }
  const equal={...b,id:'c'};
  expect(socialPartner(resident,[equal,b,resident],day)?.id).toBe('b');
 });
 it('rejects unsafe, incompatible, non-facing or distant participants',()=>{
  const changes:Partial<SocialResident>[]=[{villageId:'other'},{y:1},{z:4},{z:.2},{yaw:0},{anim:'walk'},{anim:'work'},{anim:'fight'},{cargo:{resource:'wood',amount:1}},{hostile:true},{hiredT:3},{hp:0},{knockedOutT:1},{taskTargetId:'day:abed:home'},{taskTargetId:'day:water:well'}];
  for(const change of changes)expect(socialPartner(resident,[resident,{...b,...change}],day)).toBeNull();
  expect(socialPartner(resident,[resident,b],{...day,talkId:'b'})).toBeNull();
  expect(socialPartner(resident,[resident,b],{...day,deep:true,night:true})).toBeNull();
  expect(socialPartner(resident,[resident],day)).toBeNull();
 });
 it('matches only actual shelter and child/care tasks',()=>{
  const shelter={...resident,taskTargetId:'day:eaves:roof'};
  const other={...b,taskTargetId:'day:eaves:roof'};
  expect(socialPartner(shelter,[shelter,other],day)?.id).toBe('b');
  expect(socialPartner(shelter,[shelter,{...other,taskTargetId:'day:eaves:other'}],day)).toBeNull();
  const elder:SocialResident={...resident,profession:'elder',taskKind:'care',taskTargetId:null};
  const child:SocialResident={...b,profession:'child',taskKind:'child_play',taskTargetId:null};
  expect(socialKind(elder,day)).toBe('care');
  expect(socialKind(child,day)).toBe('play');
  expect(socialPartner(elder,[elder,child],day)?.id).toBe('b');
  expect(socialPartner(elder,[elder,{...child,profession:'elder',taskKind:'care'}],day)).toBeNull();
  expect(socialPartner(elder,[elder,child],{...day,night:true})).toBeNull();
 });
 it('uses a finite and continuous quiet nod',()=>{
  for(const seed of [0,17,52,99])for(let i=0;i<1000;i++){
   const t=i/30,v=socialNod(t,seed);
   expect(v).toBeGreaterThanOrEqual(0);
   expect(v).toBeLessThanOrEqual(.055);
   expect(Math.abs(v-socialNod(t+.001,seed))).toBeLessThan(.001);
  }
 });
});

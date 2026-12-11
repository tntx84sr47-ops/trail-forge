from pathlib import Path
import shutil,hashlib
src=Path('/tmp/w203-burden-candidate'); dst=Path('/tmp/w203-shield-candidate');dst.mkdir(exist_ok=True)
for f in src.glob('*.js'):shutil.copyfile(f,dst/f.name)
ids=['hist_small_round_shield','hist_oval_shield','hist_scutum']; tags=','.join('`'+i+'`' for i in ids)
items=','.join(f'{i}:{{id:`{i}`,quality:{{enabled:!0,maxGrade:4,durability:{d}}},icon:`🛡`,stack:1,tool:!0,anim:`use_tool`,loadout:`off`}}' for i,d in zip(ids,[80,100,120]))
helper='''const qaShieldSpec={hist_small_round_shield:[.25,6],hist_oval_shield:[.35,8],hist_scutum:[.45,10]},qaGuard=new WeakMap;function qaShieldRow(m){let id=m.hotbar[m.hotbarIndex];return Object.hasOwn(qaShieldSpec,id)?m.inventory.find(r=>r.id===id&&r.qty>0&&r.uid!==void 0&&r.eq===1&&r.dur>0):void 0}function qaShieldHit(e,m,dmg,events){let row=qaShieldRow(m),guard=qaGuard.get(m.player);if(!guard)return dmg;qaGuard.delete(m.player);if(!row||row.uid!==guard.uid||e.simTime>guard.until||m.player.mounted||m.player.swimming||m.vitals.stamina<qaShieldSpec[row.id][1])return dmg;let [reduction,cost]=qaShieldSpec[row.id];m.vitals.stamina-=cost;Ke(m,row.id,events);return dmg*(1-reduction)}'''
patches={
'items-CqHqUH8P.js':[('items:{hist_staff:', 'items:{'+items+',hist_staff:')],
'horse-gear-play-DbjdS2U1.js':[('return t.add(`crossbow`),[`hist_staff`,`hist_club`,`hist_knife`,`hist_gladius`,`hist_hasta`]', 'return t.add(`crossbow`),['+tags+',`hist_staff`,`hist_club`,`hist_knife`,`hist_gladius`,`hist_hasta`]')],
'create-game-BSKN8Lva.js':[
('function qaArmorDamage(e,pid,dmg,events)',helper+'function qaArmorDamage(e,pid,dmg,events)'),
('if(!member)return dmg;let armor=0;', 'if(!member)return dmg;dmg=qaShieldHit(e,member,dmg,events);let armor=0;'),
('qaCanUse=(t,fire=false)=>![`bow`','qaCanUse=(t,fire=false)=>!['+tags+',`bow`'),
('return Rt(n,()=>Qt.command(e,n))}{let t=Me(A,e,','return Rt(n,()=>Qt.command(e,n))}if(![`aim`,`move`,`look`].includes(e.type))qaGuard.delete(A.player);if(e.type===`setFamily`)for(let s of Object.values(A.slices??{}))qaGuard.delete(s.player);{let t=Me(A,e,'),
('case`aim`:{let t=I(),n=', 'case`aim`:{let t=I();qaGuard.delete(A.player);if(Object.hasOwn(qaShieldSpec,t)){A.player.aiming=!1;Mm(A,!1);let r=qaShieldRow(A);if(e.on&&!O(A)&&r&&!A.player.mounted&&!A.player.swimming&&A.vitals.stamina>=qaShieldSpec[t][1])qaGuard.set(A.player,{uid:r.uid,until:A.simTime+2});break}let n='),
('case`fire`:{let t=I();','case`fire`:{let t=I();if(Object.hasOwn(qaShieldSpec,t))break;'),
('case`strike`:{let tool=I(),i0=N.length;','case`strike`:{let tool=I(),i0=N.length;if(Object.hasOwn(qaShieldSpec,tool))break;'),
('t||Rt(e,()=>{ze=0,M=0,','t||Rt(e,()=>{qaGuard.delete(A.player);ze=0,M=0,'),
]}
for name,pairs in patches.items():
 p=dst/name; old=p.read_text(); s=old
 for a,b in pairs:
  assert s.count(a)==1,(name,a,s.count(a));s=s.replace(a,b)
 rev=s
 for a,b in reversed(pairs):
  assert rev.count(b)==1;rev=rev.replace(b,a)
 assert rev==old
 p.write_text(s);print(name,'original',hashlib.sha256(old.encode()).hexdigest(),'candidate',hashlib.sha256(p.read_bytes()).hexdigest(),len(pairs))

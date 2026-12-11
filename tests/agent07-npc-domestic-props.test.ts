import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { domesticProp } from '../client/src/actors/npc-domestic';
import { villagerClipIn, villagerToolIn, villagerWorkForClip, type VillagerScene } from '../client/src/actors/npc-style';
import type { NpcState } from '../shared/types';

type State = Pick<NpcState, 'id'|'anim'|'profession'|'taskKind'|'taskTargetId'|'cargo'>;
const dawn: VillagerScene = { talkId: null, night: true, deep: false };
const day: VillagerScene = { talkId: null, night: false, deep: false };
const deep: VillagerScene = { talkId: null, night: true, deep: true };
const base: State = { id:'villager', anim:'idle', profession:'farmer', taskKind:'idle', taskTargetId:null, cargo:null };
function prop(n: State, sc: VillagerScene) {
  const clip= villagerClipIn(n,sc);
  return domesticProp(n,clip,villagerWorkForClip(n,clip));
}
describe('agent07 ground prop lifecycle and tool correctness', () => {
  it('keeps the same pail through draw/pause, including dawn, and hides during travel or dialogue', () => {
    for (const taskTargetId of ['day:water:well','day:water:shore']) {
      for (const sc of [dawn,day]) {
        const n = { ...base, taskTargetId };
        expect(prop(n,sc)).toBe('pail');
        expect(prop({...n,anim:'work'},sc)).toBe('pail');
        expect(prop({...n,anim:'walk'},sc)).toBeNull();
        expect(prop({...n,anim:'fight'},sc)).toBeNull();
        expect(prop({...n,cargo:{resource:'food',amount:1}},sc)).toBeNull();
        expect(prop(n,{...sc,talkId:n.id})).toBeNull();
        expect(prop({...n,anim:'work'},{...sc,talkId:n.id})).toBeNull();
      }
    }
  });
  it('shows a bowl only while seated at a meal, not while asleep, resting or in dialogue', () => {
    const meal = {...base,taskTargetId:'day:meal:hearth'};
    const supper = {...base,taskTargetId:'day:supper:hearth'};
    expect(prop(meal,day)).toBe('bowl');
    expect(prop(supper,dawn)).toBe('bowl');
    expect(prop(supper,deep)).toBeNull();
    expect(prop(meal,{...day,talkId:meal.id})).toBeNull();
    expect(prop({...meal,anim:'walk'},day)).toBeNull();
    expect(prop({...meal,cargo:{resource:'wood',amount:1}},day)).toBeNull();
    for(const taskTargetId of ['rest:hearth','day:eaves:roof','day:abed:home',null]) {
      expect(prop({...base,taskTargetId},day)).toBeNull();
    }
  });
  it('selects a staff for reassigned sentries and includes every existing tool in the rig registry', () => {
    const guard: State={...base,taskKind:'guard'};
    expect(villagerToolIn(guard,deep)).toBe('staff');
    const src=readFileSync('client/src/actors/npc-look.ts','utf8');
    const registry=src.match(/for \(const k of \[([^\]]+)\] as const\) \{\s*if \(tools\[k\]\)/)?.[1] ?? '';
    for(const name of ['axe','pick','sickle','hammer','rod','staff','knife']) expect(registry).toContain("'"+name+"'");
    expect(src).not.toContain('tools?.[want] ?? own');
  });
});

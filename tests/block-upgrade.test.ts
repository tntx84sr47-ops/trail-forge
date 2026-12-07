import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { inspectBlock, quoteBlockUpgrade, upgradeBlock } from '../shared/block-upgrade.ts';
import type { PlacedBuild } from '../shared/types.ts';
import { plainTotal } from '../shared/inventory.ts';

function fixture() {
  const g=createGame({seed:42});
  const s=g.state,p=s.player.position;
  const block:PlacedBuild={uid:'upgrade-test-wall',id:'wall',mat:'wood',hp:50,owner:s.activeId,x:p.x,y:p.y,z:p.z,rot:0};
  s.builds.push(block);
  s.inventory=[{id:'stone',qty:3},{id:'stone',qty:3},{id:'scrap',qty:4}];
  return {s,block};
}

describe('individual structural upgrades',()=>{
  it('quotes material and proportional condition without mutation',()=>{
    const {block}=fixture(),before=JSON.stringify(block);
    expect(inspectBlock(block).condition).toBe(.5);
    expect(quoteBlockUpgrade(block,'stone')).toEqual({ok:true,cost:{stone:6},hp:150,max:300});
    expect(JSON.stringify(block)).toBe(before);
  });
  it('consumes multiple plain stacks atomically and preserves identity and damage',()=>{
    const {s,block}=fixture();
    expect(upgradeBlock(s,block.uid,'stone').ok).toBe(true);
    expect(block.mat).toBe('stone');expect(block.hp).toBe(150);
    expect(plainTotal(s.inventory,'stone')).toBe(0);
    expect(upgradeBlock(s,block.uid,'stone')).toEqual({ok:false,reason:'grade'});
    expect(upgradeBlock(s,block.uid,'metal').ok).toBe(true);
    expect(block.hp).toBe(300);expect(block.uid).toBe('upgrade-test-wall');
    expect(plainTotal(s.inventory,'scrap')).toBe(0);
  });
  it('refuses insufficient inputs, skipped grades, distant and foreign pieces without mutation',()=>{
    for(const reason of ['cost','grade','range','rights'] as const){
      const {s,block}=fixture();
      if(reason==='cost')s.inventory=[];
      if(reason==='range')block.x+=10;
      if(reason==='rights')block.owner='foreign';
      const before=JSON.stringify(s);
      expect(upgradeBlock(s,block.uid,reason==='grade'?'metal':'stone')).toEqual({ok:false,reason});
      expect(JSON.stringify(s)).toBe(before);
    }
  });
  it('rejects native, destroyed and landmark blocks',()=>{
    const {block}=fixture();
    expect(quoteBlockUpgrade({...block,native:true},'stone')).toEqual({ok:false,reason:'unsupported'});
    expect(quoteBlockUpgrade({...block,landmark:true},'stone')).toEqual({ok:false,reason:'unsupported'});
    expect(quoteBlockUpgrade({...block,hp:0},'stone')).toEqual({ok:false,reason:'destroyed'});
  });
});

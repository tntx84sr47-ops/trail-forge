import { describe,it,expect } from 'vitest';
import { existsSync } from 'node:fs';
import { fitVillagerCostume,tunicRadiusAt,TUNIC_DEPTH } from '../client/src/actors/npc-costume-fit';
import type { NpcState } from '../shared/types';

describe('agent07 live wardrobe clearance',()=>{
  it('preserves radial ordering and clearance against both actual torso profiles',()=>{
    for(const female of [false,true])for(let j=0;j<24;j++)for(let i=1;i<25;i++){
      const y=.02+j*.022, a=i*Math.PI/12, body=tunicRadiusAt(y,female);
      const point=(r:number)=>fitVillagerCostume(r*Math.cos(a),y,(r*Math.sin(a)*TUNIC_DEPTH+.0276)/.807,female);
      const p=point(.09),q=point(.20),radius=(v:number[])=>Math.hypot(v[0]!,v[2]!/TUNIC_DEPTH);
      expect(radius(p)).toBeGreaterThanOrEqual(body+.027-1e-12);
      expect(radius(q)).toBeGreaterThan(radius(p));
      expect(p[1]).toBe(y);
    }
  });
  it.skipIf(!existsSync('client/node_modules/three/package.json'))('checks actual fitted Three costume triangles across job and age variants',async()=>{
    const {villagerCostume,wardrobeFor}=await import('../client/src/actors/npc-costume-live');
    const {npcHash}=await import('../client/src/actors/npc-style');
    const profiles=[['migrant','farmer'],['migrant','lumberjack'],['migrant','forager'],['migrant','fisher'],['migrant','trader'],['hunter','hunter'],['rancher','farmer'],['elder','elder'],['child','child']] as const;
    let vertices=0,interiors=0,min=Infinity,triangles=0,maxTriangles=0;
    const styles=new Set<string>();
    for(const female of [false,true])for(const [role,profession] of profiles)for(let seed=0;seed<12;seed++){
      const id='fit-'+role+'-'+profession+'-'+seed;
      const n={id,role,profession,gender:female?'f':'m'} as NpcState;
      const style=wardrobeFor(n,npcHash(id,8)); if(style)styles.add(style);
      const mesh=villagerCostume(n,id,{female});expect(mesh).not.toBeNull();if(!mesh)continue;
      const p=mesh.geometry.getAttribute('position');
      expect(p.count%3).toBe(0);
      triangles+=p.count/3;maxTriangles=Math.max(maxTriangles,p.count/3);
      const clearance=(x:number,y:number,z:number)=>Math.hypot(x,z/TUNIC_DEPTH)-tunicRadiusAt(y,female);
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);if(tunicRadiusAt(y,female)<=0)continue;
        expect(clearance(p.getX(i),y,p.getZ(i))).toBeGreaterThanOrEqual(.027-1e-6);vertices++;
      }
      for(let i=0;i<p.count;i+=3)for(const [a,b,c] of [[1/3,1/3,1/3],[.5,.5,0],[.5,0,.5],[0,.5,.5]]){
        const y=a!*p.getY(i)+b!*p.getY(i+1)+c!*p.getY(i+2);
        if(tunicRadiusAt(y,female)<=0)continue;
        const d=clearance(a!*p.getX(i)+b!*p.getX(i+1)+c!*p.getX(i+2),y,a!*p.getZ(i)+b!*p.getZ(i+1)+c!*p.getZ(i+2));
        min=Math.min(min,d);interiors++;
      }
      mesh.geometry.dispose();if(!Array.isArray(mesh.material))mesh.material.dispose();
    }
    console.log('AGENT07_COSTUME_FIT',JSON.stringify({styles:[...styles],vertices,interiors,triangles,maxTriangles,minInteriorClearance:min,priorVertices:1926624}));
    expect(styles.size).toBeGreaterThanOrEqual(10);
    expect(min).toBeGreaterThanOrEqual(-.003);
    // Prior blanket split had 1,926,624 in-body vertices in these exact fixtures.
    // Require at least 35% reduction with the original intersection gate intact.
    expect(vertices).toBeLessThanOrEqual(Math.floor(1926624*.65));
  });
});

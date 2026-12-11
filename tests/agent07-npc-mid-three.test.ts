import { describe, it, expect, vi } from 'vitest';
import { existsSync } from 'node:fs';
import type { NpcState } from '../shared/types';

const haveThree = existsSync('client/node_modules/three/package.json');
describe('agent07 real Three mid tier', () => {
  it.skipIf(!haveThree)('batches a dressed villager into one visible mesh and releases it on pressure', async () => {
    vi.stubGlobal('location', { search: '?npcmid=1' });
    try {
      const THREE = await import('three');
      const { syncFarVillagers } = await import('../client/src/actors/npc-look');
      const root = new THREE.Group();
      const n = { id:'agent07-three-farmer', role:'migrant', profession:'farmer',
        gender:'f', palette:1, mood:'idle', taskKind:'idle', taskTargetId:null,
        cargo:null, x:12, y:0, z:0, yaw:0, anim:'walk' } as NpcState;
      const full = new Set<string>();
      syncFarVillagers(root,[n],full,0,0,1/60,0);
      expect(root.children).toHaveLength(1);
      const rig = root.children[0]!;
      expect(rig.name).toBe('npc-mid');
      let visible = 0;
      rig.traverseVisible(o=>{ if ((o as THREE.Mesh).isMesh && o.layers.isEnabled(0)) visible++; });
      expect(visible).toBe(1);
      const costume = rig.getObjectByName('npc-costume-base') as THREE.Mesh;
      expect(costume).toBeTruthy();
      const mat = costume.material as THREE.MeshStandardMaterial;
      expect(mat.vertexColors).toBe(true);
      expect(mat.side).toBe(THREE.DoubleSide);
      const colors = costume.geometry.getAttribute('color');
      expect(colors.count).toBeGreaterThan(0);
      let varied = false;
      for(let i=1;i<colors.count;i++) if(Math.abs(colors.getX(i)-colors.getX(0))>1e-5){varied=true;break;}
      expect(varied).toBe(true);
      const batch = rig.userData.rigBatch;
      expect(batch.meshes).toHaveLength(1);
      for(let i=0;i<30;i++)syncFarVillagers(root,[n],full,0,0,1/60,0);
      const joints = rig.userData.midJoints;
      expect(Math.abs(joints.legL.hip.rotation.x)).toBeGreaterThan(.001);
      const disposed = vi.fn();
      batch.meshes[0].geometry.addEventListener('dispose',disposed);
      syncFarVillagers(root,[n],full,0,0,1/60,1);
      expect(root.children).toHaveLength(1);
      expect(root.children[0]!.name).toBe('npc-far');
      expect(disposed).toHaveBeenCalled();
      syncFarVillagers(root,[],full,0,0,1/60,1);
      expect(root.children).toHaveLength(0);
    } finally { vi.unstubAllGlobals(); }
  });
});

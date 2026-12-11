"""Review only. Compose pinned candidates into a disposable source tree; no network."""
from pathlib import Path
from hashlib import sha1
import sys

def read(path, expected):
    b = path.read_bytes()
    assert sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==expected, path
    return b.decode()

def once(s, old, new):
    assert s.count(old)==1, old
    return s.replace(old,new)

p=Path(sys.argv[1]); out=Path(sys.argv[2]); assert not out.exists(),out
base=p/'ng06-fullbody-base/client/src/actors'
chain=p/'ng06-chain-review/client/src/actors'
pose=read(chain/'pose.ts','59b4a30303cb2881f8a1f00832fdbd30b05aac57')
ground=read(p/'ng06-adult-anchor-limited.ts','5fb10b8e968879cbe93693969584a094117b439f')
motion=read(chain/'character-motion.ts','19ebafb0e2634b1fa8d1adbcc449659c3620e130')
hero=read(base/'hero-adult.ts','a4cfc17b5ec063c9c30627d8cc996e8972e96c33')
chainGround=read(chain/'grounding.ts','dbe53520c87f04de570b83ca93d2ecfb7319910c')
for n,h in [('pose.ts','27ec97592951d284f80b3da1a0e2b39d169bd6c8'),('grounding.ts','da4f7d6c72524259917da9e6ca723b6b35ea62cc'),('character-motion.ts','c2b0ef6476bd132c0b59c4076133444ca1628abd')]: read(base/n,h)
pose=once(pose,'  foot?: THREE.Object3D;\n','  foot?: THREE.Object3D;\n  /** Authored outsole half-width, bottom Y, heel Z and toe Z in ankle space. */\n  soleBox?: readonly [number,number,number,number];\n')
pose=once(pose,'    this.apply();\n','    this.grounding.releaseAdultSole();\n    this.apply();\n')
# Cache sockets only when chain is instantiated; fail closed on missing/occupied sockets.
pose=once(pose,'  private readonly poseGate = new PoseGate();','  private readonly gaitRight?: THREE.Object3D;\n  private readonly gaitLeft?: THREE.Object3D;\n  private readonly poseGate = new PoseGate();')
pose=once(pose,'    this.root = root;','    this.root = root;\n    if(this.gaitChain){this.gaitRight=root.getObjectByName(\'hero-held-tool\');this.gaitLeft=root.getObjectByName(\'offhand\');}')
pose=once(pose,'      const safe=this.root.name','      const safe=!!this.gaitRight&&!!this.gaitLeft&&!this.gaitRight.children.length&&!this.gaitLeft.children.length&&this.root.name')
method=chainGround[chainGround.index('  /** Signed visual stance bias;'):chainGround.index('  /** IK after FK.')]
ground=once(ground,'  /** IK after FK.',method+'  /** IK after FK.')
hero=once(hero,'    return { hip, knee, foot };','    const soleBox = look.shoes === \'sandals\' ? [0.05,0.005,-0.06,0.20] as const : [0.0575,-0.009,-0.06,0.21] as const;\n    return { hip, knee, foot, soleBox };')
for n,s in [('pose.ts',pose),('grounding.ts',ground),('character-motion.ts',motion),('hero-adult.ts',hero)]:
    dest=out/'client/src/actors'/n;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(s)

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { signposts, type GameState } from '@shared/index.ts';
import { paintedMaterial, boxProject } from './models.ts';
import { getLocale } from '../i18n/index.ts';
import { boardText, signpostBoards } from './signpost-boards.ts'; // ==== WORLD ==== W145 SIGNPOST-NAMES
import { paintSignAtlas, signRows } from './world2/v1-sign-rows.ts';
/** W145: QA for specs (window.__tfSignpostNames): posts, boards, the words painted now, the language, repaints, atlas size. */
export const signpostNamesQa={posts:0,boards:0,texts:[] as string[],locale:'',paints:0,atlas:{W:0,H:0},at:[] as {id:string;x:number;z:number;y:number;yaws:number[]}[]};
if(typeof window!=='undefined')(window as unknown as {__tfSignpostNames?:unknown}).__tfSignpostNames=signpostNamesQa;
/** W145: a W19 board's text area (m): along the board from near the post to before the tip, a little inside its height. */
const TXT={z0:.2,z1:1.34,h:.27,y0:2.35,gap:.48,x:.084};
let mat:THREE.MeshStandardMaterial|null=null;
const ghostMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.6,depthFunc:THREE.GreaterDepth,depthWrite:false});
function part(g:THREE.BufferGeometry,color:string,band:number):THREE.BufferGeometry{
  const c=new THREE.Color(color),n=g.attributes.position!.count,arr=new Float32Array(n*3);for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(arr,3));boxProject(g,1.3,band);if(!g.index)return g;const flat=g.toNonIndexed();g.dispose();return flat;
}
function merge(parts:THREE.BufferGeometry[]):THREE.BufferGeometry{const g=mergeGeometries(parts,false)!;for(const p of parts)p.dispose();return g;}
function buildPost(yaws:number[]):THREE.Mesh{
  const parts:THREE.BufferGeometry[]=[];const post=new THREE.CylinderGeometry(.10,.14,2.8,7);post.translate(0,1.4,0);parts.push(part(post,'#d4af84',0));const cap=new THREE.ConeGeometry(.2,.25,7);cap.translate(0,2.92,0);parts.push(part(cap,'#c4a47b',1));
  const boards=['#fff2d6','#e9d4a8','#f5e5bd'];yaws.slice(0,3).forEach((yaw,i)=>{const board=new THREE.BoxGeometry(.16,.34,1.25);board.translate(0,0,.78);const tip=new THREE.ConeGeometry(.26,.34,3);tip.rotateX(Math.PI/2);tip.rotateZ(Math.PI/2);tip.translate(0,0,1.55);const g=merge([part(board,boards[i]!,1),part(tip,boards[i]!,1)]);g.rotateY(yaw);g.translate(0,2.35-i*.48,0);parts.push(g);});
  const merged=merge(parts);mat??=paintedMaterial('trim_sheet');const mesh=new THREE.Mesh(merged,mat);mesh.castShadow=true;const ghost=new THREE.Mesh(merged,ghostMat);ghost.name='signpost-ghost';ghost.renderOrder=20;mesh.add(ghost);return mesh;
}
export class SignpostLayer{
  readonly group=new THREE.Group();private key='';
  update(state:GameState,heightAt:(x:number,z:number)=>number):void{
    const posts=signposts(state),key=posts.map(s=>`${s.id}:${Math.round(s.x)}:${Math.round(s.z)}`).join('|');if(key===this.key)return;this.key=key;
    for(const c of [...this.group.children]){(c as THREE.Mesh).geometry.dispose();if(c.name==='signpost-names')((c as THREE.Mesh).material as THREE.Material).dispose();this.group.remove(c);}
    // ==== WORLD ==== W19: every post is static, so all of them are ONE mesh + ONE x-ray ghost (was 2 draw calls per post)
    const geos:THREE.BufferGeometry[]=[];
    for(const s of posts){const others=posts.filter(o=>o.id!==s.id).sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z)).map(o=>Math.atan2(o.x-s.x,o.z-s.z));const m=buildPost(others);m.geometry.translate(s.x,heightAt(s.x,s.z),s.z);geos.push(m.geometry);}
    if(geos.length){const m=new THREE.Mesh(merge(geos),mat!);m.castShadow=true;m.name='signposts';const ghost=new THREE.Mesh(m.geometry,ghostMat);ghost.name='signpost-ghost';ghost.renderOrder=20;m.add(ghost);this.group.add(m);}
    const names=this.names(state,heightAt);if(names)this.group.add(names); // ==== WORLD ==== W145
  }
  private tex:THREE.CanvasTexture|null=null;
  /** W145: the words on every board, both faces, as one mesh over one canvas atlas (rows in the W144 true shape); RU/EN repaint. */
  private names(state:GameState,heightAt:(x:number,z:number)=>number):THREE.Mesh|null{
    this.tex?.dispose();this.tex=null;
    const posts=signpostBoards(state),boards=posts.flatMap(p=>p.boards);
    signpostNamesQa.posts=posts.length;signpostNamesQa.boards=boards.length;signpostNamesQa.at=[];
    if(!boards.length||typeof document==='undefined')return null;
    const lay=signRows(boards.map(()=>({w:TXT.z1-TXT.z0,h:TXT.h})));signpostNamesQa.atlas={W:lay.W,H:lay.H};
    const cv=document.createElement('canvas');cv.width=lay.W;cv.height=lay.H;const ctx=cv.getContext('2d');if(!ctx)return null;
    const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;this.tex=tex;
    let painted='';
    const repaint=()=>{const loc=getLocale();if(loc===painted)return;const texts=boards.map(b=>boardText(b,loc==='ru'));paintSignAtlas(ctx,texts,lay,{bg:null,ink:'#f6e8c8',edge:'#2b1a0b'});tex.needsUpdate=true;painted=loc;signpostNamesQa.texts=texts;signpostNamesQa.locale=loc;signpostNamesQa.paints++;};
    repaint();
    const qs:THREE.BufferGeometry[]=[];let row=0;
    for(const p of posts){
      const y=heightAt(p.x,p.z);
      p.boards.forEach((b,i)=>{
        const q=lay.rows[row++]!,v0=1-(q.y+q.h)/lay.H,v1=1-q.y/lay.H;
        for(const side of [1,-1]){ // both faces of the board; each reads left to right from its own side
          const g=new THREE.PlaneGeometry(TXT.z1-TXT.z0,TXT.h);const uv=g.attributes.uv!;
          for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k),v0+uv.getY(k)*(v1-v0));
          g.rotateY(side*Math.PI/2);g.translate(side*TXT.x,TXT.y0-i*TXT.gap,(TXT.z0+TXT.z1)/2);g.rotateY(b.yaw);g.translate(p.x,y,p.z);qs.push(g);
        }
      });
      signpostNamesQa.at.push({id:p.id,x:p.x,z:p.z,y,yaws:p.boards.map(b=>b.yaw)});
    }
    const g=mergeGeometries(qs,false);for(const q of qs)q.dispose();if(!g)return null;
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    m.name='signpost-names';m.renderOrder=1;m.onBeforeRender=repaint;return m;
  }
}

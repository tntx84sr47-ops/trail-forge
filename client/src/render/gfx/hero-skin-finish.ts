import * as THREE from 'three';
import {actorSurfaceMaterial} from './actor-surface-material.ts';
const gauss=(x:number,c:number,r:number)=>Math.exp(-(((x-c)/r)**2));
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
/** Original spatial colour study for the existing hm08 young-adult pilot.
 * Coordinates are head-local metres. These are subtle pigment masks, not a
 * photographed UV albedo. No inference of race, age or skin disease. */
export function heroSkinPigment(x:number,y:number,z:number):[number,number,number]{
 const ax=Math.abs(x),front=clamp((z-.09)/.055);
 const cheek=gauss(ax,.063,.024)*gauss(y,-.014,.036)*front;
 const nose=gauss(x,0,.023)*gauss(y,-.012,.023)*front;
 const lip=gauss(ax,0,.031)*gauss(y,-.065,.012)*clamp((z-.144)/.026);
 const eye=gauss(ax,.042,.023)*gauss(y,.023,.017)*front;
 const ear=gauss(ax,.103,.018)*gauss(y,.003,.048)*(1-front);
 const jaw=gauss(y,-.10,.042)*gauss(ax,.046,.041)*front;
 return [clamp(1-.045*eye-.025*jaw-.08*lip,.7,1),clamp(1-.10*cheek-.09*nose-.22*lip-.09*ear-.10*eye-.035*jaw,.55,1),clamp(1-.075*cheek-.09*nose-.15*lip-.085*ear-.075*eye-.02*jaw,.60,1)];
}
export function finishHeroSkin(g:THREE.BufferGeometry,skin:string,enhanced=true):THREE.MeshStandardMaterial{
 const m=actorSurfaceMaterial('skin','near');m.color.set(skin);
 // Colour fields follow vertices, remain coherent across UV seams and morphs.
 const p=g.getAttribute('position'),rgb=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)rgb.set(heroSkinPigment(p.getX(i),p.getY(i),p.getZ(i)),i*3);
 g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
 m.vertexColors=enhanced;
 // Existing generic normal and roughness maps are retained. Reduce their
 // prominence for a face close-up; original map is shared, never mutated.
 m.normalScale.set(.22,.22);m.roughness=.86;
 return m;
}

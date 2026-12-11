import * as THREE from 'three';
import { shrubGeometry, fernGeometry } from './plant-geometry.ts';
import assert from 'node:assert/strict';
const rows={};for (const [name, f] of [['shrub0',()=>shrubGeometry(0)],['shrub1',()=>shrubGeometry(1)],['shrub2',()=>shrubGeometry(2)],['fern',fernGeometry]]){const g=f();g.computeBoundingBox();const p=g.attributes.position,c=g.attributes.color;assert(p.count%3===0 && p.count===c.count);assert(Array.from(p.array).every(Number.isFinite));rows[name]={positions:Array.from(p.array),colors:Array.from(c.array),bounds:[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()],triangles:p.count/3};g.dispose();}
console.log(JSON.stringify({three:THREE.REVISION,rows}));

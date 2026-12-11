import * as THREE from 'three';
import {createGame,questSites,questSitesV2} from './quest-sites-compiled.js';
import {LanternArtView as Baseline} from './baseline.js';
import {LanternArtView as Candidate} from './candidate.js';
import assert from 'node:assert/strict';
THREE.TextureLoader.prototype.load=function(){return new THREE.Texture()};
let now=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
const results=[];
function create(seed=42,mapId='moontrail',worldV=2){return createGame({seed,mapId,worldV});}
function at(g,id){return (g.state.worldV===2?questSitesV2(g.state.seed,g.state.mapId):questSites(1)).find(s=>s.signal==='lantern:'+id);}
function place(g,id,dx=0){const s=at(g,id);g.state.player.position.x=s.x+dx;g.state.player.position.z=s.z;g.state.player.position.y=g.heightAt(s.x+dx,s.z)+1;return s;}
function tick(v,g,n=1){for(let i=0;i<n;i++){now+=100;v.update(g);}}
function view(v,id){return v.group.getObjectByName('art-'+id+'-lantern-shell')?.parent;}
function error(v,g,id){const p=view(v,id)?.position;const s=at(g,id);return p?Math.hypot(p.x-s.x,p.z-s.z,p.y-g.heightAt(s.x,s.z)):null;}
function events(root){const counts={geo:0,mat:0};root.traverseVisible(o=>{if(!o.isMesh)return;o.geometry.addEventListener('dispose',()=>counts.geo++);o.material.addEventListener('dispose',()=>counts.mat++);});return counts;}
function flag(g,id,on){(g.state.quests??={flags:{}}).flags['unlock:'+id+'_lantern']=on;}
const scenarios={
 'same-world-no-rebuild':(v)=>{const g=create();place(g,'lake');tick(v,g,16);const old=view(v,'lake'),n=v.stats.built;flag(g,'lake',true);tick(v,g,48);return {pass:old===view(v,'lake')&&v.stats.built===n&&v.stats.lit===1,error:error(v,g,'lake')};},
 'new-game-same-key':(v)=>{const g=create(),h=create();place(g,'lake');place(h,'lake');tick(v,g,16);const old=view(v,'lake'),c=events(old);tick(v,h);return {pass:old!==view(v,'lake')&&old.parent===null&&c.geo===3&&c.mat===3,dispose:c};},
 'new-seed-lake':(v)=>{const g=create(42),h=create(43);place(g,'lake');place(h,'lake');tick(v,g,16);const old=view(v,'lake'),c=events(old);tick(v,h,16);const e=error(v,h,'lake');return {pass:e!==null&&e<.001&&old.parent===null&&c.geo===3&&c.mat===3,positionError:e,dispose:c};},
 'new-seed-meadow-height':(v)=>{const g=create(42),h=create(123);place(g,'meadow');place(h,'meadow');tick(v,g,16);const old=view(v,'meadow');tick(v,h,16);const e=error(v,h,'meadow');return {pass:e!==null&&e<.001&&old.parent===null,positionError:e};},
 'moontrail-to-florida':(v)=>{const g=create(42,'moontrail'),h=create(42,'florida');place(g,'lake');place(h,'surf');flag(g,'lake',true);tick(v,g,16);const old=view(v,'lake'),c=events(old);tick(v,h,16);return {pass:old.parent===null&&c.geo===3&&c.mat===3&&!v.stats.sites.lake&&!!v.stats.sites.surf&&v.stats.lit===0,dispose:c,siteKeys:Object.keys(v.stats.sites),lit:v.stats.lit};},
 'florida-to-moontrail':(v)=>{const g=create(42,'florida'),h=create();place(g,'surf');place(h,'lake');tick(v,g,16);const old=v.group.children[0];tick(v,h,16);return {pass:old.parent===null&&!v.stats.sites.surf&&!!view(v,'lake'),siteKeys:Object.keys(v.stats.sites),children:v.group.children.length};},
 'v1-to-v2':(v)=>{const g=create(42,'moontrail',1),h=create();place(g,'lake');place(h,'lake');tick(v,g,16);const old=view(v,'lake');tick(v,h,16);const e=error(v,h,'lake');return {pass:e!==null&&e<.001&&old.parent===null,positionError:e};},
 'same-world-hysteresis':(v)=>{const g=create();place(g,'lake');tick(v,g,16);const old=view(v,'lake'),n=v.stats.built;place(g,'lake',290);tick(v,g,16);const held=view(v,'lake')===old;place(g,'lake',350);tick(v,g,16);const removed=!view(v,'lake');place(g,'lake',0);tick(v,g,16);return {pass:held&&removed&&!!view(v,'lake')&&v.stats.built>=n+1,held,removed};},
 'same-object-map-switch-fixture':(v)=>{const g=create();place(g,'lake');tick(v,g,16);const old=view(v,'lake');g.state.mapId='florida';place(g,'surf');tick(v,g,16);return {pass:old.parent===null&&!v.stats.sites.lake&&!!v.stats.sites.surf,siteKeys:Object.keys(v.stats.sites)};}
};
for(const [variant,C] of [['baseline',Baseline],['candidate',Candidate]]){
 const rows=[];for(const [name,fn] of Object.entries(scenarios)){const v=new C();rows.push({name,...fn(v)});}results.push({variant,passed:rows.filter(r=>r.pass).length,total:rows.length,rows});}
console.log(JSON.stringify({three:THREE.REVISION,results},null,2));assert(results[1].rows.every(r=>r.pass));

import assert from 'node:assert/strict';
import {shoulderCap,shoulderTorso} from '../src/render/gfx/hero-shoulder-fit.mjs';
let cases=0,ratio=0;
for(let i=0;i<=100;i++){
 const a=shoulderCap(i/100,1),b=shoulderCap(i/100,-1),t=shoulderTorso(i/100);
 for(let j=0;j<a.length;j++){assert.equal(a[j][0],-b[j][0]);assert.deepEqual(a[j].slice(1),b[j].slice(1));assert.ok(a[j][3]>0&&a[j][4]>0);if(j){assert.ok(a[j][1]>a[j-1][1]);assert.ok(a[j][3]<a[j-1][3]&&a[j][4]<a[j-1][4]);}cases++;}
 ratio=Math.max(ratio,a.at(-1)[3]*a.at(-1)[4]/(.063*(.88+i/100*.30)*.064*(.88+i/100*.30)));
 for(let j=0;j<t.length;j++){assert.ok(t[j][1]>0&&t[j][2]>0);if(j)assert.ok(t[j][0]>t[j-1][0]);cases++;}
 assert.ok(t[1][1]>t[2][1]&&t[2][1]>t[3][1]);
}
// Terminal cap centre must sit inside the clavicle envelope in neutral pose.
for(let i=0;i<=100;i++){const a=shoulderCap(i/100,1),t=shoulderTorso(i/100),end=a.at(-1);const y=.5+end[1],u=(y-t[2][0])/(t[3][0]-t[2][0]),rx=t[2][1]+(t[3][1]-t[2][1])*u;assert.ok(y>=t[2][0]&&y<=t[3][0]);assert.ok(.3+end[0]+end[3]<rx);}
assert.ok(ratio<.05);console.log({cases,terminalCapAreaRatio:ratio});

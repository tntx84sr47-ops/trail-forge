type Numeric=ArrayLike<number>;
type MutableNumeric=Float32Array|Float64Array|number[];
export function blendDualQuat(out:MutableNumeric,transforms:Numeric,ids:Numeric,weights:Numeric,offset:number):void;
export function rotateQuat(out:MutableNumeric,q:Numeric,x:number,y:number,z:number):void;
export function dualQuatPoint(out:MutableNumeric,q:Numeric,x:number,y:number,z:number):void;
export function packRigidDualQuat(out:MutableNumeric,offset:number,x:number,y:number,z:number,w:number,tx:number,ty:number,tz:number):void;

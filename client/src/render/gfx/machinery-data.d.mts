export type MachineKind='waterwheel'|'sawmill'|'forge'|'crane'|'grainmill'|'loom'|'pump'|'winch';
export type MachineStatus='running'|'idle'|'blocked'|'maintenance'|'unknown';
export interface MachineState {status:MachineStatus;phase:number;revision:number}
export interface MachineTransform {rx?:number;ry?:number;rz?:number;tx?:number;ty?:number;tz?:number}
export interface MachinePart {id:string;pivot:[number,number,number];axis:string;position:number[];color:number[];triangles:number}
export function machineGeometry(kind:MachineKind,tier?:1|2|3):{kind:MachineKind;tier:number;parts:MachinePart[];triangles:number};
export function machinePose(kind:MachineKind,state:MachineState):{valid:boolean;active:boolean;parts:Record<string,MachineTransform>;activity:number};
export function testMachines():{checks:number;models:number;min:number;max:number};

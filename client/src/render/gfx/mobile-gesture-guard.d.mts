export interface TapPoint {x:number;y:number;time:number}
export function shouldSuppressCloseEcho(close:TapPoint|null,press:TapPoint):boolean;
export interface SwipeDecision {allowed:boolean;fromHeader:boolean;interactive:boolean;scrollable:boolean;cancelled:boolean;pointerId:number;startId:number;dx:number;dy:number}
export function swipeCloseDecision(input:SwipeDecision):boolean;
export interface OrbPress {layoutEdit:boolean;modal:boolean;portrait:boolean;hidden:boolean;disabled:boolean;pointerType:string;button:number;activePointer:number|null;pointerId:number}
export function shouldAcceptOrbPress(input:OrbPress):boolean;
export function testGestures():{checks:number};

import type {PerformanceEmotion} from './actor-performance-data.mjs';
export type Vec3=[number,number,number];
export type CinemaAction='arrival'|'offer'|'listen'|'reply'|'look'|'work';
export interface CinemaActor{id:string;role:string;at:Vec3;yaw:number}
export interface CinemaBeat{start:number;end:number;action:CinemaAction;speaker:string|null;emotion:PerformanceEmotion;focus:string;ru?:string;en?:string}
export interface CinemaShot{start:number;end:number;from:Vec3;to:Vec3;target:Vec3;fov:number}
export interface CinemaScene{id:string;title:{ru:string;en:string};duration:number;actors:CinemaActor[];beats:CinemaBeat[];shots:CinemaShot[]}
export const CINEMA_SCENES:CinemaScene[];
export function validateCinema(scene:CinemaScene):string[];
export function cinemaFrame(scene:CinemaScene,time:number,reduced?:boolean):{position:Vec3;target:Vec3;fov:number;beat:CinemaBeat;shot:number};

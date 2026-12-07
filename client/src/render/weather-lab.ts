import type {WorldWeather} from '@shared/world-climate.ts';
export interface WeatherLabPreset {id:string;ru:string;en:string;phase:number;weather:WorldWeather;rainbow?:number}
export const WEATHER_PRESETS:readonly WeatherLabPreset[]=[
 {id:'dawn',ru:'Рассвет',en:'Dawn',phase:.28,weather:'clear'},
 {id:'noon',ru:'Полдень',en:'Noon',phase:.5,weather:'clear'},
 {id:'sunset',ru:'Закат',en:'Sunset',phase:.72,weather:'clear'},
 {id:'night',ru:'Лунная ночь',en:'Moonlit night',phase:0,weather:'clear'},
 {id:'mist',ru:'Утренний туман',en:'Morning mist',phase:.26,weather:'fog'},
 {id:'rain',ru:'Дождь',en:'Rain',phase:.46,weather:'rain'},
 {id:'storm',ru:'Гроза',en:'Storm',phase:.55,weather:'storm'},
 {id:'rainbow',ru:'Радуга',en:'Rainbow',phase:.68,weather:'clear',rainbow:30},
];
export function mountWeatherLab(){
 let preset:WeatherLabPreset|undefined;
 const box=document.createElement('div');box.id='tfWeatherLab';
 Object.assign(box.style,{position:'fixed',left:'8px',top:'8px',zIndex:'1000',background:'rgba(16,25,35,.92)',color:'#fff',padding:'8px',borderRadius:'8px',font:'12px system-ui',display:'flex',flexWrap:'wrap',gap:'5px',maxWidth:'min(390px,85vw)',pointerEvents:'auto'});
 const select=document.createElement('select');select.setAttribute('aria-label','Weather test preset');
 const ru=navigator.language.startsWith('ru');
 const live=document.createElement('option');live.value='live';live.textContent=ru?'Живая погода':'Live weather';select.append(live);
 for(const p of WEATHER_PRESETS){const o=document.createElement('option');o.value=p.id;o.textContent=ru?p.ru:p.en;select.append(o);}
 select.style.minHeight='36px';box.append(select);
 const status=document.createElement('span');status.style.alignSelf='center';box.append(status);
 const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','Close weather lab');close.style.minWidth='36px';close.addEventListener('click',()=>{preset=undefined;box.remove();});box.append(close);
 select.addEventListener('change',()=>{preset=WEATHER_PRESETS.find(p=>p.id===select.value);});
 document.body.append(box);
 return {get preset(){return preset;},report(rain:number,wet:number,fog:number){status.textContent='R '+rain.toFixed(2)+' W '+wet.toFixed(2)+' F '+fog.toFixed(2);}};
}

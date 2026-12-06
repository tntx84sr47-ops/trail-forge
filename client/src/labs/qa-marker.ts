// Local screenshot markup. No network or gameplay mutations.
export function openQaMarker(onSave: (image: string, note: string) => void, frame?: string): () => void {
  const host=document.createElement('div'); host.id='tf-qa-marker';
  host.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#17201e;color:white;font:14px system-ui';
  const root=host.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent='article{height:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:4px;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}button,input,textarea{font:inherit}button{min-height:44px;padding:5px 10px}header,footer{display:flex;flex-wrap:wrap;gap:5px;align-items:center}canvas{display:block;max-width:100%;max-height:100%;touch-action:none;background:#111}main{flex:1;min-height:0;display:grid;place-items:center;overflow:hidden}textarea{width:100%;box-sizing:border-box;min-height:32px}';
  root.append(style);
  const article=document.createElement('article'),header=document.createElement('header'),main=document.createElement('main'),footer=document.createElement('footer');
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;main.append(canvas);
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('QA marker: canvas unavailable');
  const note=document.createElement('textarea');note.placeholder='Что здесь не так?';note.setAttribute('aria-label','Описание дефекта');
  const status=document.createElement('span');status.setAttribute('role','status');
  const file=document.createElement('input');file.type='file';file.accept='image/*';file.setAttribute('aria-label','Выбрать скриншот');
  let background:HTMLImageElement|null=null, disposed=false, active:number|null=null, generation=0;
  type Point={x:number;y:number};type Stroke={color:string;points:Point[]};
  let strokes:Stroke[]=[];let color='#ff3838';
  const paint=()=>{ctx.fillStyle='#111';ctx.fillRect(0,0,canvas.width,canvas.height);if(background)ctx.drawImage(background,0,0,canvas.width,canvas.height);ctx.lineWidth=Math.max(4,canvas.width/180);ctx.lineCap='round';ctx.lineJoin='round';for(const s of strokes){const p=s.points[0];if(!p)continue;ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.beginPath();ctx.moveTo(p.x,p.y);for(const q of s.points.slice(1))ctx.lineTo(q.x,q.y);ctx.stroke();if(s.points.length===1){ctx.beginPath();ctx.arc(p.x,p.y,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}}};
  const load=(src:string,release=()=>{})=>{const token=++generation;const img=new Image();img.onload=()=>{release();if(disposed||token!==generation)return;const scale=Math.min(1,1280/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));background=img;strokes=[];active=null;paint();status.textContent='Обведите дефект';};img.onerror=()=>{release();if(!disposed&&token===generation)status.textContent='Не удалось открыть изображение';};img.src=src;};
  file.addEventListener('change',()=>{const f=file.files?.[0];if(!f)return;if(f.size>25*1024*1024){status.textContent='Файл слишком большой';return;}const url=URL.createObjectURL(f);load(url,()=>URL.revokeObjectURL(url));});
  const point=(e:PointerEvent):Point=>{const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/Math.max(1,r.width))),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/Math.max(1,r.height)))};};
  canvas.addEventListener('pointerdown',e=>{if(!background||active!==null||e.button!==0)return;e.preventDefault();active=e.pointerId;canvas.setPointerCapture(e.pointerId);strokes.push({color,points:[point(e)]});paint();});
  canvas.addEventListener('pointermove',e=>{if(active!==e.pointerId)return;e.preventDefault();const s=strokes[strokes.length-1];if(s&&s.points.length<10000){s.points.push(point(e));paint();}});
  const end=(e:PointerEvent)=>{if(active===e.pointerId)active=null;};
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(event,end);
  const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b;};
  const close=()=>{disposed=true;host.remove();};
  header.append(button('Закрыть',close),button('Отменить штрих',()=>{if(active===null){strokes.pop();paint();}}),button('Красный',()=>{color='#ff3838';}),button('Жёлтый',()=>{color='#ffe23a';}),file);
  footer.append(button('Сохранить отметку',()=>{if(!background||!strokes.length){status.textContent='Выберите изображение и обведите дефект';return;}try{onSave(canvas.toDataURL('image/jpeg',.82),note.value.trim());close();}catch{status.textContent='Не удалось сохранить отметку';}}),status);
  article.append(header,main,note,footer);root.append(article);
  for(const name of ['pointerdown','pointerup','pointermove','touchstart','touchend','touchmove','click','keydown','keyup','wheel','contextmenu'])host.addEventListener(name,e=>e.stopPropagation());
  document.body.append(host);paint();if(frame)load(frame);else status.textContent='Выберите скриншот игры';
  return close;
}

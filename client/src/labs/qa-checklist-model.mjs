/** Deterministic in-game owner QA checklist; never transmits data. */
export const QA_ITEMS = Object.freeze([
  ['boot','Запуск','Мир загружается, без чёрного экрана','World loads without a black screen'],
  ['build','Запуск','Номер сборки виден в паузе','Build SHA is visible in Pause'],
  ['save','Запуск','Сохранение переживает перезапуск','Save survives relaunch'],
  ['move','Управление','Персонаж ходит и поворачивается','Movement and camera controls work'],
  ['action','Управление','Action срабатывает один раз, не зависает','Action triggers once and does not stick'],
  ['tapclose','Управление','Касание мира закрывает открытое окно','Tapping the world closes the open panel'],
  ['firsttap','Управление','Инвентарь и крафт открываются с первого нажатия','Bag and Craft open on first tap'],
  ['hud','Интерфейс','Кнопки и подписи не перекрывают друг друга','HUD buttons and labels do not overlap'],
  ['inventory','Интерфейс','Инвентарь показывает предметы и вес','Inventory displays gear and carry weight'],
  ['map','Интерфейс','Карта и отметки работают','World map and markers work'],
  ['forest','Графика','Лес, трава и деревья без пропаданий','Forest, grass and trees do not disappear'],
  ['water','Графика','Вода, берег и тени выглядят правильно','Water, shoreline and shadows render correctly'],
  ['characters','Графика','Персонаж и NPC без искажений','Player and NPC models are not distorted'],
  ['terrain','Графика','Рельеф не мерцает; предметы не висят','Terrain does not flicker; props do not float'],
  ['gather','Механики','Сбор ресурсов даёт предметы','Gathering grants expected resources'],
  ['gatherpose','Механики','Серп, кирка и нож имеют разные движения','Sickle, pickaxe and knife have distinct poses'],
  ['craft','Механики','Крафт и очередь работают','Crafting and queue work'],
  ['building','Механики','Строительство размещает объект','Building places a structure'],
  ['horse','Механики','Лошадь вызывается, движение и сумка работают','Mount summon, riding and saddlebag work'],
  ['npcs','Живой мир','NPC работают, говорят, машут и отдыхают','NPCs work, talk, wave and rest'],
  ['boss','Живой мир','Враги и боссы двигаются и атакуют','Mobs and bosses move and attack'],
  ['audio','Звук','Звуки шагов, мира и действий слышны','Footsteps, ambience and action SFX are audible'],
  ['multiplayer','Онлайн','Два игрока видят действия друг друга','Two players see synchronized actions'],
  ['stability','Стабильность','Нет сильных зависаний, перегрева, вылетов','No prolonged freezes, overheating or crashes']
]);
export const QA_STATUSES = Object.freeze(['todo','pass','fail','na']);
export function normalizeQa(raw){
 const source = raw && typeof raw==='object' ? raw : {};
 const allowed = new Set(QA_STATUSES);
 const checks={};
 for(const [id] of QA_ITEMS)checks[id]=allowed.has(source.checks?.[id])?source.checks[id]:'todo';
 return {checks,unexpected:Array.isArray(source.unexpected)?source.unexpected.filter(x=>x&&typeof x==='object').slice(0,40).map(x=>({
   title:String(x.title||'').slice(0,160),actual:String(x.actual||'').slice(0,1200),expected:String(x.expected||'').slice(0,600),
   steps:String(x.steps||'').slice(0,1200),severity:['low','medium','high','blocker'].includes(x.severity)?x.severity:'medium'
 })).filter(x=>x.title):[],notes:String(source.notes||'').slice(0,3000)};
}
export function qaSummary(state){
 const s=normalizeQa(state);const count={pass:0,fail:0,na:0,todo:0};
 for(const v of Object.values(s.checks))count[v]++;
 return {...count,total:QA_ITEMS.length,checked:count.pass+count.fail+count.na};
}
export function qaReport(state,meta){
 const s=normalizeQa(state),summary=qaSummary(s);
 return {schema:'TF-QA-1',time:new Date().toISOString(),build:String(meta.build||'unknown').slice(0,40),
  platform:String(meta.platform||'unknown').slice(0,70),viewport:String(meta.viewport||'').slice(0,50),
  quality:String(meta.quality||'').slice(0,40),summary,checks:QA_ITEMS.map(([id,group,ru,en])=>({
    id,group,expectation:ru,status:s.checks[id],en
  })),unexpected:s.unexpected,notes:s.notes};
}
export function qaMarkdown(report){
 const rows=report.checks.map(x=>'['+({pass:'✓',fail:'✕',na:'—',todo:' '}[x.status]||' ')+'] '+x.group+' / '+x.expectation).join('\n');
 const issues=report.unexpected.map((x,i)=>'\n'+(i+1)+'. ['+x.severity+'] '+x.title+'\n   Факт: '+x.actual+'\n   Ожидалось: '+x.expected+'\n   Повторить: '+x.steps).join('\n');
 return '# Trail Frontier · QA\nBuild: '+report.build+'\nDevice: '+report.platform+' · '+report.viewport+'\nQuality: '+report.quality+'\nTime: '+report.time+
 '\nCompleted: '+report.summary.checked+'/'+report.summary.total+' · OK '+report.summary.pass+' · Failed '+report.summary.fail+' · N/A '+report.summary.na+
 '\n\n'+rows+'\n\nUnexpected:\n'+(issues||'Нет записей')+'\n\nNotes:\n'+report.notes;
}

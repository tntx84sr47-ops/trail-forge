// NPC-IDENTITY-1: independent reference only. No runtime or schema edits.
// Stable names require saved identity records and globally non-reused NPC IDs.
const pools={
  "f": [
    [
      "Агата",
      "Agatha"
    ],
    [
      "Алина",
      "Alina"
    ],
    [
      "Амира",
      "Amira"
    ],
    [
      "Анна",
      "Anna"
    ],
    [
      "Беатриса",
      "Beatrice"
    ],
    [
      "Вера",
      "Vera"
    ],
    [
      "Галина",
      "Galina"
    ],
    [
      "Далия",
      "Dalia"
    ],
    [
      "Елена",
      "Elena"
    ],
    [
      "Ева",
      "Eva"
    ],
    [
      "Злата",
      "Zlata"
    ],
    [
      "Ирина",
      "Irina"
    ],
    [
      "Клара",
      "Clara"
    ],
    [
      "Лада",
      "Lada"
    ],
    [
      "Лейла",
      "Leila"
    ],
    [
      "Лина",
      "Lina"
    ],
    [
      "Луиза",
      "Louise"
    ],
    [
      "Майя",
      "Maya"
    ],
    [
      "Марина",
      "Marina"
    ],
    [
      "Мира",
      "Mira"
    ],
    [
      "Надя",
      "Nadia"
    ],
    [
      "Нина",
      "Nina"
    ],
    [
      "Ольга",
      "Olga"
    ],
    [
      "Полина",
      "Polina"
    ],
    [
      "Сара",
      "Sara"
    ],
    [
      "Селина",
      "Selina"
    ],
    [
      "София",
      "Sofia"
    ],
    [
      "Тамара",
      "Tamara"
    ],
    [
      "Элина",
      "Elina"
    ],
    [
      "Юлия",
      "Julia"
    ],
    [
      "Яна",
      "Yana"
    ],
    [
      "Эмма",
      "Emma"
    ]
  ],
  "m": [
    [
      "Алексей",
      "Alexei"
    ],
    [
      "Антон",
      "Anton"
    ],
    [
      "Артур",
      "Arthur"
    ],
    [
      "Бен",
      "Ben"
    ],
    [
      "Вадим",
      "Vadim"
    ],
    [
      "Виктор",
      "Victor"
    ],
    [
      "Гавриил",
      "Gabriel"
    ],
    [
      "Даниил",
      "Daniel"
    ],
    [
      "Денис",
      "Denis"
    ],
    [
      "Егор",
      "Yegor"
    ],
    [
      "Иван",
      "Ivan"
    ],
    [
      "Илья",
      "Ilya"
    ],
    [
      "Кирилл",
      "Kirill"
    ],
    [
      "Лев",
      "Lev"
    ],
    [
      "Леон",
      "Leon"
    ],
    [
      "Лука",
      "Luka"
    ],
    [
      "Марк",
      "Mark"
    ],
    [
      "Матвей",
      "Matvei"
    ],
    [
      "Милан",
      "Milan"
    ],
    [
      "Михаил",
      "Mikhail"
    ],
    [
      "Никита",
      "Nikita"
    ],
    [
      "Олег",
      "Oleg"
    ],
    [
      "Оскар",
      "Oscar"
    ],
    [
      "Павел",
      "Pavel"
    ],
    [
      "Роман",
      "Roman"
    ],
    [
      "Семён",
      "Semyon"
    ],
    [
      "Стефан",
      "Stefan"
    ],
    [
      "Теодор",
      "Theodore"
    ],
    [
      "Феликс",
      "Felix"
    ],
    [
      "Юрий",
      "Yuri"
    ],
    [
      "Яков",
      "Yakov"
    ],
    [
      "Ян",
      "Yan"
    ]
  ]
};
const surnames=[
  [
    "Берест",
    "Berest"
  ],
  [
    "Ветров",
    "Vetrov"
  ],
  [
    "Гранит",
    "Granit"
  ],
  [
    "Долин",
    "Dolin"
  ],
  [
    "Ельник",
    "Yelnik"
  ],
  [
    "Журавль",
    "Zhuravl"
  ],
  [
    "Зорин",
    "Zorin"
  ],
  [
    "Камыш",
    "Kamysh"
  ],
  [
    "Кленов",
    "Klenov"
  ],
  [
    "Лесов",
    "Lesov"
  ],
  [
    "Мельник",
    "Melnik"
  ],
  [
    "Мостов",
    "Mostov"
  ],
  [
    "Орех",
    "Orekh"
  ],
  [
    "Полянин",
    "Polyanin"
  ],
  [
    "Речной",
    "Rechnoy"
  ],
  [
    "Рыбин",
    "Rybin"
  ],
  [
    "Садов",
    "Sadov"
  ],
  [
    "Северин",
    "Severin"
  ],
  [
    "Сокол",
    "Sokol"
  ],
  [
    "Степной",
    "Stepnoy"
  ],
  [
    "Тихон",
    "Tikhon"
  ],
  [
    "Утес",
    "Utes"
  ],
  [
    "Холм",
    "Kholm"
  ],
  [
    "Цветов",
    "Tsvetov"
  ],
  [
    "Чайка",
    "Chaika"
  ],
  [
    "Штиль",
    "Shtil"
  ],
  [
    "Яров",
    "Yarov"
  ],
  [
    "Рубеж",
    "Rubezh"
  ],
  [
    "Рябин",
    "Ryabin"
  ],
  [
    "Лугов",
    "Lugov"
  ],
  [
    "Рощин",
    "Roshchin"
  ],
  [
    "Кедр",
    "Kedr"
  ]
];
const roles={
  "lumberjack": [
    "Лесоруб",
    "Lumberjack"
  ],
  "mason": [
    "Каменщик",
    "Mason"
  ],
  "forager": [
    "Собиратель",
    "Forager"
  ],
  "hunter": [
    "Охотник",
    "Hunter"
  ],
  "fisher": [
    "Рыбак",
    "Fisher"
  ],
  "farmer": [
    "Фермер",
    "Farmer"
  ],
  "porter": [
    "Грузчик",
    "Porter"
  ],
  "builder": [
    "Строитель",
    "Builder"
  ],
  "trader": [
    "Торговец",
    "Trader"
  ],
  "guard": [
    "Страж",
    "Guard"
  ],
  "child": [
    "Ребёнок",
    "Child"
  ],
  "elder": [
    "Старейшина",
    "Elder"
  ]
};
const canon={
  "marta": [
    "Марта",
    "Marta"
  ],
  "saveliy": [
    "Дед Савелий",
    "Grandpa Saveliy"
  ],
  "greta": [
    "Грета",
    "Greta"
  ],
  "boris": [
    "Бригадир Борис",
    "Foreman Boris"
  ],
  "rosa": [
    "Рейнджер Роза",
    "Ranger Rosa"
  ],
  "iva": [
    "Ива",
    "Iva"
  ],
  "soot": [
    "Капитан Сажа",
    "Captain Soot"
  ],
  "fisher": [
    "Рыбак Тимофей",
    "Timothy the fisher"
  ],
  "hero": [
    "Папа",
    "Dad"
  ],
  "jacqueline": [
    "Жаклин",
    "Jacqueline"
  ],
  "adam": [
    "Адам",
    "Adam"
  ]
};
const traits=[
  [
    "patient",
    "Терпеливый",
    "Patient"
  ],
  [
    "curious",
    "Любознательный",
    "Curious"
  ],
  [
    "practical",
    "Практичный",
    "Practical"
  ],
  [
    "witty",
    "Остроумный",
    "Witty"
  ],
  [
    "reserved",
    "Сдержанный",
    "Reserved"
  ],
  [
    "generous",
    "Щедрый",
    "Generous"
  ],
  [
    "methodical",
    "Методичный",
    "Methodical"
  ],
  [
    "inventive",
    "Изобретательный",
    "Inventive"
  ]
];
function identityRegistry(seed, residents, existing={}){
 if(!Number.isSafeInteger(seed)||!Array.isArray(residents))throw Error("invalid world");
 const result=Object.assign(Object.create(null),existing),used=new Set();
 const key=p=>p.name.ru+"|"+p.name.en;
 for(const [id,p] of Object.entries(existing)){
  if(!p||p.id!==id||typeof p.name?.ru!=="string"||typeof p.name?.en!=="string")throw Error("bad existing identity");
  if(used.has(key(p)))throw Error("duplicate saved name");used.add(key(p))
 }
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
 const ids=new Set();
 for(const n of [...residents].sort((a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0)){
  if(typeof n.id!=="string"||!n.id||ids.has(n.id))throw Error("duplicate or invalid npc id");ids.add(n.id);
  if(Object.hasOwn(result,n.id))continue;
  if(n.canonId){const c=canon[n.canonId];if(!Object.hasOwn(canon,n.canonId))throw Error("unknown canon");const p={id:n.id,version:1,name:{ru:c[0],en:c[1]},canonId:n.canonId};if(used.has(key(p)))throw Error("duplicate canon binding");result[n.id]=p;used.add(key(p));continue}
  if(!Object.hasOwn(pools,n.gender))throw Error("unknown gender in legacy DTO");
  const pool=pools[n.gender],origin=String(n.villageId||"unknown"),h=hash(seed+":"+n.id+":"+origin),count=pool.length*surnames.length;let p;
  for(let j=0;j<count;j++){
   const slot=(h+j)%count,given=pool[slot%pool.length],family=surnames[Math.floor(slot/pool.length)];
   const candidate={id:n.id,version:1,origin,name:{ru:given[0]+" "+family[0],en:given[1]+" "+family[1]},given:{ru:given[0],en:given[1]},trait:traits[hash("trait:"+seed+":"+n.id)%traits.length][0],appearanceSeed:hash("look:"+seed+":"+n.id)};
   if(!used.has(key(candidate))){p=candidate;break}
  }
  if(!p)throw Error("name pool exhausted; expand catalog version");
  result[n.id]=p;used.add(key(p))
 }
 return result
}
function inspectNpc(n,identity){
 if(!identity||identity.id!==n.id)throw Error("identity mismatch");
 const role=Object.hasOwn(roles,n.profession)?roles[n.profession]:null;
 const realHp=Number.isFinite(n.hp)&&Number.isFinite(n.maxHp)&&n.maxHp>0?{hp:Math.max(0,Math.min(n.hp,n.maxHp)),maxHp:n.maxHp}:null;
 return {id:n.id,name:identity.name,role:role?{ru:role[0],en:role[1]}:null,health:realHp,level:Number.isSafeInteger(n.level)&&n.level>0?n.level:null,canOfferEmployment:n.profession!=="child"&&n.role!=="child"&&n.role!=="elder"&&n.profession!=="elder"&&!n.hostile&&n.knockedOutT===0&&n.hiredT===0&&role!==null};
}
function tests(){
 let checks=0;const ok=(v,msg)=>{if(!v)throw Error(msg);checks++};const bad=fn=>{let thrown=false;try{fn()}catch{thrown=true}ok(thrown,"expected reject")};
 const regions=["lakeside","meadow","ridge","forest","florida-coast"];
 for(let seed=1;seed<=20;seed++){
  const rows=Array.from({length:300},(_,i)=>({id:"n"+i,gender:i%2?"m":"f",villageId:regions[i%5],profession:"farmer",role:"rancher",hp:55,maxHp:55,hiredT:0,knockedOutT:0,hostile:false}));
  const a=identityRegistry(seed,rows),b=identityRegistry(seed,rows.slice().reverse());ok(JSON.stringify(a)===JSON.stringify(b),"order stability");ok(new Set(Object.values(a).map(x=>x.name.ru)).size===300,"ru uniqueness");ok(new Set(Object.values(a).map(x=>x.name.en)).size===300,"en uniqueness");
  const saved=JSON.parse(JSON.stringify(a)),changed=rows.map(n=>({...n,villageId:"forest",profession:"mason"}));const c=identityRegistry(seed,changed,saved);ok(JSON.stringify(c)===JSON.stringify(a),"migration/job does not rename");const d=identityRegistry(seed,[{id:"n500",gender:"f",villageId:"ridge"}],c);ok(Object.keys(d).length===301&&d.n0.name.ru===a.n0.name.ru,"incremental");
  const profile=inspectNpc(rows[0],a.n0);ok(profile.health.hp===55&&profile.level===null&&profile.canOfferEmployment,"true state, no fake level");ok(!inspectNpc({...rows[0],profession:"child"},a.n0).canOfferEmployment,"no child hire");ok(!inspectNpc({...rows[0],hiredT:1},a.n0).canOfferEmployment,"no second hire");ok(inspectNpc({...rows[0],hp:NaN},a.n0).health===null,"unknown health");
 }
 const a=identityRegistry(1,[{id:"story-marta",canonId:"marta"}]);ok(a["story-marta"].name.ru==="Марта","canon");bad(()=>identityRegistry(1,[{id:"a",canonId:"marta"},{id:"b",canonId:"marta"}]));bad(()=>identityRegistry(1,[{id:"a",gender:"f"},{id:"a",gender:"m"}]));bad(()=>identityRegistry(1,[{id:"a",canonId:"toString"}]));return checks
}
console.log("identity assertions:",tests());
export {identityRegistry,inspectNpc,tests};

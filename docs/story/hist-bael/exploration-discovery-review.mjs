// HIST-EXPLORATION review-only, copied normalized source body and actual static POI data.
// Main eb7f5c1149c57f01d252fda420f2c4a0b332918d; travel 26c0311900a05123a31c6f2a17eb2fef1712c32f; data 566090decf33fca3904b9d5405588c851125fda9.
// Synthetic state; no real movement, map filtering, serialization, XP, UI or network tested.
// map-tag and nonfinite diagnostics do not establish reachable live defects.
const WORLD_MAP={
  "poi": [
    {
      "id": "moon_grotto",
      "kind": "dungeon_entrance",
      "x": 255,
      "z": -195,
      "radius": 12,
      "region": "lake",
      "chapter": 3,
      "mapId": "moontrail",
      "signal": "poi:moon_grotto",
      "dungeon": "flooded_shrine",
      "approach": "shore stair at grotto_bank; submerged chamber after entry"
    },
    {
      "id": "breakwood_ruins",
      "kind": "ruins",
      "x": -440,
      "z": -120,
      "radius": 14,
      "region": "forest",
      "chapter": 5,
      "mapId": "moontrail",
      "signal": "poi:breakwood_ruins"
    },
    {
      "id": "root_caves",
      "kind": "dungeon_entrance",
      "x": -380,
      "z": -400,
      "radius": 12,
      "region": "forest",
      "chapter": 6,
      "mapId": "moontrail",
      "signal": "poi:root_caves",
      "dungeon": "root_caves"
    },
    {
      "id": "cart_tracks",
      "kind": "trail",
      "x": -125,
      "z": 260,
      "radius": 15,
      "region": "meadow",
      "chapter": 7,
      "mapId": "moontrail",
      "signal": "poi:cart_tracks"
    },
    {
      "id": "summit_trail",
      "kind": "trail",
      "x": -665,
      "z": -510,
      "radius": 15,
      "region": "ridge",
      "chapter": 10,
      "mapId": "moontrail",
      "signal": "poi:summit_trail"
    },
    {
      "id": "galleon",
      "kind": "dungeon_entrance",
      "x": 735,
      "z": 470,
      "radius": 16,
      "region": "lighthouse",
      "chapter": 13,
      "mapId": "florida",
      "signal": "poi:galleon",
      "dungeon": "sunken_galleon",
      "approach": "tide gate from reef_pier; offshore marker"
    },
    {
      "id": "crew_fort",
      "kind": "dungeon_entrance",
      "x": 735,
      "z": 240,
      "radius": 14,
      "region": "lighthouse",
      "chapter": 14,
      "mapId": "florida",
      "signal": "poi:crew_fort",
      "dungeon": "soot_fort"
    },
    {
      "id": "sink",
      "kind": "dungeon_entrance",
      "x": 620,
      "z": 670,
      "radius": 16,
      "region": "lighthouse",
      "chapter": 15,
      "mapId": "florida",
      "signal": "poi:sink",
      "dungeon": "the_sink"
    },
    {
      "id": "moon_glade",
      "kind": "dungeon_entrance",
      "x": -75,
      "z": 540,
      "radius": 16,
      "region": "meadow",
      "chapter": 16,
      "mapId": "moontrail",
      "signal": "poi:moon_glade",
      "dungeon": "moon_glade"
    },
    {
      "id": "old_mines",
      "kind": "dungeon_entrance",
      "x": -650,
      "z": -385,
      "radius": 12,
      "region": "ridge",
      "chapter": 9,
      "mapId": "moontrail",
      "dungeon": "old_mines"
    },
    {
      "id": "mangrove_maze",
      "kind": "dungeon_entrance",
      "x": 530,
      "z": 465,
      "radius": 12,
      "region": "lighthouse",
      "chapter": 12,
      "mapId": "florida",
      "dungeon": "mangrove_maze"
    },
    {
      "id": "hay_hill",
      "kind": "festival",
      "x": -420,
      "z": 300,
      "radius": 22,
      "region": "meadow",
      "chapter": 8,
      "mapId": "moontrail"
    },
    {
      "id": "ferry_landing",
      "kind": "transport",
      "x": 62,
      "z": -41,
      "radius": 12,
      "region": "lake",
      "chapter": 1,
      "mapId": "moontrail",
      "dynamicAnchor": "story.sites.bridge"
    },
    {
      "id": "il_lake",
      "kind": "story_boss",
      "x": 104,
      "z": -69,
      "radius": 15,
      "region": "lake",
      "chapter": 2,
      "mapId": "moontrail",
      "dynamicAnchor": "story.sites.il"
    },
    {
      "id": "sawmill",
      "kind": "worksite",
      "x": -345,
      "z": -212,
      "radius": 14,
      "region": "forest",
      "chapter": 4,
      "mapId": "moontrail"
    },
    {
      "id": "scout_camp",
      "kind": "story_encounter",
      "x": -90,
      "z": 285,
      "radius": 10,
      "region": "meadow",
      "chapter": 7,
      "mapId": "moontrail"
    },
    {
      "id": "horse_chase",
      "kind": "track",
      "x": -125,
      "z": 260,
      "radius": 20,
      "region": "meadow",
      "chapter": 7,
      "mapId": "moontrail",
      "route": [
        "cart_tracks",
        "south_fork",
        "return_fork"
      ]
    },
    {
      "id": "coast_shelter",
      "kind": "shelter",
      "x": 438,
      "z": 282,
      "radius": 12,
      "region": "lighthouse",
      "chapter": 11,
      "mapId": "florida"
    },
    {
      "id": "surf_lighthouse",
      "kind": "landmark",
      "x": 810,
      "z": 345,
      "radius": 16,
      "region": "lighthouse",
      "chapter": 14,
      "mapId": "florida"
    },
    {
      "id": "fort_pen",
      "kind": "rescue",
      "x": 748,
      "z": 255,
      "radius": 10,
      "region": "lighthouse",
      "chapter": 14,
      "mapId": "florida",
      "space": "soot_fort"
    },
    {
      "id": "mine_cart_rail",
      "kind": "rail",
      "x": -650,
      "z": -385,
      "radius": 10,
      "region": "ridge",
      "chapter": 9,
      "mapId": "moontrail",
      "space": "old_mines"
    },
    {
      "id": "mangrove_canoe",
      "kind": "transport",
      "x": 530,
      "z": 465,
      "radius": 12,
      "region": "lighthouse",
      "chapter": 12,
      "mapId": "florida"
    },
    {
      "id": "festival_square",
      "kind": "festival",
      "x": 335,
      "z": -105,
      "radius": 20,
      "region": "lake",
      "chapter": 17,
      "mapId": "moontrail"
    },
    {
      "id": "camp_fern_circle",
      "kind": "discovery",
      "x": -75,
      "z": -65,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Круг папоротников",
      "purposeRu": "Тихое место для первого семейного снимка.",
      "optional": true
    },
    {
      "id": "quiet_pebbles",
      "kind": "discovery",
      "x": 44,
      "z": -108,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Камни Тихой",
      "purposeRu": "Гладкие камни у ручья; музейный образец.",
      "optional": true
    },
    {
      "id": "reed_hide",
      "kind": "discovery",
      "x": 305,
      "z": 28,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Камышовое укрытие",
      "purposeRu": "Наблюдение за водоплавающими птицами.",
      "optional": true
    },
    {
      "id": "marta_table",
      "kind": "discovery",
      "x": 355,
      "z": -130,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Длинный стол Марты",
      "purposeRu": "Место бытовых сцен и отдыха.",
      "optional": true
    },
    {
      "id": "fisher_jetty",
      "kind": "discovery",
      "x": 288,
      "z": -88,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Рыбачий настил",
      "purposeRu": "Рыбалка и следы старой лодки.",
      "optional": true
    },
    {
      "id": "lake_view",
      "kind": "discovery",
      "x": 340,
      "z": -225,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Скамья над озером",
      "purposeRu": "Вид на отражение Фонаря после главы 3.",
      "optional": true
    },
    {
      "id": "old_mooring",
      "kind": "discovery",
      "x": 187,
      "z": -245,
      "radius": 8,
      "region": "lake",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Старая пристань",
      "purposeRu": "Потёртые верёвки, история перевозчиков.",
      "optional": true
    },
    {
      "id": "pine_arch",
      "kind": "discovery",
      "x": -140,
      "z": -130,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Сосновая арка",
      "purposeRu": "Силуэт входа в бор, понятный ориентир.",
      "optional": true
    },
    {
      "id": "saveliy_bench",
      "kind": "discovery",
      "x": -330,
      "z": -250,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Верстак Савелия",
      "purposeRu": "Ремесленные этюды и шутки.",
      "optional": true
    },
    {
      "id": "resin_tree",
      "kind": "discovery",
      "x": -390,
      "z": -315,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Смоляная сосна",
      "purposeRu": "Музейная находка, ароматный визуальный акцент.",
      "optional": true
    },
    {
      "id": "woodpecker_log",
      "kind": "discovery",
      "x": -435,
      "z": -285,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Дятловое бревно",
      "purposeRu": "Наблюдение за лесной птицей.",
      "optional": true
    },
    {
      "id": "stormfallen_oak",
      "kind": "discovery",
      "x": -475,
      "z": -75,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Поваленный дуб",
      "purposeRu": "Короткая безопасная петля и вид на лагерь.",
      "optional": true
    },
    {
      "id": "fern_pool",
      "kind": "discovery",
      "x": -260,
      "z": -360,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Папоротниковая лужица",
      "purposeRu": "Контрастный свет, отражения.",
      "optional": true
    },
    {
      "id": "old_carpenter_stones",
      "kind": "discovery",
      "x": -410,
      "z": -190,
      "radius": 8,
      "region": "forest",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Камни старой мастерской",
      "purposeRu": "Следы труда прошлых хранителей.",
      "optional": true
    },
    {
      "id": "greta_paddock",
      "kind": "discovery",
      "x": -312,
      "z": 180,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Загон Греты",
      "purposeRu": "Знакомство с лошадьми без обязательных гонок.",
      "optional": true
    },
    {
      "id": "wildflower_strip",
      "kind": "discovery",
      "x": -160,
      "z": 110,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Полоса цветов",
      "purposeRu": "Пикник Жаклин и Адама.",
      "optional": true
    },
    {
      "id": "windmill_view",
      "kind": "discovery",
      "x": -345,
      "z": 250,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Вид на мельницу",
      "purposeRu": "Открытый силуэт и история ярмарки.",
      "optional": true
    },
    {
      "id": "hay_bales",
      "kind": "discovery",
      "x": -375,
      "z": 150,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Сенные тюки",
      "purposeRu": "Небольшая бытовая комедия.",
      "optional": true
    },
    {
      "id": "butterfly_hollow",
      "kind": "discovery",
      "x": -100,
      "z": 355,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Лощина бабочек",
      "purposeRu": "Фото и короткая передышка.",
      "optional": true
    },
    {
      "id": "sunset_rock",
      "kind": "discovery",
      "x": -500,
      "z": 225,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Камень заката",
      "purposeRu": "Вид на западный склон.",
      "optional": true
    },
    {
      "id": "old_gatepost",
      "kind": "discovery",
      "x": -465,
      "z": 345,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Ярмарочный столб",
      "purposeRu": "Старая отметка уровня ограды.",
      "optional": true
    },
    {
      "id": "boris_measure",
      "kind": "discovery",
      "x": -560,
      "z": -395,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Мерная рейка Бориса",
      "purposeRu": "Шутка про точность и музейный предмет.",
      "optional": true
    },
    {
      "id": "quartz_outcrop",
      "kind": "discovery",
      "x": -700,
      "z": -410,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Кварцевый выступ",
      "purposeRu": "Минеральный образец, контрастный камень.",
      "optional": true
    },
    {
      "id": "switchback_view",
      "kind": "discovery",
      "x": -665,
      "z": -540,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Вид с серпантина",
      "purposeRu": "Проверка силуэта озера и маяка.",
      "optional": true
    },
    {
      "id": "old_bridge_end",
      "kind": "discovery",
      "x": -490,
      "z": -490,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Опора старого моста",
      "purposeRu": "История пути, не новый квест.",
      "optional": true
    },
    {
      "id": "alpine_bench",
      "kind": "discovery",
      "x": -745,
      "z": -575,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Горная лавка",
      "purposeRu": "Безопасный вид на долину.",
      "optional": true
    },
    {
      "id": "rock_echo",
      "kind": "discovery",
      "x": -775,
      "z": -355,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Каменное эхо",
      "purposeRu": "Звуковое открытие без триггера боя.",
      "optional": true
    },
    {
      "id": "ridge_snowline",
      "kind": "discovery",
      "x": -800,
      "z": -675,
      "radius": 8,
      "region": "ridge",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Снежная кромка",
      "purposeRu": "Редкая холодная погода, визуальный контраст.",
      "optional": true
    },
    {
      "id": "rosa_bird_hide",
      "kind": "discovery",
      "x": 460,
      "z": 304,
      "radius": 8,
      "region": "lighthouse",
      "chapter": null,
      "mapId": "florida",
      "nameRu": "Укрытие Розы",
      "purposeRu": "Наблюдение за пеликанами.",
      "optional": true
    },
    {
      "id": "salt_grass",
      "kind": "discovery",
      "x": 615,
      "z": 305,
      "radius": 8,
      "region": "lighthouse",
      "chapter": null,
      "mapId": "florida",
      "nameRu": "Солёная трава",
      "purposeRu": "Музейная находка и смена биома.",
      "optional": true
    },
    {
      "id": "shell_beach",
      "kind": "discovery",
      "x": 645,
      "z": 405,
      "radius": 8,
      "region": "lighthouse",
      "chapter": null,
      "mapId": "florida",
      "nameRu": "Ракушечный пляж",
      "purposeRu": "Пустые раковины, наблюдение прилива.",
      "optional": true
    },
    {
      "id": "mangrove_window",
      "kind": "discovery",
      "x": 565,
      "z": 510,
      "radius": 8,
      "region": "lighthouse",
      "chapter": null,
      "mapId": "florida",
      "nameRu": "Окно в манграх",
      "purposeRu": "Вид на каноэ и водный лабиринт.",
      "optional": true
    },
    {
      "id": "old_buoy",
      "kind": "discovery",
      "x": 700,
      "z": 400,
      "radius": 8,
      "region": "lighthouse",
      "chapter": null,
      "mapId": "florida",
      "nameRu": "Старый буй",
      "purposeRu": "История навигации и маяка.",
      "optional": true
    },
    {
      "id": "karst_window",
      "kind": "discovery",
      "x": 565,
      "z": 620,
      "radius": 8,
      "region": "lighthouse",
      "chapter": null,
      "mapId": "florida",
      "nameRu": "Карстовое окно",
      "purposeRu": "Безопасная площадка над известняком.",
      "optional": true
    },
    {
      "id": "moon_picnic",
      "kind": "discovery",
      "x": -145,
      "z": 475,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Лунная скамья",
      "purposeRu": "Семейный пикник на обратном пути.",
      "optional": true
    },
    {
      "id": "glade_memory",
      "kind": "discovery",
      "x": -10,
      "z": 500,
      "radius": 8,
      "region": "meadow",
      "chapter": null,
      "mapId": "moontrail",
      "nameRu": "Камень памяти",
      "purposeRu": "Визуальный отголосок страниц Ивы, без дубликата наград.",
      "optional": true
    }
  ]
};
const POI_DISCOVER_RADIUS=45;
const poiKey=id=>`poi:${id}`;
function updatePoiDiscovery(state) {
  if (state.worldV !== 2) return [];
  const known = (state.discovered ??= ['camp']);
  const p = state.player.position;
  const found = [];
  for (const poi of WORLD_MAP.poi) {
    if (poi.dynamicAnchor) continue;
    if (Math.hypot(poi.x - p.x, poi.z - p.z) > POI_DISCOVER_RADIUS + (poi.radius ?? 0)) continue;
    const k = poiKey(poi.id);
    if (known.includes(k)) continue;
    known.push(k);
    found.push(poi.id);
  }
  return found;
}
function run(){
 const cases=[];const add=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 const fixture=(x,z,mapId="moontrail",worldV=2)=>({worldV,mapId,discovered:["camp"],player:{position:{x,z}}});
 const p=WORLD_MAP.poi.find(x=>!x.dynamicAnchor&&x.mapId==="moontrail"),f=WORLD_MAP.poi.find(x=>!x.dynamicAnchor&&x.mapId==="florida");
 let s=fixture(p.x,p.z);let got=updatePoiDiscovery(s);add("first discovery",got.includes(p.id)&&s.discovered.includes(poiKey(p.id)));
 add("repeat no new key",updatePoiDiscovery(s).length===0&&new Set(s.discovered).size===s.discovered.length);
 add("v1 excluded",updatePoiDiscovery(fixture(p.x,p.z,"moontrail",1)).length===0);
 s=fixture(f.x,f.z,"moontrail");got=updatePoiDiscovery(s);add("foreign map tag not filtered by copied helper",got.includes(f.id),true);
 s=fixture(NaN,0);got=updatePoiDiscovery(s);add("nonfinite coordinate bypasses distance comparison",got.length===WORLD_MAP.poi.filter(p=>!p.dynamicAnchor).length,true);
 add("dynamic anchors still skipped",WORLD_MAP.poi.filter(p=>p.dynamicAnchor).every(p=>!got.includes(p.id)));
 s=fixture(p.x+45+(p.radius??0),p.z);add("exact boundary",updatePoiDiscovery(s).includes(p.id));
 s=fixture(p.x+45+(p.radius??0)+.01,p.z);add("beyond boundary",!updatePoiDiscovery(s).includes(p.id));
 s=fixture(p.x,p.z);s.discovered.push(poiKey(p.id));add("shared saved key not rewarded again by discovery helper",!updatePoiDiscovery(s).includes(p.id));
 return {cases,pois:WORLD_MAP.poi.length,staticPois:WORLD_MAP.poi.filter(p=>!p.dynamicAnchor).length,optional:WORLD_MAP.poi.filter(p=>p.optional).length};
}
const r=run();console.log(JSON.stringify(r,null,2));if(r.cases.some(x=>!x.pass))process.exitCode=1;

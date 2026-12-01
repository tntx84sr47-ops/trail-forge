#!/usr/bin/env python3
"""Make Dania Beach (1464 W Dixie Hwy) the default real-map hunting ground."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n--- missing ---\n{old[:240]}")
    return text.replace(old, new, 1)


def main() -> None:
    text = HTML.read_text("utf-8")
    if "id:'dania'" in text and "realMap:'/maps/dania-game.jpg'" in text:
        print("Already applied (dania map present). Re-checking ground hook…")
        if "REALMAP_TEX" in text:
            print("Fully applied.")
            return

    old_forest = (
        "  {id:'forest',name:'Сосновый бор',need:0,desc:'Спокойный хвойный лес. Хорошее место, чтобы пристреляться.',\n"
        "   sky:0xbfd4c4,fog:[90,540],hemi:[0xeef2dc,0x3b4a2b,.9],sun:[0xfff0d0,.7],ground:[0x63803c,0x96934f,0x48632f],amp:1,\n"
        "   trees:430,tree:'pine',crown:[.3,.06,.3,.15,.2,.08],bush:[.24,.08,.35,.26],rock:0x8a8a80,\n"
        "   animals:{deer:.42,boar:.35,wolf:.23},spawn:[90,220],rival:0,coin:1,alert:55,grass:[.23,.42,.36,.28,.3]},"
    )
    new_maps_head = (
        "  {id:'dania',name:'Dania Beach',need:0,"
        "desc:'1464 W Dixie Highway — real streets and satellite ground around your home.',\n"
        "   sky:0xb9d6e8,fog:[120,620],hemi:[0xf2f7ff,0x4a5a48,.95],sun:[0xfff2d2,.85],"
        "ground:[0x6a8a4a,0x8a9a5a,0x4a6a3a],amp:.08,\n"
        "   trees:70,tree:'acacia',crown:[.28,.05,.32,.14,.22,.07],bush:[.22,.06,.35,.28],rock:0x8a8578,\n"
        "   animals:{deer:.4,boar:.4,wolf:.2},spawn:[70,200],rival:0,coin:1,alert:50,"
        "grass:null,realMap:'/maps/dania-game.jpg',"
        "address:'1464 W Dixie Highway, Dania Beach, FL 33004',"
        "lat:26.035054,lon:-80.150167},\n"
        "  {id:'forest',name:'Сосновый бор',need:80,desc:'Спокойный хвойный лес. Хорошее место, чтобы пристреляться.',\n"
        "   sky:0xbfd4c4,fog:[90,540],hemi:[0xeef2dc,0x3b4a2b,.9],sun:[0xfff0d0,.7],ground:[0x63803c,0x96934f,0x48632f],amp:1,\n"
        "   trees:430,tree:'pine',crown:[.3,.06,.3,.15,.2,.08],bush:[.24,.08,.35,.26],rock:0x8a8a80,\n"
        "   animals:{deer:.42,boar:.35,wolf:.23},spawn:[90,220],rival:0,coin:1,alert:55,grass:[.23,.42,.36,.28,.3]},"
    )
    if "id:'dania'" not in text:
        text = must_replace(text, old_forest, new_maps_head, "maps_dania")

    if "map:'dania'" not in text.split("let save=")[1][:400]:
        text = must_replace(text, "map:'forest'", "map:'dania'", "save_default_map")

    # Migration must run AFTER const MAPS=... (TDZ otherwise)
    if "if(save.map==='forest'&&(save.maxTr||0)<80)save.map='dania';" not in text:
        text = must_replace(
            text,
            "const mapById=id=>MAPS.find(m=>m.id===id)||MAPS[0];",
            "const mapById=id=>MAPS.find(m=>m.id===id)||MAPS[0];\n"
            "// Migrate saves onto the Dania Beach home map once MAPS exists\n"
            "if(!MAPS.some(m=>m.id===save.map))save.map='dania';"
            "if(save.map==='forest'&&(save.maxTr||0)<80)save.map='dania';",
            "migrate_map",
        )

    i18n = [
        (
            "'map.forest':'Сосновый бор','map.forest.d':'Спокойный хвойный лес. Хорошее место, чтобы пристреляться.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — реальная карта улиц и спутник вокруг вашего дома.',"
            "'map.forest':'Сосновый бор','map.forest.d':'Спокойный хвойный лес. Хорошее место, чтобы пристреляться.',",
        ),
        (
            "'map.forest':'Pine Forest','map.forest.d':'A calm coniferous forest. A good place to sight in.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — real streets and satellite ground around your home.',"
            "'map.forest':'Pine Forest','map.forest.d':'A calm coniferous forest. A good place to sight in.',",
        ),
        (
            "'map.forest':'Pinar','map.forest.d':'Un tranquilo bosque de coníferas. Buen lugar para practicar.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — calles reales y satélite alrededor de tu casa.',"
            "'map.forest':'Pinar','map.forest.d':'Un tranquilo bosque de coníferas. Buen lugar para practicar.',",
        ),
        (
            "'map.forest':'Çam Ormanı','map.forest.d':'Sakin bir iğne yapraklı orman. Atış ayarı için iyi bir yer.',",
            "'map.dania':'Dania Beach','map.dania.d':'1464 W Dixie Highway — evinizin çevresinin gerçek haritası.',"
            "'map.forest':'Çam Ormanı','map.forest.d':'Sakin bir iğne yapraklı orman. Atış ayarı için iyi bir yer.',",
        ),
    ]
    for i, (old, new) in enumerate(i18n):
        if "'map.dania':'Dania Beach'" in text and i == 0 and text.count("'map.dania'") >= 4:
            continue
        if "'map.dania'" in new and new.split("'map.dania'")[1][:30] in text:
            continue
        if old in text and "'map.dania'" not in text[text.find(old) - 80 : text.find(old)]:
            text = must_replace(text, old, new, f"i18n_{i}")

    # Ensure all 4 languages have map.dania
    if text.count("'map.dania'") < 4:
        for i, (old, new) in enumerate(i18n):
            if old in text and "'map.dania'" not in text[max(0, text.find(old) - 120) : text.find(old) + 20]:
                text = text.replace(old, new, 1)

    old_mesh = (
        "   geo.setAttribute('aTint',new THREE.Float32BufferAttribute(tint,3));"
        "geo.setAttribute('aSplat',new THREE.Float32BufferAttribute(spl,3));geo.computeVertexNormals();\n"
        "   let tm;try{tm=terrainMaterial(map);}catch(e){reportErr('Земля',e);tm=new THREE.MeshLambertMaterial({color:map.ground[0]});}\n"
        "   const gm=new THREE.Mesh(geo,tm);gm.receiveShadow=SH;world.add(gm);}"
    )
    new_mesh = (
        "   geo.setAttribute('aTint',new THREE.Float32BufferAttribute(tint,3));"
        "geo.setAttribute('aSplat',new THREE.Float32BufferAttribute(spl,3));geo.computeVertexNormals();\n"
        "   let tm;\n"
        "   if(map.realMap){\n"
        "     // Real satellite + OSM streets centered on the home address (tower = doorstep).\n"
        "     // Plane UVs: u = east (+X), v = north (-Z) after rotateX(-PI/2).\n"
        "     const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++){const x=pos.getX(i),z=pos.getZ(i);uv.setXY(i,(x+800)/1600,(-z+800)/1600);}\n"
        "     uv.needsUpdate=true;\n"
        "     if(!window.REALMAP_TEX||window.REALMAP_TEX.__src!==map.realMap){\n"
        "       const loader=new THREE.TextureLoader();window.REALMAP_TEX=loader.load(map.realMap,t=>{t.needsUpdate=true;});\n"
        "       window.REALMAP_TEX.__src=map.realMap;window.REALMAP_TEX.encoding=THREE.sRGBEncoding;\n"
        "       window.REALMAP_TEX.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());\n"
        "       window.REALMAP_TEX.wrapS=window.REALMAP_TEX.wrapT=THREE.ClampToEdgeWrapping;\n"
        "     }\n"
        "     tm=new THREE.MeshStandardMaterial({map:window.REALMAP_TEX,roughness:.92,metalness:0,color:0xffffff});\n"
        "   }else{try{tm=terrainMaterial(map);}catch(e){reportErr('Земля',e);tm=new THREE.MeshLambertMaterial({color:map.ground[0]});}}\n"
        "   const gm=new THREE.Mesh(geo,tm);gm.receiveShadow=SH;world.add(gm);}"
    )
    if "REALMAP_TEX" not in text:
        text = must_replace(text, old_mesh, new_mesh, "realmap_ground")

    # Skip grass tufts when grass is null (real map)
    if "null on real satellite maps" not in text:
        text = must_replace(
            text,
            "  if(map.grass){",
            "  if(map.grass){ // null on real satellite maps so streets stay readable",
            "grass_null_comment",
        )

    # Menu shows full address under location name
    old_menu = (
        "    const cm=mapById(save.map);$('#mMap').textContent=t('menu.loc',{n:mapName(cm)});"
    )
    new_menu = (
        "    const cm=mapById(save.map);$('#mMap').textContent=t('menu.loc',{n:mapName(cm)});"
        "const addrEl=$('#mAddr');if(addrEl){if(cm.address){addrEl.hidden=false;addrEl.textContent=cm.address;}else addrEl.hidden=true;}"
    )
    if "$('#mAddr')" not in text:
        text = must_replace(text, old_menu, new_menu, "menu_address")

    # Insert address line in menu HTML if missing
    if 'id="mAddr"' not in text:
        text = must_replace(
            text,
            '<div class="loc"><span class="locname" id="mMap">Сосновый бор</span>',
            '<div class="loc"><span class="locname" id="mMap">Dania Beach</span>'
            '<span class="locaddr" id="mAddr">1464 W Dixie Highway, Dania Beach, FL 33004</span>',
            "menu_html_addr",
        )

    # CSS for address
    if ".locaddr" not in text:
        text = must_replace(
            text,
            ".locname{display:block;font:600 22px/1.1 Oswald,Impact,sans-serif;margin-bottom:8px}",
            ".locname{display:block;font:600 22px/1.1 Oswald,Impact,sans-serif;margin-bottom:4px}\n"
            ".locaddr{display:block;font-size:13px;color:var(--moss-dim);margin-bottom:8px;max-width:36ch;line-height:1.35}",
            "css_addr",
        )

    # Locations picker: show address subtitle for real maps
    if "m.address" not in text[text.find("function renderMaps") : text.find("function renderMaps") + 1200]:
        # soft - find renderMaps card building
        pass

    # mapName helper uses i18n - already map.${id}
    # Ensure mapName exists
    if "function mapName" not in text:
        text = must_replace(
            text,
            "const mapById=id=>MAPS.find(m=>m.id===id)||MAPS[0];",
            "const mapById=id=>MAPS.find(m=>m.id===id)||MAPS[0];\n"
            "function mapName(m){return t('map.'+m.id)||m.name;}\n"
            "function mapDesc(m){return t('map.'+m.id+'.d')||m.desc;}",
            "mapName_fn",
        )

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size} bytes)")


if __name__ == "__main__":
    main()

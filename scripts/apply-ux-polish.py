#!/usr/bin/env python3
"""Menu / HUD / family UX polish: overflow, layout, i18n, touch targets."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:240]}")
    return text.replace(old, new, 1)


CSS = r"""
/* === UX polish: menu, HUD, touch === */
.screen{overflow-x:hidden;overscroll-behavior:contain}
.panel{max-width:min(520px,100%);padding-right:2px}
#menu .panel{padding-bottom:calc(env(safe-area-inset-bottom,0px) + 12px)}
#menu h1{font-size:clamp(48px,12vw,108px);margin:0 0 12px}
#menu .lede{font-size:clamp(15px,3.6vw,18px);margin:0 0 18px}
.family-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:340px;margin:12px 0 14px}
@media(max-width:420px){.family-actions{grid-template-columns:1fr}}
.fam-btn{width:100%;max-width:none;min-height:56px;border-radius:14px;font:700 15px/1.15 Fredoka,Oswald,sans-serif;color:#fff;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;padding:12px 14px;text-align:left}
.fam-btn small{font:500 12px Rubik,system-ui,sans-serif;opacity:.9}
.fam-btn.adam{background:linear-gradient(145deg,#ff8a4c,#ff5a7a);border-color:transparent}
.fam-btn.pets{background:linear-gradient(145deg,#3d6b5a,#2a5a6a);border-color:transparent}
.menu-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;max-width:420px;margin:0 0 18px}
.menu-nav .btn{width:100%;margin:0;padding:13px 8px;font-size:14px;min-height:48px;border-radius:12px}
@media(max-width:480px){.menu-nav{grid-template-columns:repeat(2,minmax(0,1fr))}}
#menu .row{display:none} /* replaced by .menu-nav */
#menu .stats{gap:clamp(16px,5vw,34px);flex-wrap:wrap;max-width:420px}
.moderow,.famrow,.questchip,.diffrow,.loc,.famscore{max-width:min(420px,100%)}
.mseg button{min-height:46px}
.famrow select,.famrow input{min-height:46px}
.questchip{backdrop-filter:blur(6px)}
.seasonbadge{letter-spacing:.04em}
.mission{max-width:min(92vw,420px);white-space:normal;text-align:center;line-height:1.3;padding:6px 14px}
.cond{max-width:min(92vw,360px);display:flex;flex-wrap:wrap;justify-content:center;gap:6px 10px}
#hud .sc{backdrop-filter:blur(8px)}
#hud .clock,#hud .pbtn,#hud .compass{backdrop-filter:blur(8px)}
.round{min-width:48px;min-height:48px}
.round.lg{min-width:72px;min-height:72px}
.lockhint{max-width:min(90vw,360px);text-align:center}
.pets-btn:focus-visible,.fam-btn:focus-visible,.adam-card:focus-visible,.pets-lane:focus-visible,.pets-game:focus-visible{
  outline:3px solid #f0d78c;outline-offset:3px}
.pets-lane,.pets-game,.adam-card{min-height:52px}
#petStage{min-height:min(52vh,420px)}
@media(max-width:720px){
  .screen{padding:calc(env(safe-area-inset-top,0px) + 16px) 16px calc(env(safe-area-inset-bottom,0px) + 16px)}
  .panel{margin-left:0;margin-right:0}
}
/* hide horizontal scrollbar artifacts from wide rows */
#menu,#maps,#arsenal,#quests,#album,#pets,#settings,#hall,#league{scrollbar-gutter:stable}
"""


def main() -> None:
    text = HTML.read_text("utf-8")
    if "/* === UX polish: menu, HUD, touch === */" in text:
        print("UX polish already present")
        return

    text = must_replace(
        text,
        "/* === Pets training (age lanes) === */",
        CSS + "\n/* === Pets training (age lanes) === */",
        "css",
    )

    # Restructure menu CTA + family + nav
    old_btns = '''    <button class="btn primary" id="bPlay" data-i18n="menu.play"></button>
    <button class="btn" id="bAdam" style="width:100%;max-width:340px;margin:10px 0 6px;background:#ff8a4c;border-color:#ff8a4c;color:#fff;font:700 20px Fredoka,Oswald,sans-serif">Адам · 1 годик</button>
    <button class="btn" id="bPets" style="width:100%;max-width:340px;margin:0 0 8px;background:#3d6b5a;border-color:#3d6b5a;color:#fff;font:700 18px Fredoka,Oswald,sans-serif">🐕 Питомцы · тренировки</button>
    <div class="row r1"><button class="btn" id="bMaps" data-i18n="menu.maps"></button><button class="btn" id="bArs" data-i18n="menu.ars"></button><button class="btn" id="bHall" data-i18n="menu.hall"></button></div>
    <div class="row"><button class="btn" id="bQuests" data-i18n="menu.quests">Квесты</button><button class="btn" id="bAlbum" data-i18n="menu.album">Альбом</button></div>
<div class="row"><button class="btn" id="bLeague" data-i18n="menu.league"></button><button class="btn" id="bSet" data-i18n="menu.settings"></button><button class="btn" id="bHelp" data-i18n="menu.help"></button></div>'''

    new_btns = '''    <button class="btn primary" id="bPlay" data-i18n="menu.play"></button>
    <div class="family-actions" role="group" aria-label="Family">
      <button class="btn fam-btn adam" id="bAdam" type="button"><span data-i18n="menu.adam.full">Адам · 1 годик</span><small data-i18n="menu.adam.hint">Тапы и пузыри</small></button>
      <button class="btn fam-btn pets" id="bPets" type="button"><span data-i18n="menu.pets">Питомцы</span><small data-i18n="menu.pets.hint">Тренировки по возрастам</small></button>
    </div>
    <nav class="menu-nav" aria-label="Menu">
      <button class="btn" id="bMaps" data-i18n="menu.maps"></button>
      <button class="btn" id="bArs" data-i18n="menu.ars"></button>
      <button class="btn" id="bHall" data-i18n="menu.hall"></button>
      <button class="btn" id="bQuests" data-i18n="menu.quests">Квесты</button>
      <button class="btn" id="bAlbum" data-i18n="menu.album">Альбом</button>
      <button class="btn" id="bLeague" data-i18n="menu.league"></button>
      <button class="btn" id="bSet" data-i18n="menu.settings"></button>
      <button class="btn" id="bHelp" data-i18n="menu.help"></button>
    </nav>'''

    text = must_replace(text, old_btns, new_btns, "menu_btns")

    # Famrow placeholders / labels via i18n-friendly attributes
    text = must_replace(
        text,
        '<div class="famrow"><select id="famSel" aria-label="Family profile"></select><input id="famName" maxlength="16" placeholder="Name"/><button class="btn" id="bFamSave" type="button">OK</button></div>',
        '<div class="famrow"><select id="famSel" data-i18n-aria="fam.sel" aria-label="Семейный профиль"></select><input id="famName" maxlength="16" data-i18n-ph="fam.name" placeholder="Имя"/><button class="btn" id="bFamSave" type="button" data-i18n="fam.ok">OK</button></div>',
        "famrow",
    )

    # i18n RU
    text = must_replace(
        text,
        "'menu.adam':'Адам','menu.quests':'Квесты',",
        "'menu.adam':'Адам','menu.adam.full':'Адам · 1 годик','menu.adam.hint':'Тапы и пузыри','menu.pets':'Питомцы','menu.pets.hint':'Тренировки по возрастам','fam.sel':'Семейный профиль','fam.name':'Имя','fam.ok':'OK','menu.quests':'Квесты',",
        "i18n_ru",
    )
    # i18n EN
    text = must_replace(
        text,
        "'menu.adam':'Adam','menu.quests':'Quests',",
        "'menu.adam':'Adam','menu.adam.full':'Adam · toddler','menu.adam.hint':'Taps & bubbles','menu.pets':'Pets','menu.pets.hint':'Age-tier training','fam.sel':'Family profile','fam.name':'Name','fam.ok':'OK','menu.quests':'Quests',",
        "i18n_en",
    )

    # applyLang: support data-i18n-ph placeholders if applyLang exists
    # Find applyLang function pattern
    if "data-i18n-ph" not in text.split("function applyLang")[1][:2500]:
        # Hook after data-i18n loop - look for common pattern
        old_apply = "document.querySelectorAll('[data-i18n]').forEach(el=>{const k=el.getAttribute('data-i18n');if(k)el.textContent=t(k);});"
        # might use innerHTML for some - search
        if old_apply not in text:
            # try alternate
            candidates = [
                "$$('[data-i18n]').forEach",
                "document.querySelectorAll('[data-i18n]')",
            ]
            # find a chunk
            idx = text.find("querySelectorAll('[data-i18n]')")
            if idx < 0:
                print("WARN: no applyLang i18n hook; placeholders stay RU default")
            else:
                # read around
                chunk = text[idx : idx + 350]
                print("i18n chunk:", repr(chunk[:200]))
        else:
            text = must_replace(
                text,
                old_apply,
                old_apply
                + "\n  document.querySelectorAll('[data-i18n-ph]').forEach(el=>{const k=el.getAttribute('data-i18n-ph');if(k)el.setAttribute('placeholder',t(k));});"
                + "\n  document.querySelectorAll('[data-i18n-aria]').forEach(el=>{const k=el.getAttribute('data-i18n-aria');if(k&&I18N[LANG]&&I18N[LANG][k])el.setAttribute('aria-label',t(k));});",
                "apply_ph",
            )

    # Soften mission overflow on narrow - already in CSS

    # Pets hub: add clearer back affordance already has data-go menu
    text = must_replace(
        text,
        '<div class="pets-backrow">\n      <button class="pets-btn" type="button" data-go="menu">← Меню</button>\n    </div>',
        '<div class="pets-backrow">\n      <button class="pets-btn" type="button" data-go="menu" data-i18n="back">← Назад</button>\n    </div>',
        "pets_back",
    )

    HTML.write_text(text)
    print(f"Updated {HTML} ({HTML.stat().st_size})")


if __name__ == "__main__":
    main()

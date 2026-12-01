#!/usr/bin/env python3
"""Retheme player-facing copy from hunting/kills to live capture (отлов)."""
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "index.html"


def must_replace(text: str, old: str, new: str, label: str) -> str:
    if old not in text:
        raise SystemExit(f"PATCH FAILED: {label}\n{old[:200]}")
    return text.replace(old, new, 1)


def main() -> None:
    text = HTML.read_text("utf-8")
    if "capture-themed" in text or "menu.play':'Отлов'" in text or "menu.play':'Catch'" in text:
        # allow re-run if partially applied
        pass

    text = text.replace(
        "<title>Wild Trail — hunting duel</title>",
        "<title>Wild Trail — live capture</title>",
        1,
    )
    text = text.replace(
        '<small id="introMap">Лицензия на добычу</small>',
        '<small id="introMap">Лицензия на отлов</small>',
        1,
    )

    # --- Russian ---
    ru = [
        ("'lede':'Охотничья дуэль на 90 секунд. Выследите зверя, поймайте его в прицел и наберите больше очков, чем соперник.'",
         "'lede':'Отлов на 90 секунд. Выследите зверя, зафиксируйте в прицеле и наберите больше очков, чем соперник.'"),
        ("'mode.family.h':'Без крови: фотоохота, мягкий соперник, семейный счёт.'",
         "'mode.family.h':'Без крови: семейный фотоотлов, мягкий соперник, общий счёт.'"),
        ("'mode.classic.h':'Обычная охотничья дуэль, как задумано.'",
         "'mode.classic.h':'Классический отлов: метка/транквилизатор, дуэль на очки.'"),
        ("'mode.hardcore.h':'Смешной хардкор для двоих: ветер злится, прицел шалит, соперник язвит.'",
         "'mode.hardcore.h':'Смешной хардкор отлова: ветер злится, прицел шалит, соперник язвит.'"),
        ("'quests.lede':'Миссии для семьи у дома и на охоте.'",
         "'quests.lede':'Миссии для семьи у дома и на отлове.'"),
        ("'menu.play':'Охотиться'",
         "'menu.play':'Отлов'"),
        ("'hud.mission':'Цель по лицензии: <b>{a}</b>, очки ×2'",
         "'hud.mission':'Цель отлова: <b>{a}</b>, очки ×2'"),
        ("'hud.fire':'Огонь'",
         "'hud.fire':'Отловить'"),
        ("'intro.lic':'{m}: лицензия на добычу'",
         "'intro.lic':'{m}: лицензия на отлов'"),
        ("'f.wound':'{z} — зверь ранен, добейте'",
         "'f.wound':'{z} — зверь помечен, доведите отлов'"),
        ("'f.kill':'{z}: {a}, {d} м'",
         "'f.kill':'{z}: отлов {a}, {d} м'"),
        ("'f.finishM':'Добит'",
         "'f.finishM':'Отловлен'"),
        ("'f.finishF':'Добита'",
         "'f.finishF':'Отловлена'"),
        ("'f.rival':'Соперник добыл {a}: +{p}'",
         "'f.rival':'Соперник отловил {a}: +{p}'"),
        ("'b.silent':'тихая охота'",
         "'b.silent':'тихий отлов'"),
        ("'r.kills':'Добыто зверей'",
         "'r.kills':'Отловлено'"),
        ("'r.heads':' (в мозг: {n})'",
         "'r.heads':' (точная метка: {n})'"),
        ("'r.again':'Ещё раунд'",
         "'r.again':'Ещё отлов'"),
        ("'set.name':'Имя охотника'",
         "'set.name':'Имя ловца'"),
        ("'defName':'Охотник'",
         "'defName':'Ловец'"),
        ("'help.5':'Бонусы: в мозг +120, в сердце +90, в лёгкие +50, в шею +30, а также за выстрел с одного раза, дальний выстрел, бегущую цель, дуплет, серию попаданий и добычу луком.'",
         "'help.5':'Бонусы: точная метка +120, корпус +90 / +50 / +30, а также с первого раза, дальний отлов, бегущая цель, дуплет, серия и тихий отлов.'"),
    ]
    for old, new in ru:
        if old in text:
            text = text.replace(old, new, 1)
        else:
            print("skip ru", old[:50])

    # title line in RU block if present
    if "'title':'Дикий след'" in text:
        pass  # keep brand

    # --- English ---
    en = [
        ("'lede':'A 90-second hunting duel. Track the animal, catch it in your scope and score more than your rival.'",
         "'lede':'A 90-second live-capture duel. Track the animal, lock it in your scope and outscore your rival.'"),
        ("'mode.family.h':'No blood: photo hunt, gentler rival, family score.'",
         "'mode.family.h':'No blood: family photo-capture, gentler rival, shared score.'"),
        ("'mode.classic.h':'The classic hunting duel.'",
         "'mode.classic.h':'Classic live capture: tag/tranquilize for points.'"),
        ("'mode.hardcore.h':'Funny hardcore for two: angry wind, sneaky scope, cheeky rival.'",
         "'mode.hardcore.h':'Funny capture hardcore: angry wind, sneaky scope, cheeky rival.'"),
        ("'quests.lede':'Family missions at home and in the field.'",
         "'quests.lede':'Family missions at home and on capture runs.'"),
        ("'menu.play':'Hunt'",
         "'menu.play':'Catch'"),
        ("'hud.mission':'License target: <b>{a}</b>, points ×2'",
         "'hud.mission':'Capture target: <b>{a}</b>, points ×2'"),
        ("'hud.fire':'Fire'",
         "'hud.fire':'Capture'"),
        ("'intro.lic':'{m}: hunting license'",
         "'intro.lic':'{m}: capture license'"),
        ("'f.wound':'{z}: wounded, finish it'",
         "'f.wound':'{z}: tagged, finish the capture'"),
        ("'f.kill':'{z}: {a}, {d} m'",
         "'f.kill':'{z}: caught {a}, {d} m'"),
        ("'f.finishM':'Finished'",
         "'f.finishM':'Caught'"),
        ("'f.finishF':'Finished'",
         "'f.finishF':'Caught'"),
        ("'f.rival':'Rival bagged: {a} +{p}'",
         "'f.rival':'Rival captured: {a} +{p}'"),
        ("'b.silent':'silent hunt'",
         "'b.silent':'silent capture'"),
        ("'r.kills':'Animals bagged'",
         "'r.kills':'Animals caught'"),
        ("'r.heads':' (brain: {n})'",
         "'r.heads':' (precise tag: {n})'"),
        ("'r.again':'Hunt again'",
         "'r.again':'Catch again'"),
        ("'set.name':'Hunter name'",
         "'set.name':'Catcher name'"),
        ("'defName':'Hunter'",
         "'defName':'Catcher'"),
        ("'help.5':'Bonuses: brain +120, heart +90, lungs +50, neck +30, plus one-shot kills, long shots, moving targets, doubles, hit streaks and bow kills.'",
         "'help.5':'Bonuses: precise tag +120, body zones +90/+50/+30, plus first-try catches, long range, moving targets, doubles, streaks and quiet captures.'"),
        ("'help.7':'Wins earn cups, which unlock new locations. Round points count toward the weekly leaderboard: the top hunters get gold, silver and bronze chests.'",
         "'help.7':'Wins earn cups, which unlock new locations. Round points count toward the weekly leaderboard: top catchers get gold, silver and bronze chests.'"),
    ]
    for old, new in en:
        if old in text:
            text = text.replace(old, new, 1)
        else:
            print("skip en", old[:50])

    # ES / TR play button
    text = text.replace("'menu.play':'Cazar'", "'menu.play':'Capturar'", 1)
    text = text.replace("'menu.play':'Avlan'", "'menu.play':'Yakala'", 1)
    text = text.replace("'r.kills':'Animales cazados'", "'r.kills':'Animales capturados'", 1)
    text = text.replace("'r.kills':'Avlanan hayvan'", "'r.kills':'Yakalanan hayvan'", 1)
    text = text.replace("'hud.fire':'Fuego'", "'hud.fire':'Capturar'", 1)
    text = text.replace("'hud.fire':'Ateş'", "'hud.fire':'Yakala'", 1)

    # Hardcoded MMO / zone strings
    reps = [
        ("LANG==='ru'?'Охотник':'Hunter'", "LANG==='ru'?'Ловец':'Catcher'"),
        ("LANG==='ru'?'Открытая охотничья зона':'Open hunting grounds'", "LANG==='ru'?'Зона отлова':'Capture grounds'"),
        ("LANG==='ru'?'Дичь':'Wildlife'", "LANG==='ru'?'Цель отлова':'Capture target'"),
        ("LANG==='ru'?'Рейд начат':'Hunt started'", "LANG==='ru'?'Отлов начат':'Capture started'"),
        ("LANG==='ru'?'Лицензия':'License'", "LANG==='ru'?'Лицензия на отлов':'Capture license'"),
    ]
    for old, new in reps:
        if old in text:
            text = text.replace(old, new)
        else:
            print("skip hard", old[:60])

    # Default blood off is already false; reinforce classic as capture in mode labels shown in UI
    # Family feed messages
    text = text.replace(
        "LANG==='ru'?'Зверь убежал — семейный режим':'Animal bolted — family mode'",
        "LANG==='ru'?'Зверь ушёл — семейный отлов':'Animal slipped away — family capture'",
    )
    text = text.replace(
        "LANG==='ru'?'Только испуг — без урона':'Just a scare — no damage'",
        "LANG==='ru'?'Только испуг — без вреда':'Just a scare — no harm'",
    )

    # README
    readme = HTML.parent / "README.md"
    if readme.exists():
        r = readme.read_text("utf-8")
        r = r.replace(
            "A 90-second hunting duel: climb the tower, track animals through the scope, and outscore your rival. Wind, bullet drop, breath control, and licensed targets all matter.",
            "A 90-second live-capture duel: climb the tower, track animals through the scope, and outscore your rival. Wind, dart drop, breath control, and licensed catch targets all matter.",
            1,
        )
        r = r.replace("**Family** — photo hunt, no blood, soft rival, family profiles", "**Family** — photo capture, no blood, soft rival, family profiles", 1)
        r = r.replace("**Classic** — original duel", "**Classic** — live capture duel (tag / tranquilize framing)", 1)
        r = r.replace("hunting tower", "capture tower", 1)
        if "live capture" not in r.lower() and "отлов" not in r.lower():
            r += "\n\n## Capture theme\n\nGameplay is framed as **live capture (отлов)**, not lethal hunting. UI copy uses catch/tag language across modes.\n"
        readme.write_text(r)

    # Marker comment for idempotence awareness
    if "/* capture-themed */" not in text:
        text = text.replace("<title>Wild Trail — live capture</title>", "<title>Wild Trail — live capture</title>\n<!-- capture-themed -->", 1)

    HTML.write_text(text)
    print(f"Updated {HTML}")


if __name__ == "__main__":
    main()

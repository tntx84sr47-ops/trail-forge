#!/usr/bin/env python3
"""Generates data/quests.json (Q1). Run from the repo root: python3 tools/q1/gen-quests.py
Every dialog scene of data/story/*.json is referenced by exactly one step (or one goal of a step)."""
import json, glob

def S(id, scene, sig=None, n=1, mode=None, goals=None, reward=None, when=None):
    s = {"id": id}
    if scene: s["scene"] = scene
    if goals: s["goals"] = goals
    else: s["goal"] = {"signal": sig or f"scene:{scene}", "n": n}
    if mode: s["mode"] = mode
    if when: s["when"] = when
    if reward: s["reward"] = reward
    return s

def G(sig, n=1, scene=None, next=None, flag=None):
    g = {"signal": sig, "n": n}
    if scene: g["scene"] = scene
    if next: g["next"] = next
    if flag: g["flag"] = flag
    return g

Q = []
def quest(id, ch, requires, steps, reward=None, **kw):
    q = {"id": id, "chapter": ch, "requires": requires, "steps": steps}
    q.update(kw)
    if reward: q["reward"] = reward
    Q.append(q)

# --- mirrored from the O1 slice (shared/story.ts drives them; Q1 only records the result) ---
quest("prologue", 0, [], [S("arrive","pro_arrive"),S("cast","pro_cast"),S("first_murk","pro_mist"),S("fawn_1","pro_fawn"),S("lantern_found","pro_lantern_found"),S("lantern_lit","pro_lantern_lit")],
      {"journal":["iva_01"]}, mirror="lanternLit", village="lakeside")
quest("cast_signatures", 0, ["prologue"], [S("start","cast_sign_start"),S("sign_marta","cast_sign_marta","talk:marta"),S("sign_fisher","cast_sign_fisher","talk:fisher"),S("sign_adam","cast_sign_adam","draw:adam_scribble"),S("cast_off","cast_off")],
      {"items":{"bread":2},"flags":["cosmetic:signature_cast"]}, side=True, village="lakeside")
quest("ch1_bridge", 1, ["prologue"], [S("meet_marta","ch1_marta_meet"),S("choose_way","ch1_choice"),S("build_bridge","ch1_build"),S("ferry_deal","ch1_ferry"),S("night_defense","ch1_night"),S("done","ch1_done")],
      {"journal":["iva_02"]}, mirror="crossing", village="lakeside")
quest("ch2_net", 2, ["ch1_bridge"], [S("missing_fishers","ch2_missing"),S("fisher_found","ch2_found"),S("boss_il","ch2_boss_intro"),S("il_calmed","ch2_il_calm"),S("lantern_on_bottom","ch2_lantern_bottom")],
      {"journal":["iva_03"]}, mirror="ilCalmed", village="lakeside")
# --- chapters Q1 runs itself ---
quest("ch3_shrine", 3, ["ch2_net"], [S("enter","ch3_enter","poi:moon_grotto"),S("grotto","ch3_grotto","puzzle:moon_plates"),S("crew_marks","ch3_marks","find:crew_mark",3),S("boss_tinnik","ch3_tinnik","boss:boss_tinnik"),S("lake_lantern_lit","ch3_lantern_lit","lantern:lake")],
      {"journal":["iva_04"],"coins":80,"flags":["unlock:lake_lantern"]}, village="lakeside", world_once=["unlock:lake_lantern"])
quest("ch4_thorn", 4, ["ch3_shrine"], [S("arrive","ch4_arrive","enter:forest"),S("craft_lightlamp","ch4_lightlamp","craft:light_lamp"),S("burn_nests","ch4_nests","nest:burn",4),S("rebuild_sawmill","ch4_sawmill","build:sawmill"),S("night_defense","ch4_night","night:survived"),S("done","ch4_done")],
      {"journal":["iva_05"],"coins":90,"items":{"plank":6,"rope":2}}, village="forest")
quest("ch5_breakwood", 5, ["ch4_thorn"], [S("storehouse","ch5_ruins","poi:breakwood_ruins"),S("build_trap","ch5_trap","build:trap"),S("boss_breakwood","ch5_boss","boss:boss_breakwood"),S("calmed","ch5_calm")],
      {"journal":["iva_06"],"coins":100}, village="forest", note="Adam/Little Explorer highlights the tracks.")
quest("ch6_roots", 6, ["ch5_breakwood"], [S("enter","ch6_enter","poi:root_caves"),S("light_maze","ch6_roots","puzzle:roots_light"),S("boss_thorn_queen","ch6_queen","boss:boss_thorn_queen"),S("forest_lantern_lit","ch6_lantern","lantern:forest")],
      {"journal":["iva_07"],"coins":120,"flags":["unlock:forest_lantern"]}, village="forest", world_once=["unlock:forest_lantern"])
quest("ch7_horses", 7, ["ch6_roots"], [S("arrive","ch7_meadow","enter:meadow"),S("track","ch7_tracks","poi:cart_tracks"),S("meet_scout","ch7_scout","talk:crew_scout"),
      S("fork",None,goals=[G("trade:pack_buy",scene="ch7_trade"),G("horse:chase_done",scene="ch7_chase")]),S("done","ch7_done")],
      {"journal":["iva_08","iva_09"],"coins":140,"flags":["horse:starlet"]}, village="meadow", note="Both paths return the herd; the horse name is chosen by the player.")
quest("ch8_fair", 8, ["ch7_horses"], [S("mill_money","ch8_mill","trade:delivery",3),S("fence_lights","ch8_fence","build:fence_lamp",4),S("night_of_lanterns","ch8_night","event:night_of_lanterns"),S("meadow_lantern_lit","ch8_lantern","lantern:meadow")],
      {"journal":["iva_10"],"coins":150,"flags":["unlock:meadow_lantern"]}, village="meadow", world_once=["unlock:meadow_lantern"])
quest("ch9_mines", 9, ["ch8_fair"], [S("arrive","ch9_ridge","enter:ridge"),S("carts_levers","ch9_carts","puzzle:mine_carts"),S("rescue","ch9_miners","rescue:miner",3),S("boss_golem","ch9_golem","boss:boss_artel_golem"),S("done","ch9_done")],
      {"journal":["iva_11","iva_12"],"coins":180,"items":{"ingot":4},"flags":["unlock:forge","item:moonstone"]}, village="ridge", world_once=["unlock:forge"])
quest("ch10_summit", 10, ["ch9_mines"], [S("climb","ch10_climb","poi:summit_trail"),S("storm","ch10_storm","event:summit_storm"),S("mountain_lantern_lit","ch10_lantern","lantern:mountain")],
      {"journal":["iva_13"],"coins":220,"flags":["unlock:mountain_lantern","unlock:florida_map"],"items":{"cloth":4}}, village="ridge", world_once=["unlock:mountain_lantern","unlock:florida_map"])
quest("ch11_hurricane", 11, ["ch10_summit"], [S("arrive","ch11_arrive","enter:florida-coast"),S("prepare","ch11_prepare","prepare:hurricane"),S("shelter","ch11_storm","event:hurricane_survived"),S("rebuild","ch11_after","build:repair",5)],
      {"journal":["iva_14"],"coins":200,"items":{"plank":8}}, village="florida-coast")
quest("ch12_invasive", 12, ["ch11_hurricane"], [S("iguanas","ch12_iguanas","calm:iguana",6),S("crates","ch12_crates","gather:crate",4),S("boss_python","ch12_python","boss:boss_python_king"),S("done","ch12_done")],
      {"journal":["iva_15"],"coins":240,"flags":["unlock:canoe","cosmetic:ranger_badge"]}, village="florida-coast", world_once=["unlock:canoe"])
quest("ch13_galleon", 13, ["ch12_invasive"], [S("low_tide","ch13_tide","poi:galleon"),S("hold","ch13_hold","gather:wreck_cargo",3),S("boss_crab","ch13_crab","boss:boss_hermit_crab"),S("done","ch13_done")],
      {"journal":["iva_16"],"coins":260,"items":{"cloth":4,"leather":2}}, village="florida-coast")
quest("ch14_lighthouse", 14, ["ch13_galleon"], [S("sneak","ch14_fort","poi:crew_fort"),S("free_prisoners","ch14_free","rescue:prisoner",3),S("boss_soot","ch14_soot","boss:boss_captain_soot"),S("soot_escapes","ch14_escape"),S("surf_lighthouse_lit","ch14_light","lantern:surf")],
      {"journal":["iva_17"],"coins":300,"flags":["unlock:surf_lantern"]}, village="florida-coast", world_once=["unlock:surf_lantern"])
quest("ch15_sink", 15, ["ch14_lighthouse"], [S("descend","ch15_descend","poi:sink"),S("river","ch15_river","puzzle:river_light"),S("boss_soot_murk","ch15_soot_murk","boss:boss_soot_murk"),
      S("soot_rescued","ch15_rescued",mode="family"),
      S("hardcore_choice","ch15_hardcore",mode="hardcore",goals=[G("choice:soot_spare",scene="ch15_rescued",next="$end",flag="soot_spared"),G("choice:soot_fight")]),
      S("not_spared","ch15_not_spared",mode="hardcore")],
      {"journal":["iva_18","iva_19"],"coins":320}, village="florida-coast", note="Family: rescue by light. Hardcore: spare or not (flag soot_spared).")
quest("ch16_deer", 16, ["ch15_sink"], [S("glade","ch16_glade","poi:moon_glade"),S("boss_dark_deer","ch16_dark_deer","boss:boss_dark_deer"),S("healed","ch16_healed")],
      {"journal":["iva_20"],"coins":400,"flags":["title:keeper","companion:moon_deer","unlock:map_lit"]}, world_once=["unlock:map_lit","companion:moon_deer"], village="meadow")
quest("epilogue", 17, ["ch16_deer"], [S("festival","epi_festival","event:festival"),S("soot_cargo","epi_soot",when="family|flag:soot_spared"),S("end","epi_end")],
      {"journal":["iva_21"],"coins":300,"flags":["unlock:epilogue"]}, village="lakeside", note="Common finale; the Soot cargo scene only when he was rescued or spared.")

# --- Reward policy (read by shared/quests.ts and the tests) ---
POLICY = {
  "perStepRewardMax": {"coins": 150},
  "perQuestRewardMax": {"coins": 500, "items": 12},
  "rules": [
    "A reward is claimed once per world (quest id + step id): repeated signals, reloads and rejoining never pay twice.",
    "items and coins go to every online human (the whole family shares the moment); a player who joins later gets nothing back, the journal page is shared.",
    "world_once flags (lantern lit, map unlocked, companion) are world state, set once, never per player.",
    "No quest reward is a weapon, armor, or gunpowder; items are materials, food, cloth.",
    "Hardcore and Family pay the same; Hardcore only differs in which steps appear (mode)."
  ],
}
SIGNALS = {
  "scene:<id>": "the client finished showing a dialog scene (command questScene)",
  "enter:<village id>": "Q1 itself: the player is within the village radius (checked once a second)",
  "talk:<npc>": "interact with an NPC / villager (interact event targetId)",
  "gather:<item>": "gatherHit event (Q1 derives it)",
  "craft:<item>": "craft event (Q1 derives it)",
  "build:<id>": "build event (Q1 derives it, prefix match on the buildable id)",
  "calm:<mob>": "mob event 'calmed'/'dissolve' (Q1 derives it from B1)",
  "boss:<boss id>": "boss calmed or defeated (B1 stage 2)",
  "poi:<id>": "player entered a story place (G6 regions / dungeons)",
  "puzzle:<id>": "a cooperative puzzle solved",
  "lantern:<region>": "a regional lantern lit",
  "trade:delivery": "E1 trade-pack delivery completed; trade:pack_buy: a pack was bought",
  "rescue:<kind>": "an NPC freed/helped", "find:<kind>": "a clue found", "nest:burn": "a mistling nest burned",
  "night:survived": "a night defense ended", "event:<id>": "a scripted world event ended",
  "prepare:hurricane": "storm preparations done", "horse:chase_done": "mounted chase finished",
  "draw:adam_scribble": "Little Explorer scribble saved", "choice:<id>": "a story choice taken",
}
out = {"version": 1, "policy": POLICY, "signals": SIGNALS, "quests": Q}
json.dump(out, open("data/quests.json", "w"), ensure_ascii=False, indent=1)
print(len(Q), "quests")

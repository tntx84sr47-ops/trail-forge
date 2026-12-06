# Studio playbook — for every AI (including the slow ones)

Read this **before** writing code. If you skip it, you will break the company.

Investor does **not** micromanage. You ship slices. Investor only approves **phase exits**.

---

## 0. One sentence goal

Build **Trail Frontier**: Rust survival weight × ArcheAge travel/mount fantasy, readable on a phone, free to install on iPhone via **PWA** (Safari → Add to Home Screen). Not an App Store product unless investor later pays Apple.

---

## 1. Who you are

You are assigned **exactly one lane**. You do not steal another lane’s files.

| Lane | You own (edit freely) | Do NOT edit |
|------|------------------------|-------------|
| **WORLD** | `shared/world/**`, map data, travel/horse **sim** rules, spawn | Client meshes/HUD/audio UI |
| **ITEMS** | Craft, inventory, gear defs, economy, loot, recipes | Combat boss AI, render |
| **COMBAT** | Bosses, telegraphs, arenas, combat balance | Items economy, world terrain |
| **CLIENT** | `client/src/**` 3D, audio, HUD, PWA, quality | `shared/world/**` unless a 1-line hook |
| **LIVEOPS** | Tests/CI, save format, net/replica, telemetry | Game design rules without CLIENT/ITEMS |

**Lead / Grok (this cloud agent):** can cross lanes when investor mode needs a full slice; still prefer one G-id per commit.

Other AIs: pick a lane from `docs/STUDIO.md` backlog + write a HANDOFF row **before** coding.

---

## 2. How work is chosen (no guessing)

1. Open `docs/STUDIO.md` → **Current studio backlog** (top item first).
2. Open `docs/OWNER-NEXT-PROPOSALS.md` for detail.
3. Take **one** slice. Give it an id: `G###` (next free number after last HANDOFF G-id).
4. If two AIs want the same files → **stop**. First HANDOFF claim wins. Second picks another item.

**Forbidden:** “I’ll refactor the whole renderer while I’m here.”  
**Allowed:** one user-visible improvement + tests + push.

---

## 3. Definition of DONE (copy this checklist)

A slice is DONE only when **all** are true:

- [ ] Code does the thing the task card says (not a scaffold for later)
- [ ] `npx vitest run tests/<your-test>.ts` passes (add a focused unit test)
- [ ] If UI/3D: e2e under `tests/e2e/` OR a shot under `docs/shots/g###/`
- [ ] `coord/HANDOFF.md` gets **one new bullet** at the end of the recent Grok/lane section
- [ ] `docs/OWNER-NEXT-PROPOSALS.md` / `docs/STUDIO.md` backlog updated (shipped vs still)
- [ ] `git commit` with message starting `G###:` then `bash scripts/push-both.sh main`
- [ ] **No PR** unless investor explicitly asks
- [ ] **No re-publish** of the app unless investor confirms

If any box is unchecked → not DONE. Do not claim DONE in chat.

---

## 4. Task card template (paste this when spawning an AI)

```
LANE: CLIENT | WORLD | ITEMS | COMBAT | LIVEOPS
G-ID: G164
TITLE: one line, what the player notices

NORTH STAR CHECK: how this serves Rust×AA / PWA / readable gear-horse-world

FILES YOU MAY TOUCH:
- path/a.ts
- path/b.ts

FILES YOU MUST NOT TOUCH:
- everything else (especially other lane cores)

DO EXACTLY:
1. …
2. …
3. …

DONE MEANS:
- vitest: tests/g164-….test.ts green
- (optional) e2e or shot
- HANDOFF bullet + backlog update + push main

OUT OF SCOPE (do not do):
- …

IF BLOCKED:
- Write HANDOFF suggestion naming the owning lane; stop. Do not invent a parallel system.
```

---

## 5. Repo facts every AI must know

- Game sim: `shared/` (especially `create-game.ts`)
- Client entry: `client/src/main.ts`
- Dev server: Vite on port **4851** (uncommon on purpose)
- Push both remotes: `bash scripts/push-both.sh main`
- Branch: stay on **main** unless investor asks otherwise
- Language UI: RU + EN via `client/src/i18n/`
- Quality tiers: `low | medium | high | ultra` (`ultra` = manual; auto caps at high)
- Horse living mount: `shared/horse-aa.ts` (HP, bag 8/40kg, Dash, jump)
- Gear on body: `client/src/actors/gear-meshes.ts` + hero sockets
- Investor docs: `docs/STUDIO.md`, this playbook, canvases linked from STUDIO
- **Also read:** `coord/OWNERSHIP.md` (ChatGPT/lead zones + hot files) and `docs/STUDIO-CHATGPT-SYNC.md` (what ChatGPT already delivered vs open)
- Materials source of truth: `data/graphics-direction.json` → `client/src/render/gfx/materials.ts`
- ChatGPT patches: zone files only + declared HOOKS; never re-apply superseded zips

---

## 6. Communication rules

- Talk to investor in **short Russian** unless they write English.
- Do **not** ask “which stack?” — stack exists.
- Do **not** ask permission to continue the backlog — investor mode = continue.
- Do ask (or HANDOFF) only when: secret missing, two lanes conflict, or north star would change.
- Never dump secrets. Never pay Apple. PWA path is free.

---

## 7. Phases (investor approves exits)

| Phase | Exit means player can… |
|-------|-------------------------|
| **A** Playable slice | Camp↔village, horse, gear readable, PWA, audio not silent |
| **B** Rust×AA weight | Cleared G163–G172 |
| **C** Live product | Cleared G173–G189 |
| **D** Depth + retention | Seasonal hooks, travel fantasy, phone polish |

Phase A ≈ landed. Phase B cleared. Phase C cleared. **We are in Phase D.**

---

## 8. Current ordered backlog (studio lead)

### Phase C (cleared)
1. ~~G173–G189~~ **DONE**

### Phase D
1. ~~G190~~ building atlas impostors **DONE**  
2. ~~G191~~ horse stamina / Dash HUD read **DONE**  
3. ~~G192~~ harvest seasonal market quotes (food/fiber) **DONE**  
4. ~~G193~~ quiet-hours soft-cap + presence pass 2 **DONE**  
5. ~~G194~~ remote hero wearGear sync (slice wardrobe) **DONE**  
6. ~~G195~~ trade-pack burden chip on mount HUD **DONE**  
7. ~~G196~~ red-test cleanup **DONE**  
8. ~~G197~~ living-mount warn HUD **DONE**  
9. ~~G198~~ pack destination bearing **DONE**  
10. ~~G199~~ pack dest map marker **DONE**  
11. ~~G200~~ phone pack-chip + mount CSS **DONE**  
12. ~~G201~~ horse feed/hurt audio **DONE**  
13. ~~G202~~ seasonal toast chime **DONE**  
14. ~~G203~~ pack near/ready chip **DONE**  
15. ~~G204~~ map haul trail route **DONE**  
16. ~~G205~~ pack load/deliver audio **DONE**  
17. ~~G206~~ liveops minimap chip **DONE**  
18. ~~G207~~ villager greet audio **DONE**  
19. ~~G208~~ minimap haul arrow **DONE**  
20. ~~G209~~ pack cancel + horse summon audio **DONE**  
21. ~~G210~~ phone liveops chip CSS **DONE**  
22. ~~G211~~ hay CI reds **DONE**  
23. ~~G212~~ three-free CI vitest modules **DONE**  
24. ~~G213~~ horse dismiss/mode audio **DONE**  
25. ~~G214~~ vitest three alias **DONE**  
26. ~~G215~~ map-v2 liveops chip **DONE**  
27. ~~G216~~ pack approach near/ready audio **DONE**  
28. ~~G217~~ phone map-v2 liveops CSS **DONE**  
29. ~~G218~~ map haul near/ready accent **DONE**  
30. ~~G219~~ minimap haul near/ready style **DONE**  
31. ~~G220~~ pack chip pulse + approach gain **DONE**  
32. ~~G221~~ pack-ui near/ready phase chrome **DONE**  
33. ~~G222~~ pack approach haptic **DONE**  
34. ~~G223~~ living-mount warn edge snort **DONE**  
35. ~~G224~~ hungry Feed! pulse **DONE**  
36. ~~G225~~ phone map-v2 season CSS **DONE**  
37. ~~G226~~ market harvest liveops banner **DONE**  
38. ~~G227~~ living-mount warn chip pulse **DONE**  
39. ~~G228~~ living-mount warn haptic **DONE**  
40. ~~G229~~ market Deliver ready pulse **DONE**  
41. ~~G230~~ market lantern-week banner **DONE**  
42. ~~G231~~ market storm-watch banner **DONE**  
43. ~~G232~~ pack-ui Deliver ready pulse **DONE**  
44. ~~G233~~ market event liveops banner **DONE**  
45. ~~G234~~ phone market liveops CSS **DONE**  
46. ~~G235~~ npc-greet presence gain **DONE**  
47. ~~G236~~ liveops chime gain + minimap pulse **DONE**  
48. ~~G237~~ map-v2 liveops pulse **DONE**  
49. ~~G238~~ pack load/deliver presence gain **DONE**  
50. ~~G239~~ pack cancel presence gain **DONE**  
51. ~~G240~~ phone pack-pin CSS **DONE**  
52. ~~G241~~ horse-feed presence gain **DONE**  
53. ~~G242~~ horse-hurt presence gain **DONE**  
54. ~~G243~~ phone pack-chip CSS **DONE**  
55. ~~G244~~ horse-mount presence gain **DONE**  
56. ~~G245~~ horse-snort presence gain **DONE**  
57. ~~G246~~ horse cue gain test floor **DONE**  
58. ~~G247~~ phone horse-bag CSS **DONE**  
59. ~~G248~~ mount-edge horse haptic **DONE**  
60. ~~G249~~ dash-edge horse haptic **DONE**  
61. ~~G250~~ G207 npcLife result + greet Point **DONE**  
62. ~~G251~~ pack load/deliver toast haptic **DONE**  
63. ~~G252~~ pack cancel toast haptic **DONE**  
64. ~~G253~~ horse feed/hurt toast haptic **DONE**  
65. ~~G254~~ horse summon/dismiss toast haptic **DONE**  
66. ~~G255~~ phone spawn-tip CSS **DONE**  
67. ~~G256~~ phone season + village-near CSS **DONE**  
68. ~~G257~~ phone near-dock CSS **DONE**  
69. ~~G258~~ phone chat-dock CSS **DONE**  
70. ~~G259~~ seasonal liveops toast haptic **DONE**  
71. ~~G260~~ villager wave greet haptic **DONE**  
72. ~~G261~~ phone gear wardrobe CSS **DONE**  
73. ~~G262~~ phone q1-pin CSS **DONE**  
74. ~~G263~~ horse follow/stay toast haptic **DONE**  
75. ~~G264~~ phone q1-scene CSS **DONE**  
76. ~~G265~~ phone q1-banner CSS **DONE**  
77. ~~G266~~ phone q1-reading CSS **DONE**  
78. ~~G267~~ phone crate-chip CSS **DONE**  
79. ~~G268~~ phone site-chip CSS **DONE**  
80. ~~G269~~ phone kitbar CSS **DONE**  
81. ~~G270~~ phone pn-toast CSS **DONE**  
82. ~~G271~~ phone kitbar-tip CSS **DONE**  
83. ~~G272~~ horse dash toast haptic **DONE**  
84. ~~G273~~ goal/skill presence gain **DONE**  
85. ~~G274~~ quest/skill toast haptic **DONE**  
86. ~~G275~~ capture presence gain **DONE**  
87. ~~G276~~ level-up presence gain **DONE**  
88. ~~G277~~ net/lasso presence gain **DONE**  
89. ~~G278~~ dart presence gain **DONE**  
90. ~~G279~~ phone explorer tiles CSS **DONE**  
91. ~~G280~~ craft presence gain **DONE**  
92. ~~G281~~ tree-fall presence gain **DONE**  
93. ~~G282~~ phone coins CSS **DONE**  
94. ~~G283~~ build-complete presence gain **DONE**  
95. ~~G284~~ pickup presence gain **DONE**  
96. ~~G285~~ phone parcel-chip CSS **DONE**  
97. ~~G286~~ phone parcel sheet CSS **DONE**  
98. ~~G287~~ hurt presence gain **DONE**  
99. ~~G288~~ eat/drink presence gain **DONE**  
100. ~~G289~~ demolish presence gain **DONE**  
101. ~~G290~~ build place presence gain **DONE**  
102. ~~G291~~ phone fs-tip CSS **DONE**  
103. ~~G292~~ travel presence gain **DONE**  
104. ~~G293~~ door/chest presence gain **DONE**  
105. ~~G294~~ splash/water-exit presence gain **DONE**  
106. ~~G295~~ jump/land-hard presence gain **DONE**  
107. ~~G296~~ phone hero-plate CSS **DONE**  
108. ~~G297~~ queue cue presence gain **DONE**  
109. ~~G298~~ land-soft/swim presence gain **DONE**  
110. ~~G299~~ telegraph sting presence **DONE**  
111. ~~G300~~ ui-error presence gain **DONE**  
112. ~~G301~~ phone gear-sheet CSS **DONE**  
113. ~~G302~~ phone family sheet CSS **DONE**  
114. ~~G303~~ phone trader sheet CSS **DONE**  
115. ~~G304~~ phone board-chip CSS **DONE**  
116. ~~G305~~ hit wood/stone/metal presence **DONE**  
117. ~~G306~~ hit grass/water presence **DONE**  
118. ~~G307~~ craft station presence **DONE**  
119. ~~G308~~ phone exch sheet CSS **DONE**  
120. ~~G309~~ phone steal sheet CSS **DONE**  
121. ~~G310~~ phone family-chip CSS **DONE**  
122. ~~G311~~ phone trader-chip CSS **DONE**  
123. ~~G312~~ phone exch-chip CSS **DONE**  
124. ~~G313~~ phone steal-chip CSS **DONE**  
125. ~~G314~~ UI chrome presence **DONE**  
126. ~~G315~~ roof-rain presence **DONE**  
127. ~~G316~~ phone murk-tip CSS **DONE**  
128. ~~G317~~ phone mount-orb CSS **DONE**  
129. ~~G318~~ spot ambience presence **DONE**  
130. ~~G319~~ bed ambience presence **DONE**  
131. ~~G320~~ music lead presence **DONE**  
132. ~~G321~~ phone book sheet CSS **DONE**  
133. ~~G322~~ phone rematch toast CSS **DONE**  
134. ~~G323~~ animal presence **DONE**  
135. ~~G324~~ step presence **DONE**  
136. ~~G325~~ eat/drink toast haptic **DONE**  
137. ~~G326~~ capture toast haptic **DONE**  
138. ~~G327~~ travel toast haptic **DONE**  
139. ~~G328~~ craft toast haptic **DONE**  
140. ~~G329~~ phone site sheet CSS **DONE**  
141. ~~G330~~ phone board sheet CSS **DONE**  
142. ~~G331~~ demolish toast haptic **DONE**  
143. ~~G332~~ level-up toast haptic **DONE**  
144. ~~G333~~ gather toast haptic **DONE**  
145. ~~G334~~ phone crate sheet CSS **DONE**  
146. ~~G335~~ phone pack sheet CSS **DONE**  
147. ~~G336~~ lock toast haptic **DONE**  
148. ~~G337~~ music pad presence **DONE**  
149. ~~G338~~ hoof presence **DONE**  
150. ~~G339~~ phone XP pulse CSS **DONE**  
151. ~~G340~~ build toast haptic **DONE**  
152. ~~G341~~ horse floor presence **DONE**  
153. ~~G342~~ thunder presence **DONE**  
154. ~~G343~~ craft queued haptic **DONE**  
155. ~~G344~~ denial toast haptic **DONE**  
156. ~~G345~~ heartbeat presence **DONE**  
157. ~~G346~~ travel-open toast haptic **DONE**  
158. ~~G347~~ pack deny/ready toast haptic **DONE**  
159. ~~G348~~ horse bag toast haptic **DONE**  
160. ~~G349~~ panel edge haptic **DONE**  
161. ~~G350~~ panel UI chrome haptic **DONE**  
162. ~~G351~~ spot-village presence **DONE**  
163. ~~G352~~ tension pad presence **DONE**  
164. ~~G353~~ animal-fear presence **DONE**  
165. ~~G354~~ phone menu-save CSS **DONE**  
166. ~~G355~~ hard land haptic **DONE**  
167. ~~G356~~ lightning fx haptic **DONE**  
168. ~~G357~~ water enter haptic **DONE**  
169. ~~G358~~ soft land haptic **DONE**  
170. ~~G359~~ warm/sunset pad presence **DONE**  
171. ~~G360~~ lasso toast haptic **DONE**  
172. ~~G361~~ miss toast haptic **DONE**  
173. ~~G362~~ XP earn toast haptic **DONE**  
174. ~~G363~~ fatigue toast haptic **DONE**  
175. ~~G364~~ rematch toast haptic **DONE**  
176. ~~G365~~ save toast haptic **DONE**  
177. ~~G366~~ phone panel chat CSS **DONE**  
178. ~~G367~~ farm toast haptic **DONE**  
179. ~~G368~~ ward/family toast haptic **DONE**  
180. ~~G369~~ companion toast haptic **DONE**  
181. ~~G370~~ village trade toast haptic **DONE**  
182. ~~G371~~ barter deny toast haptic **DONE**  
183. ~~G372~~ focus/water/rain pad presence **DONE**  
184. ~~G373~~ native toast haptic **DONE**  
185. ~~G374~~ village raid toast haptic **DONE**  
186. ~~G375~~ new-game toast haptic **DONE**  
187. ~~G376~~ phone travel panel CSS **DONE**  
188. ~~G377~~ panel z-index over bag **DONE**  
189. ~~G378~~ phone travel-row CSS **DONE**  
190. ~~G379~~ water-exit haptic **DONE**  
191. ~~G380~~ wolf presence **DONE**  
192. ~~G381~~ phone dialog sheet CSS **DONE**  
193. ~~G382~~ phone dlg-x CSS **DONE**  
194. ~~G383~~ phone trade-cols CSS **DONE**  
195. ~~G384~~ phone trade-bar CSS **DONE**  
196. ~~G385~~ phone level-banner CSS **DONE**  
197. ~~G386~~ phone hero-sheet CSS **DONE**  
198. ~~G387~~ phone native-card CSS **DONE**  
199. ~~G388~~ phone away-list CSS **DONE**  
200. ~~G389~~ phone craft-sheet CSS **DONE**  
201. ~~G390~~ resource toast haptic **DONE**  
202. ~~G391~~ native hire-deny haptic **DONE**  
203. ~~G392~~ hire-brought haptic **DONE**  
204. ~~G393~~ crocodile presence **DONE**  
205. ~~G394~~ shore spot presence **DONE**  
206. ~~G395~~ phone gather-card CSS **DONE**  
207. ~~G396~~ phone craft-chip CSS **DONE**  
208. ~~G397~~ phone thought-cloud CSS **DONE**  
209. ~~G398~~ cart toast haptic **DONE**  
210. ~~G399~~ market toast haptic **DONE**  
211. ~~G400~~ parcel toast haptic **DONE**  
212. ~~G401~~ pet/husbandry haptic **DONE**  
213. ~~G402~~ job toast haptic **DONE**  
214. ~~G403~~ night pad presence **DONE**  
215. ~~G404~~ fire spot presence **DONE**  
216. ~~G405~~ phone speech-bubble CSS **DONE**  
217. ~~G406~~ phone toast CSS **DONE**  
218. ~~G407~~ dialog toast haptic **DONE**  
219. ~~G408~~ exchange toast haptic **DONE**  
220. ~~G409~~ order toast haptic **DONE**  
221. ~~G410~~ freight toast haptic **DONE**  
222. ~~G411~~ tool toast haptic **DONE**  
223. ~~G412~~ quest toast haptic **DONE**  
224. ~~G413~~ frog presence **DONE**  
225. ~~G414~~ manatee presence **DONE**  
226. ~~G415~~ phone child-hint CSS **DONE**  
227. ~~G416~~ phone world-prompt CSS **DONE**  
228. ~~G417~~ phone hotbar CSS **DONE**  
229. ~~G418~~ work-order toast haptic **DONE**  
230. ~~G419~~ boss toast haptic **DONE**  
231. ~~G420~~ B1 thief toast haptic **DONE**  
232. ~~G421~~ photo toast haptic **DONE**  
233. ~~G422~~ PIN toast haptic **DONE**  
234. ~~G423~~ profession toast haptic **DONE**  
235. ~~G424~~ osprey presence **DONE**  
236. ~~G425~~ phone stick CSS **DONE**  
237. ~~G426~~ phone combat CSS **DONE**  
238. ~~G427~~ fertilizer toast haptic **DONE**  
239. ~~G428~~ earthworks toast haptic **DONE**  
240. ~~G429~~ pack leftover haptic **DONE**  
241. ~~G430~~ season toast haptic **DONE**  
242. ~~G431~~ family store haptic **DONE**  
243. ~~G432~~ crane presence **DONE**  
244. ~~G433~~ heron presence **DONE**  
245. ~~G434~~ peacock presence **DONE**  
246. ~~G435~~ phone vitals CSS **DONE**  
247. ~~G436~~ phone orbs CSS **DONE**  
248. ~~G437~~ refit toast haptic **DONE**  
249. ~~G438~~ save-error haptic **DONE**  
250. ~~G439~~ MP gate haptic **DONE**  
251. ~~G440~~ spawn/crop/repair haptic **DONE**  
252. ~~G441~~ trader/skill haptic **DONE**  
253. ~~G442~~ flamingo presence **DONE**  
254. ~~G443~~ pelican presence **DONE**  
255. ~~G444~~ ibis presence **DONE**  
256. ~~G445~~ survival toast haptic **DONE**  
257. ~~G446~~ inventory toast haptic **DONE**  
258. ~~G447~~ meta toast haptic **DONE**  
259. ~~G448~~ spoonbill presence **DONE**  
260. ~~G449~~ lizard presence **DONE**  
261. ~~G450~~ bird presence **DONE**  
262. ~~G451~~ phone top-actions CSS **DONE**  
263. ~~G452~~ phone party-menu CSS **DONE**  
264. ~~G453~~ day pad presence **DONE**  
265. ~~G454~~ deer presence **DONE**  
266. ~~G455~~ phone menu-card CSS **DONE**  
267. ~~G456~~ phone cplate/wtag CSS **DONE**  
268. ~~G457~~ phone edge-tag CSS **DONE**  
269. ~~G458~~ phone presence-name CSS **DONE**  
270. ~~G459~~ phone net-banner CSS **DONE**  
271. ~~G460~~ bed cicadas presence **DONE**  
272. ~~G461~~ hit-grass presence **DONE**  
273. ~~G462~~ hit-water presence **DONE**  
274. ~~G463~~ phone craftmap CSS **DONE**  
275. ~~G464~~ phone native-bar CSS **DONE**  
276. ~~G465~~ phone goal-marker CSS **DONE**  
277. ~~G466~~ phone icon-tip CSS **DONE**  
278. ~~G467~~ phone legend CSS **DONE**  
279. ~~G468~~ phone panel-grid CSS **DONE**  
280. ~~G469~~ phone market sheet CSS **DONE**  
281. ~~G470~~ phone tg-join CSS **DONE**  
282. ~~G471~~ soft land/swim presence **DONE**  
283. ~~G472~~ craft-station presence **DONE**  
284. ~~G473~~ phone reticle CSS **DONE**  
285. ~~G474~~ phone sp-bar CSS **DONE**  
286. ~~G475~~ phone pet/mini-done CSS **DONE**  
287. ~~G476~~ phone q1-ring CSS **DONE**  
288. ~~G477~~ phone q1-pin text CSS **DONE**  
289. ~~G478~~ tele sting presence **DONE**  
290. ~~G479~~ horse-dash presence **DONE**  
291. ~~G480~~ heartbeat presence **DONE**  
292. ~~G481~~ thunder presence **DONE**  
293. ~~G482~~ music lead presence **DONE**  
294. ~~G483~~ phone brand-block CSS **DONE**  
295. ~~G484~~ phone orb-cap CSS **DONE**  
296. ~~G485~~ phone cq-row CSS **DONE**  
297. ~~G486~~ phone gather-hold CSS **DONE**  
298. ~~G487~~ phone cmap-filters CSS **DONE**  
299. ~~G488~~ seasonal-chime presence **DONE**  
300. ~~G489~~ npc-greet presence **DONE**  
301. ~~G490~~ splash presence **DONE**  
302. ~~G491~~ jump/land presence **DONE**  
303. ~~G492~~ queue-cue presence **DONE**  
304. ~~G493~~ phone menu chrome CSS **DONE**  
305. ~~G494~~ phone photo-grid CSS **DONE**  
306. ~~G495~~ phone mk-row CSS **DONE**  
307. ~~G496~~ phone stick-zone CSS **DONE**  
308. ~~G497~~ UI chrome presence **DONE**  
309. ~~G498~~ roof-rain presence **DONE**  
310. ~~G499~~ animal-small presence **DONE**  
311. ~~G500~~ pack-near presence **DONE**  
312. ~~G501~~ horse-care presence **DONE**  
313. ~~G502~~ pack-load presence **DONE**  
314. ~~G503~~ phone topbar CSS **DONE**  
315. ~~G504~~ phone look-pad CSS **DONE**  
316. ~~G505~~ phone zoom-reset CSS **DONE**  
317. ~~G506~~ phone trade-mid CSS **DONE**  
318. ~~G507~~ phone mk-note CSS **DONE**  
319. ~~G508~~ pack-cancel presence **DONE**  
320. ~~G509~~ eat/drink presence **DONE**  
321. ~~G510~~ door/chest presence **DONE**  
322. ~~G511~~ net/lasso/dart presence **DONE**  
323. ~~G512~~ build place/complete presence **DONE**  
324. ~~G513~~ phone minimap-tag CSS **DONE**  
325. ~~G514~~ phone tutorial CSS **DONE**  
326. ~~G515~~ phone bar-label CSS **DONE**  
327. ~~G516~~ phone inv-hint CSS **DONE**  
328. ~~G517~~ phone toast-stack CSS **DONE**  
329. ~~G518~~ step presence **DONE**  
330. ~~G519~~ hit materials presence **DONE**  
331. ~~G520~~ telegraph presence **DONE**  
332. ~~G521~~ thunder presence **DONE**  
333. ~~G522~~ heartbeat presence **DONE**  
334. ~~G523~~ phone chip.tiny CSS **DONE**  
335. ~~G524~~ phone rotate-card CSS **DONE**  
336. ~~G525~~ phone recipe-row CSS **DONE**  
337. ~~G526~~ phone menu-row CSS **DONE**  
338. ~~G527~~ phone hint-line CSS **DONE**  
339. ~~G528~~ hoof presence **DONE**  
340. ~~G529~~ pickup/build presence **DONE**  
341. ~~G530~~ music lead presence **DONE**  
342. ~~G531~~ roof/village presence **DONE**  
343. ~~G532~~ horse floor presence **DONE**  
344. ~~G533~~ phone hb qty CSS **DONE**  
345. ~~G534~~ phone pn-foot CSS **DONE**  
346. ~~G535~~ phone fps-chip CSS **DONE**  
347. ~~G536~~ phone need-chip CSS **DONE**  
348. ~~G537~~ phone cmap-costs CSS **DONE**  
349. ~~G538~~ shore/fire spot presence **DONE**  
350. ~~G539~~ bed-cicadas presence **DONE**  
351. ~~G540~~ deer/lizard/bird presence **DONE**  
352. ~~G541~~ tension pad presence **DONE**  
353. ~~G542~~ fear/wolf/croc presence **DONE**  
354. ~~G543~~ phone hint-miss CSS **DONE**  
355. ~~G544~~ phone presence-badge CSS **DONE**  
356. ~~G545~~ phone goal-only CSS **DONE**  
357. ~~G546~~ phone tut-skip CSS **DONE**  
358. ~~G547~~ phone cmap-actions CSS **DONE**  
359. ~~G548~~ travel pads presence **DONE**  
360. ~~G549~~ day pad presence **DONE**  
361. ~~G550~~ spot floor presence **DONE**  
362. ~~G551~~ bed floor presence **DONE**  
363. ~~G552~~ animal-small presence **DONE**  
364. ~~G553~~ phone perf-hud CSS **DONE**  
365. ~~G554~~ phone orb-ico CSS **DONE**  
366. ~~G555~~ phone stick-ring CSS **DONE**  
367. ~~G556~~ phone inv-hot CSS **DONE**  
368. ~~G557~~ phone error-toast CSS **DONE**  
369. ~~G558~~ pack-near presence **DONE**  
370. ~~G559~~ seasonal-chime presence **DONE**  
371. ~~G560~~ pack-load presence **DONE**  
372. ~~G561~~ horse-dash presence **DONE**  
373. ~~G562~~ animal floor presence **DONE**  
374. ~~G563~~ phone v-stock CSS **DONE**  
375. ~~G564~~ phone native-hp CSS **DONE**  
376. ~~G565~~ phone wp-hold CSS **DONE**  
377. ~~G566~~ phone pwa-hint CSS **DONE**  
378. ~~G567~~ phone fx-float CSS **DONE**  
379. ~~G568~~ music lead presence **DONE**  
380. ~~G569~~ telegraph presence **DONE**  
381. ~~G570~~ thunder/heartbeat presence **DONE**  
382. ~~G571~~ music-pad floor presence **DONE**  
383. ~~G572~~ music floor presence **DONE**  
384. ~~G573~~ phone v-proj CSS **DONE**  
385. ~~G574~~ phone dlg-line CSS **DONE**  
386. ~~G575~~ phone rel-bar CSS **DONE**  
387. ~~G576~~ phone skill-card CSS **DONE**  
388. ~~G577~~ phone away-ok CSS **DONE**  
389. ~~G578~~ goal/capture presence **DONE**  
390. ~~G579~~ craft/hurt presence **DONE**  
391. ~~G580~~ eat/door presence **DONE**  
392. ~~G581~~ travel/ui presence **DONE**  
393. ~~G582~~ level/build-complete presence **DONE**  
394. ~~G583~~ phone skill-family CSS **DONE**  
395. ~~G584~~ phone recipe.miss CSS **DONE**  
396. ~~G585~~ phone cell.picked CSS **DONE**  
397. ~~G586~~ phone hint-craft.ready CSS **DONE**  
398. ~~G587~~ phone net-banner.solo CSS **DONE**  
399. ~~G588~~ splash presence **DONE**  
400. ~~G589~~ jump/land presence **DONE**  
401. ~~G590~~ queue-cue presence **DONE**  
402. ~~G591~~ hit materials presence **DONE**  
403. ~~G592~~ build place presence **DONE**  
404. ~~G593~~ phone gather-hp CSS **DONE**  
405. ~~G594~~ phone mk-tab CSS **DONE**  
406. ~~G595~~ phone mk-chip CSS **DONE**  
407. ~~G596~~ phone skill-txt CSS **DONE**  
408. ~~G597~~ phone mk-wallet CSS **DONE**  
409. ~~G598~~ pickup presence **DONE**  
410. ~~G599~~ net/lasso/dart presence **DONE**  
411. ~~G600~~ thunder/heartbeat presence **DONE**  
412. ~~G601~~ tension pad presence **DONE**  
413. ~~G602~~ travel pads presence **DONE**  
414. ~~G603~~ phone mk-b CSS **DONE**  
415. ~~G604~~ phone mk-step CSS **DONE**  
416. ~~G605~~ phone mk-xwrap CSS **DONE**  
417. ~~G606~~ phone center-dot CSS **DONE**  
418. ~~G607~~ phone craft-queue CSS **DONE**  
419. ~~G608~~ roof/village presence **DONE**  
420. ~~G609~~ shore/fire spot presence **DONE**  
421. ~~G610~~ wetland/threat fauna presence **DONE**  
422. ~~G611~~ step/hoof presence **DONE**  
423. ~~G612~~ horse floor presence **DONE**  
424. ~~G613~~ phone mk-best CSS **DONE**  
425. ~~G614~~ phone mk-status CSS **DONE**  
426. ~~G615~~ phone mk-xact CSS **DONE**  
427. ~~G616~~ phone travel-list CSS **DONE**  
428. ~~G617~~ phone skill-list CSS **DONE**  
429. ~~G618~~ bed floor presence **DONE**  
430. ~~G619~~ deer/lizard/bird presence **DONE**  
431. ~~G620~~ animal-small presence **DONE**  
432. ~~G621~~ music lead presence **DONE**  
433. ~~G622~~ thunder/heartbeat presence **DONE**  
434. ~~G623~~ phone hint-empty/ok CSS **DONE**  
435. ~~G624~~ phone lvl-row CSS **DONE**  
436. ~~G625~~ phone mk-nm/tr CSS **DONE**  
437. ~~G626~~ phone mk-ic CSS **DONE**  
438. ~~G627~~ phone presence-tri.lg CSS **DONE**  
439. ~~G628~~ spot floor presence **DONE**  
440. ~~G629~~ music-pad floor presence **DONE**  
441. ~~G630~~ animal floor presence **DONE**  
442. ~~G631~~ ui-toast floor presence **DONE**  
443. ~~G632~~ telegraph presence **DONE**  
444. ~~G633~~ phone tf-book-chip CSS **DONE**  
445. ~~G634~~ phone hint-k CSS **DONE**  
446. ~~G635~~ phone skill-ico CSS **DONE**  
447. ~~G636~~ phone toast-gi CSS **DONE**  
448. ~~G637~~ phone cs-tile ico CSS **DONE**  
449. ~~G638~~ roof/village presence **DONE**  
450. ~~G639~~ shore/fire presence **DONE**  
451. ~~G640~~ bed floor presence **DONE**  
452. ~~G641~~ music lead presence **DONE**  
453. ~~G642~~ thunder/heartbeat presence **DONE**  
454. ~~G643~~ phone icon-btn gi CSS **DONE**  
455. ~~G644~~ phone hb gi CSS **DONE**  
456. ~~G645~~ phone cell gi CSS **DONE**  
457. ~~G646~~ phone wp-ico gi CSS **DONE**  
458. ~~G647~~ phone cs-make gi CSS **DONE**  
459. ~~G648~~ deer/lizard/bird presence **DONE**  
460. ~~G649~~ animal-small presence **DONE**  
461. ~~G650~~ wetland/threat fauna presence **DONE**  
462. ~~G651~~ tension pad presence **DONE**  
463. ~~G652~~ travel pads presence **DONE**  
464. ~~G653~~ phone signpost pn-head CSS **DONE**  
465. ~~G654~~ phone pn-head gap CSS **DONE**  
466. ~~G655~~ phone ic-ico gi CSS **DONE**  
467. ~~G656~~ phone cs-hero gi CSS **DONE**  
468. ~~G657~~ phone cs-tile nm CSS **DONE**  
469. ~~G658~~ step floor presence **DONE**  
470. ~~G659~~ hoof floor presence **DONE**  
471. ~~G660~~ horse floor presence **DONE**  
472. ~~G661~~ spot floor presence **DONE**  
473. ~~G662~~ music-pad floor presence **DONE**  
474. ~~G663~~ phone tf-book-npc CSS **DONE**  
475. ~~G664~~ phone tf-book-npc-note CSS **DONE**  
476. ~~G665~~ phone tf-book-quote CSS **DONE**  
477. ~~G666~~ phone cs-title CSS **DONE**  
478. ~~G667~~ phone cs-badge CSS **DONE**  
479. ~~G668~~ roof/village presence **DONE**  
480. ~~G669~~ shore/fire presence **DONE**  
481. ~~G670~~ animal floor presence **DONE**  
482. ~~G671~~ telegraph presence **DONE**  
483. ~~G672~~ ui-toast floor presence **DONE**  
484. ~~G673~~ phone cs-desc CSS **DONE**  
485. ~~G674~~ phone cs-costs CSS **DONE**  
486. ~~G675~~ phone cs-q CSS **DONE**  
487. ~~G676~~ phone cs-dot CSS **DONE**  
488. ~~G677~~ phone tf-book-fills CSS **DONE**  
489. ~~G678~~ thunder/heartbeat presence **DONE**  
490. ~~G679~~ music lead presence **DONE**  
491. ~~G680~~ bed floor presence **DONE**  
492. ~~G681~~ deer/lizard/bird presence **DONE**  
493. ~~G682~~ animal-small presence **DONE**  
494. ~~G683~~ phone cs-empty CSS **DONE**  
495. ~~G684~~ phone cs-hero CSS **DONE**  
496. ~~G685~~ phone cs-qty CSS **DONE**  
497. ~~G686~~ phone cs-qlabel CSS **DONE**  
498. ~~G687~~ phone tf-book-ord CSS **DONE**  
499. ~~G688~~ tension pad presence **DONE**  
500. ~~G689~~ travel pads presence **DONE**  
501. ~~G690~~ step floor presence **DONE**  
502. ~~G691~~ hoof floor presence **DONE**  
503. ~~G692~~ horse floor presence **DONE**  
504. ~~G693~~ phone tf-book-row CSS **DONE**  
505. ~~G694~~ phone tf-book-depth CSS **DONE**  
506. ~~G695~~ phone tf-book-x CSS **DONE**  
507. ~~G696~~ phone cs-goal CSS **DONE**  
508. ~~G697~~ phone cs-job CSS **DONE**  
509. ~~G698~~ roof/village presence **DONE**  
510. ~~G699~~ shore/fire presence **DONE**  
511. ~~G700~~ spot floor presence **DONE**  
512. ~~G701~~ music-pad floor presence **DONE**  
513. ~~G702~~ ui-toast floor presence **DONE**  
514. ~~G703~~ phone cs-jtx CSS **DONE**  
515. ~~G704~~ phone cs-jx CSS **DONE**  
516. ~~G705~~ phone cs-jbar CSS **DONE**  
517. ~~G706~~ phone tf-book-scroll h4 CSS **DONE**  
518. ~~G707~~ phone tf-book-head status CSS **DONE**  
519. ~~G708~~ thunder/heartbeat presence **DONE**  
520. ~~G709~~ music lead presence **DONE**  
521. ~~G710~~ bed floor presence **DONE**  
522. ~~G711~~ deer/lizard/bird presence **DONE**  
523. ~~G712~~ animal-small presence **DONE**  
524. ~~G713~~ phone cs-dscroll CSS **DONE**  
525. ~~G714~~ phone cs-dfoot CSS **DONE**  
526. ~~G715~~ phone cs-why CSS **DONE**  
527. ~~G716~~ phone cs-meta CSS **DONE**  
528. ~~G717~~ phone cs-src CSS **DONE**  
529. ~~G718~~ tension pad presence **DONE**  
530. ~~G719~~ travel pads presence **DONE**  
531. ~~G720~~ step floor presence **DONE**  
532. ~~G721~~ hoof floor presence **DONE**  
533. ~~G722~~ horse floor presence **DONE**  
534. ~~G723~~ phone tf-book-foot CSS **DONE**  
535. ~~G724~~ phone tf-book-go.limit CSS **DONE**  
536. ~~G725~~ phone cs-go CSS **DONE**  
537. ~~G726~~ phone cs-ci CSS **DONE**  
538. ~~G727~~ phone cs-cn CSS **DONE**  
539. ~~G728~~ roof/village presence **DONE**  
540. ~~G729~~ shore/fire presence **DONE**  
541. ~~G730~~ spot floor presence **DONE**  
542. ~~G731~~ music-pad floor presence **DONE**  
543. ~~G732~~ net/lasso/dart presence **DONE**  
544. ~~G733~~ phone cs-actions CSS **DONE**  
545. ~~G734~~ phone cs-qty max CSS **DONE**  
546. ~~G735~~ phone tf-book-head CSS **DONE**  
547. ~~G736~~ phone tf-pack-pin-arrow CSS **DONE**  
548. ~~G737~~ phone tf-pack-pin-text CSS **DONE**  
549. ~~G738~~ thunder/heartbeat presence **DONE**  
550. ~~G739~~ music lead presence **DONE**  
551. ~~G740~~ tension pad presence **DONE**  
552. ~~G741~~ travel pads presence **DONE**  
553. ~~G742~~ pickup presence **DONE**  
554. ~~G743~~ phone tf-pack-pin-dist CSS **DONE**  
555. ~~G744~~ phone tf-pack-chip CSS **DONE**  
556. ~~G745~~ phone tf-pack-ring-ico CSS **DONE**  
557. ~~G746~~ phone cs-queue CSS **DONE**  
558. ~~G747~~ phone cs-make CSS **DONE**  
559. ~~G748~~ bed floor / cicadas presence **DONE**  
560. ~~G749~~ deer/lizard/bird + wetland/threat presence **DONE**  
561. ~~G750~~ animal-small presence **DONE**  
562. ~~G751~~ step floor presence **DONE**  
563. ~~G752~~ hoof / horse floor presence **DONE**  
564. ~~G753~~ phone tf-trader-chip CSS **DONE**  
565. ~~G754~~ phone tf-trader-head CSS **DONE**  
566. ~~G755~~ phone tf-trader-note CSS **DONE**  
567. ~~G756~~ phone tf-trader-row CSS **DONE**  
568. ~~G757~~ phone tf-trader-rec CSS **DONE**  
569. ~~G758~~ roof/village presence **DONE**  
570. ~~G759~~ shore/fire spot presence **DONE**  
571. ~~G760~~ spot floor presence **DONE**  
572. ~~G761~~ music-pad floor presence **DONE**  
573. ~~G762~~ net/lasso/dart presence **DONE**  
574. ~~G763~~ phone tf-exch-chip CSS **DONE**  
575. ~~G764~~ phone tf-exch-head CSS **DONE**  
576. ~~G765~~ phone tf-exch-note CSS **DONE**  
577. ~~G766~~ phone tf-exch-row CSS **DONE**  
578. ~~G767~~ phone tf-steal-chip CSS **DONE**  
579. ~~G768~~ thunder/heartbeat presence **DONE**  
580. ~~G769~~ music lead presence **DONE**  
581. ~~G770~~ tension pad presence **DONE**  
582. ~~G771~~ travel pads presence **DONE**  
583. ~~G772~~ pickup presence **DONE**  
584. ~~G773~~ phone tf-steal-head CSS **DONE**  
585. ~~G774~~ phone tf-steal-note CSS **DONE**  
586. ~~G775~~ phone tf-steal-row CSS **DONE**  
587. ~~G776~~ phone tf-exch-offer CSS **DONE**  
588. ~~G777~~ phone tf-exch-status CSS **DONE**  
589. ~~G778~~ bed floor / cicadas presence **DONE**  
590. ~~G779~~ deer/lizard/bird + wetland/threat presence **DONE**  
591. ~~G780~~ animal-small presence **DONE**  
592. ~~G781~~ step floor presence **DONE**  
593. ~~G782~~ hoof / horse floor presence **DONE**  
594. ~~G783~~ capture/goal tier equality restore **DONE**  
595. ~~G784~~ phone tf-book-chip CSS **DONE**  
596. ~~G785~~ phone tf-family-chip CSS **DONE**  
597. ~~G786~~ phone tf-family-head CSS **DONE**  
598. ~~G787~~ phone tf-family-scroll h4 CSS **DONE**  
599. ~~G788~~ phone tf-family-row CSS **DONE**  
600. ~~G789~~ roof/village presence **DONE**  
601. ~~G790~~ shore/fire spot presence **DONE**  
602. ~~G791~~ spot floor presence **DONE**  
603. ~~G792~~ music-pad floor presence **DONE**  
604. ~~G793~~ phone tf-family-muted CSS **DONE**  
605. ~~G794~~ phone tf-family-x CSS **DONE**  
606. ~~G795~~ phone tf-exch-cols CSS **DONE**  
607. ~~G796~~ phone tf-steal-x CSS **DONE**  
608. ~~G797~~ phone tf-book-quote CSS **DONE**  
609. ~~G798~~ thunder/heartbeat presence **DONE**  
610. ~~G799~~ music lead presence **DONE**  
611. ~~G800~~ tension pad presence **DONE**  
612. ~~G801~~ travel pads presence **DONE**  
613. ~~G802~~ ui toast floor presence **DONE**  
614. ~~G803~~ phone tf-trader-x CSS **DONE**  
615. ~~G804~~ phone tf-exch-x CSS **DONE**  
616. ~~G805~~ phone tf-exch-ok CSS **DONE**  
617. ~~G806~~ phone tf-trader-meter CSS **DONE**  
618. ~~G807~~ phone tf-book-x CSS **DONE**  
619. ~~G808~~ bed floor / cicadas presence **DONE**  
620. ~~G809~~ deer/lizard/bird + wetland/threat presence **DONE**  
621. ~~G810~~ animal-small presence **DONE**  
622. ~~G811~~ step floor presence **DONE**  
623. ~~G812~~ hoof / horse floor presence **DONE**  
624. ~~G813~~ phone cs-tabs CSS **DONE**  
625. ~~G814~~ phone cs-tab CSS **DONE**  
626. ~~G815~~ phone cs-tile CSS **DONE**  
627. ~~G816~~ phone cs-tpic CSS **DONE**  
628. ~~G817~~ phone sc-text CSS **DONE**  
629. ~~G818~~ roof/village presence **DONE**  
630. ~~G819~~ shore/fire spot presence **DONE**  
631. ~~G820~~ spot floor presence **DONE**  
632. ~~G821~~ music-pad floor presence **DONE**  
633. ~~G822~~ motion SFX presence **DONE**  
634. ~~G823~~ phone sc-who CSS **DONE**  
635. ~~G824~~ phone sc-skip CSS **DONE**  
636. ~~G825~~ phone sc-choices CSS **DONE**  
637. ~~G826~~ phone sc-next CSS **DONE**  
638. ~~G827~~ phone story-prompt CSS **DONE**  
639. ~~G828~~ thunder/heartbeat presence **DONE**  
640. ~~G829~~ music lead presence **DONE**  
641. ~~G830~~ tension pad presence **DONE**  
642. ~~G831~~ travel pads presence **DONE**  
643. ~~G832~~ hit materials presence **DONE**  
644. ~~G833+~~ stopped — owner GX supersedes  
645. **GX1** release recovery + QA tester — IN PROGRESS  
646. GX2–GX8 per owner inbox

---

## 9. What “stupid” looks like (do not do this)

- Edit 40 files “for cleanliness”
- Create a second horse system beside `horse-aa.ts`
- Open a PR unasked
- Rewrite UI to purple glow
- Claim DONE without tests
- Touch `shared/world/**` from CLIENT without a named hook + HANDOFF note
- Wait for investor ping to continue backlog

---

## 10. Start command for a new AI

1. Read `docs/STUDIO-PLAYBOOK.md` (this file) end to end.  
2. Read last 30 lines of `coord/HANDOFF.md`.  
3. Claim next backlog id with a HANDOFF “IN PROGRESS” line.  
4. Fill a task card (§4).  
5. Ship. Push. Stop or take next item.

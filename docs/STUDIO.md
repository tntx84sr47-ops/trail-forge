# Studio charter — investor mode

**You (investor):** fund + approve **phase exits** only.  
**Studio:** owns backlog, lanes, shipping. Do not wait for a ping every 2 minutes.

Full idiot-proof ops: **`docs/STUDIO-PLAYBOOK.md`** (read that first if you are a new AI).

## North star

**Rust survival weight × ArcheAge travel/mount fantasy**, readable on phone, **free iPhone via PWA** (Safari → Home Screen).

## Lanes

| Lane | Owns |
|------|------|
| WORLD | Terrain, villages, travel, horse sim, map |
| ITEMS | Craft, gear, economy, bags, progression |
| COMBAT | Creatures, bosses, telegraphs |
| CLIENT | 3D, audio, HUD, PWA, performance |
| LIVEOPS | Save, rooms, telemetry, QA gates |

## Phases

- **A — Playable slice:** mostly landed (G147–G163)
- **B — Rust×AA weight:** cleared (G163–G172)
- **C — Live product:** cleared (G173–G189)
- **D — Depth + retention:** seasonal liveops → travel fantasy → phone polish

## Backlog (take top item)

### Phase C (cleared)
1. ~~G173–G189~~ **DONE** (telegraph → stems → duck → rooms → lantern → gear → chat → hay → icons → pack/saddlebag → normals → gallop → gear LOD → seasonal bias)

### Phase D (active)
1. ~~G190~~ Building atlas impostors (canvas silhouette cross-quad) **DONE**
2. ~~G191~~ Horse stamina / Dash HUD read **DONE**
3. ~~G192~~ Harvest seasonal market quotes (food/fiber) **DONE**
4. ~~G193~~ Quiet-hours soft-cap + presence pass 2 **DONE**
5. ~~G194~~ Remote hero wearGear sync (slice wardrobe) **DONE**
6. ~~G195~~ Trade-pack burden chip on mount HUD **DONE**
7. ~~G196~~ Red-test cleanup (kid toasts, Dash living mul, hub PIN gap, craft bed, raccoon budget, ITEMS-GRAPH) **DONE**
8. ~~G197~~ Living-mount warn HUD (hunger/stamina low chips) **DONE**
9. ~~G198~~ Pack destination bearing (compass + meters on haul chip) **DONE**
10. ~~G199~~ Pack dest marker on world map **DONE**
11. ~~G200~~ Phone pack-chip + mount bar compact CSS **DONE**
12. ~~G201~~ Horse feed/hurt audio stings **DONE**
13. ~~G202~~ Seasonal toast chime **DONE**
14. ~~G203~~ Pack near/ready approach chip **DONE**
15. ~~G204~~ Map trail route to pack dest **DONE**
16. ~~G205~~ Pack load/deliver audio **DONE**
17. ~~G206~~ Liveops chip above minimap **DONE**
18. ~~G207~~ Villager greet audio on wave **DONE**
19. ~~G208~~ Minimap haul bearing arrow **DONE**
20. ~~G209~~ Pack cancel + horse summon audio **DONE**
21. ~~G210~~ Phone liveops chip CSS **DONE**
22. ~~G211~~ Hay icon/weight/i18n CI fix **DONE**
23. ~~G212~~ Three-free vitest modules for CI **DONE**
24. ~~G213~~ Horse dismiss/mode toast audio **DONE**
25. ~~G214~~ Vitest three→client alias **DONE**
26. ~~G215~~ Map-v2 liveops calendar chip **DONE**
27. ~~G216~~ Pack approach near/ready audio **DONE**
28. ~~G217~~ Phone map-v2 liveops CSS **DONE**
29. ~~G218~~ Map haul near/ready accent **DONE**
30. ~~G219~~ Minimap haul near/ready style **DONE**
31. ~~G220~~ Pack chip pulse + approach gain **DONE**
32. ~~G221~~ Pack-ui near/ready phase chrome **DONE**
33. ~~G222~~ Pack approach haptic **DONE**
34. ~~G223~~ Living-mount warn edge snort **DONE**
35. ~~G224~~ Hungry Feed! pulse **DONE**
36. ~~G225~~ Phone map-v2 season CSS **DONE**
37. ~~G226~~ Market harvest liveops banner **DONE**
38. ~~G227~~ Living-mount warn chip pulse **DONE**
39. ~~G228~~ Living-mount warn haptic **DONE**
40. ~~G229~~ Market Deliver ready pulse **DONE**
41. ~~G230~~ Market lantern-week banner **DONE**
42. ~~G231~~ Market storm-watch banner **DONE**
43. ~~G232~~ Pack-ui Deliver ready pulse **DONE**
44. ~~G233~~ Market event liveops banner **DONE**
45. ~~G234~~ Phone market liveops CSS **DONE**
46. ~~G235~~ NPC greet presence gain **DONE**
47. ~~G236~~ Liveops chime gain + minimap pulse **DONE**
48. ~~G237~~ Map-v2 liveops pulse **DONE**
49. ~~G238~~ Pack load/deliver presence gain **DONE**
50. ~~G239~~ Pack cancel presence gain **DONE**
51. ~~G240~~ Phone pack-pin CSS **DONE**
52. ~~G241~~ Horse-feed presence gain **DONE**
53. ~~G242~~ Horse-hurt presence gain **DONE**
54. ~~G243~~ Phone pack-chip CSS **DONE**
55. ~~G244~~ Horse-mount presence gain **DONE**
56. ~~G245~~ Horse-snort presence gain **DONE**
57. ~~G246~~ Horse cue gain test floor **DONE**
58. ~~G247~~ Phone horse-bag CSS **DONE**
59. ~~G248~~ Mount-edge horse haptic **DONE**
60. ~~G249~~ Dash-edge horse haptic **DONE**
61. ~~G250~~ G207 npcLife result + greet Point **DONE**
62. ~~G251~~ Pack load/deliver toast haptic **DONE**
63. ~~G252~~ Pack cancel toast haptic **DONE**
64. ~~G253~~ Horse feed/hurt toast haptic **DONE**
65. ~~G254~~ Horse summon/dismiss toast haptic **DONE**
66. ~~G255~~ Phone spawn-tip CSS **DONE**
67. ~~G256~~ Phone season + village-near CSS **DONE**
68. ~~G257~~ Phone near-dock CSS **DONE**
69. ~~G258~~ Phone chat-dock CSS **DONE**
70. ~~G259~~ Seasonal liveops toast haptic **DONE**
71. ~~G260~~ Villager wave greet haptic **DONE**
72. ~~G261~~ Phone gear wardrobe CSS **DONE**
73. ~~G262~~ Phone q1-pin CSS **DONE**
74. ~~G263~~ Horse follow/stay toast haptic **DONE**
75. ~~G264~~ Phone q1-scene CSS **DONE**
76. ~~G265~~ Phone q1-banner CSS **DONE**
77. ~~G266~~ Phone q1-reading CSS **DONE**
78. ~~G267~~ Phone crate-chip CSS **DONE**
79. ~~G268~~ Phone site-chip CSS **DONE**
80. ~~G269~~ Phone kitbar CSS **DONE**
81. ~~G270~~ Phone pn-toast CSS **DONE**
82. ~~G271~~ Phone kitbar-tip CSS **DONE**
83. ~~G272~~ Horse dash toast haptic **DONE**
84. ~~G273~~ Goal/skill presence gain **DONE**
85. ~~G274~~ Quest/skill toast haptic **DONE**
86. ~~G275~~ Capture presence gain **DONE**
87. ~~G276~~ Level-up presence gain **DONE**
88. ~~G277~~ Net/lasso presence gain **DONE**
89. ~~G278~~ Dart presence gain **DONE**
90. ~~G279~~ Phone explorer tiles CSS **DONE**
91. ~~G280~~ Craft presence gain **DONE**
92. ~~G281~~ Tree-fall presence gain **DONE**
93. ~~G282~~ Phone coins CSS **DONE**
94. ~~G283~~ Build-complete presence gain **DONE**
95. ~~G284~~ Pickup presence gain **DONE**
96. ~~G285~~ Phone parcel-chip CSS **DONE**
97. ~~G286~~ Phone parcel sheet CSS **DONE**
98. ~~G287~~ Hurt presence gain **DONE**
99. ~~G288~~ Eat/drink presence gain **DONE**
100. ~~G289~~ Demolish presence gain **DONE**
101. ~~G290~~ Build place presence gain **DONE**
102. ~~G291~~ Phone fs-tip CSS **DONE**
103. ~~G292~~ Travel presence gain **DONE**
104. ~~G293~~ Door/chest presence gain **DONE**
105. ~~G294~~ Splash/water-exit presence gain **DONE**
106. ~~G295~~ Jump/land-hard presence gain **DONE**
107. ~~G296~~ Phone hero-plate CSS **DONE**
108. ~~G297~~ Queue cue presence gain **DONE**
109. ~~G298~~ Land-soft/swim presence gain **DONE**
110. ~~G299~~ Telegraph sting presence **DONE**
111. ~~G300~~ UI-error presence gain **DONE**
112. ~~G301~~ Phone gear-sheet CSS **DONE**
113. ~~G302~~ Phone family sheet CSS **DONE**
114. ~~G303~~ Phone trader sheet CSS **DONE**
115. ~~G304~~ Phone board-chip CSS **DONE**
116. ~~G305~~ Hit wood/stone/metal presence **DONE**
117. ~~G306~~ Hit grass/water presence **DONE**
118. ~~G307~~ Craft station presence **DONE**
119. ~~G308~~ Phone exch sheet CSS **DONE**
120. ~~G309~~ Phone steal sheet CSS **DONE**
121. ~~G310~~ Phone family-chip CSS **DONE**
122. ~~G311~~ Phone trader-chip CSS **DONE**
123. ~~G312~~ Phone exch-chip CSS **DONE**
124. ~~G313~~ Phone steal-chip CSS **DONE**
125. ~~G314~~ UI chrome presence **DONE**
126. ~~G315~~ Roof-rain presence **DONE**
127. ~~G316~~ Phone murk-tip CSS **DONE**
128. ~~G317~~ Phone mount-orb CSS **DONE**
129. ~~G318~~ Spot ambience presence **DONE**
130. ~~G319~~ Bed ambience presence **DONE**
131. ~~G320~~ Music lead presence **DONE**
132. ~~G321~~ Phone book sheet CSS **DONE**
133. ~~G322~~ Phone rematch toast CSS **DONE**
134. ~~G323~~ Animal presence **DONE**
135. ~~G324~~ Step presence **DONE**
136. ~~G325~~ Eat/drink toast haptic **DONE**
137. ~~G326~~ Capture toast haptic **DONE**
138. ~~G327~~ Travel toast haptic **DONE**
139. ~~G328~~ Craft toast haptic **DONE**
140. ~~G329~~ Phone site sheet CSS **DONE**
141. ~~G330~~ Phone board sheet CSS **DONE**
142. ~~G331~~ Demolish toast haptic **DONE**
143. ~~G332~~ Level-up toast haptic **DONE**
144. ~~G333~~ Gather toast haptic **DONE**
145. ~~G334~~ Phone crate sheet CSS **DONE**
146. ~~G335~~ Phone pack sheet CSS **DONE**
147. ~~G336~~ Lock toast haptic **DONE**
148. ~~G337~~ Music pad presence **DONE**
149. ~~G338~~ Hoof presence **DONE**
150. ~~G339~~ Phone XP pulse CSS **DONE**
151. ~~G340~~ Build toast haptic **DONE**
152. ~~G341~~ Horse floor presence **DONE**
153. ~~G342~~ Thunder presence **DONE**
154. ~~G343~~ Craft queued haptic **DONE**
155. ~~G344~~ Denial toast haptic **DONE**
156. ~~G345~~ Heartbeat presence **DONE**
157. ~~G346~~ Travel-open toast haptic **DONE**
158. ~~G347~~ Pack deny/ready toast haptic **DONE**
159. ~~G348~~ Horse bag toast haptic **DONE**
160. ~~G349~~ Panel edge haptic **DONE**
161. ~~G350~~ Panel UI chrome haptic **DONE**
162. ~~G351~~ Spot-village presence **DONE**
163. ~~G352~~ Tension pad presence **DONE**
164. ~~G353~~ Animal-fear presence **DONE**
165. ~~G354~~ Phone menu-save CSS **DONE**
166. ~~G355~~ Hard land haptic **DONE**
167. ~~G356~~ Lightning fx haptic **DONE**
168. ~~G357~~ Water enter haptic **DONE**
169. ~~G358~~ Soft land haptic **DONE**
170. ~~G359~~ Warm/sunset pad presence **DONE**
171. ~~G360~~ Lasso toast haptic **DONE**
172. ~~G361~~ Miss toast haptic **DONE**
173. ~~G362~~ XP earn toast haptic **DONE**
174. ~~G363~~ Fatigue toast haptic **DONE**
175. ~~G364~~ Rematch toast haptic **DONE**
176. ~~G365~~ Save toast haptic **DONE**
177. ~~G366~~ Phone panel chat CSS **DONE**
178. ~~G367~~ Farm toast haptic **DONE**
179. ~~G368~~ Ward/family toast haptic **DONE**
180. ~~G369~~ Companion toast haptic **DONE**
181. ~~G370~~ Village trade toast haptic **DONE**
182. ~~G371~~ Barter deny toast haptic **DONE**
183. ~~G372~~ Focus/water/rain pad presence **DONE**
184. ~~G373~~ Native toast haptic **DONE**
185. ~~G374~~ Village raid toast haptic **DONE**
186. ~~G375~~ New-game toast haptic **DONE**
187. ~~G376~~ Phone travel panel CSS **DONE**
188. ~~G377~~ Panel z-index over bag **DONE**
189. ~~G378~~ Phone travel-row CSS **DONE**
190. ~~G379~~ Water-exit haptic **DONE**
191. ~~G380~~ Wolf presence **DONE**
192. ~~G381~~ Phone dialog sheet CSS **DONE**
193. ~~G382~~ Phone dlg-x CSS **DONE**
194. ~~G383~~ Phone trade-cols CSS **DONE**
195. ~~G384~~ Phone trade-bar CSS **DONE**
196. ~~G385~~ Phone level-banner CSS **DONE**
197. ~~G386~~ Phone hero-sheet CSS **DONE**
198. ~~G387~~ Phone native-card CSS **DONE**
199. ~~G388~~ Phone away-list CSS **DONE**
200. ~~G389~~ Phone craft-sheet CSS **DONE**
201. ~~G390~~ Resource toast haptic **DONE**
202. ~~G391~~ Native hire-deny haptic **DONE**
203. ~~G392~~ Hire-brought haptic **DONE**
204. ~~G393~~ Crocodile presence **DONE**
205. ~~G394~~ Shore spot presence **DONE**
206. ~~G395~~ Phone gather-card CSS **DONE**
207. ~~G396~~ Phone craft-chip CSS **DONE**
208. ~~G397~~ Phone thought-cloud CSS **DONE**
209. ~~G398~~ Cart toast haptic **DONE**
210. ~~G399~~ Market toast haptic **DONE**
211. ~~G400~~ Parcel toast haptic **DONE**
212. ~~G401~~ Pet/husbandry haptic **DONE**
213. ~~G402~~ Job toast haptic **DONE**
214. ~~G403~~ Night pad presence **DONE**
215. ~~G404~~ Fire spot presence **DONE**
216. ~~G405~~ Phone speech-bubble CSS **DONE**
217. ~~G406~~ Phone toast CSS **DONE**
218. ~~G407~~ Dialog toast haptic **DONE**
219. ~~G408~~ Exchange toast haptic **DONE**
220. ~~G409~~ Order toast haptic **DONE**
221. ~~G410~~ Freight toast haptic **DONE**
222. ~~G411~~ Tool toast haptic **DONE**
223. ~~G412~~ Quest toast haptic **DONE**
224. ~~G413~~ Frog presence **DONE**
225. ~~G414~~ Manatee presence **DONE**
226. ~~G415~~ Phone child-hint CSS **DONE**
227. ~~G416~~ Phone world-prompt CSS **DONE**
228. ~~G417~~ Phone hotbar CSS **DONE**
229. ~~G418~~ Work-order toast haptic **DONE**
230. ~~G419~~ Boss toast haptic **DONE**
231. ~~G420~~ B1 thief toast haptic **DONE**
232. ~~G421~~ Photo toast haptic **DONE**
233. ~~G422~~ PIN toast haptic **DONE**
234. ~~G423~~ Profession toast haptic **DONE**
235. ~~G424~~ Osprey presence **DONE**
236. ~~G425~~ Phone stick CSS **DONE**
237. ~~G426~~ Phone combat CSS **DONE**
238. ~~G427~~ Fertilizer toast haptic **DONE**
239. ~~G428~~ Earthworks toast haptic **DONE**
240. ~~G429~~ Pack leftover haptic **DONE**
241. ~~G430~~ Season toast haptic **DONE**
242. ~~G431~~ Family store haptic **DONE**
243. ~~G432~~ Crane presence **DONE**
244. ~~G433~~ Heron presence **DONE**
245. ~~G434~~ Peacock presence **DONE**
246. ~~G435~~ Phone vitals CSS **DONE**
247. ~~G436~~ Phone orbs CSS **DONE**
248. ~~G437~~ Refit toast haptic **DONE**
249. ~~G438~~ Save-error haptic **DONE**
250. ~~G439~~ MP gate haptic **DONE**
251. ~~G440~~ Spawn/crop/repair haptic **DONE**
252. ~~G441~~ Trader/skill haptic **DONE**
253. ~~G442~~ Flamingo presence **DONE**
254. ~~G443~~ Pelican presence **DONE**
255. ~~G444~~ Ibis presence **DONE**
256. ~~G445~~ Survival toast haptic **DONE**
257. ~~G446~~ Inventory toast haptic **DONE**
258. ~~G447~~ Meta toast haptic **DONE**
259. ~~G448~~ Spoonbill presence **DONE**
260. ~~G449~~ Lizard presence **DONE**
261. ~~G450~~ Bird presence **DONE**
262. ~~G451~~ Phone top-actions CSS **DONE**
263. ~~G452~~ Phone party-menu CSS **DONE**
264. ~~G453~~ Day pad presence **DONE**
265. ~~G454~~ Deer presence **DONE**
266. ~~G455~~ Phone menu-card CSS **DONE**
267. ~~G456~~ Phone cplate/wtag CSS **DONE**
268. ~~G457~~ Phone edge-tag CSS **DONE**
269. ~~G458~~ Phone presence-name CSS **DONE**
270. ~~G459~~ Phone net-banner CSS **DONE**
271. ~~G460~~ Bed cicadas presence **DONE**
272. ~~G461~~ Hit-grass presence **DONE**
273. ~~G462~~ Hit-water presence **DONE**
274. ~~G463~~ Phone craftmap CSS **DONE**
275. ~~G464~~ Phone native-bar CSS **DONE**
276. ~~G465~~ Phone goal-marker CSS **DONE**
277. ~~G466~~ Phone icon-tip CSS **DONE**
278. ~~G467~~ Phone legend CSS **DONE**
279. ~~G468~~ Phone panel-grid CSS **DONE**
280. ~~G469~~ Phone market sheet CSS **DONE**
281. ~~G470~~ Phone tg-join CSS **DONE**
282. ~~G471~~ Soft land/swim presence **DONE**
283. ~~G472~~ Craft-station presence **DONE**
284. ~~G473~~ Phone reticle CSS **DONE**
285. ~~G474~~ Phone sp-bar CSS **DONE**
286. ~~G475~~ Phone pet/mini-done CSS **DONE**
287. ~~G476~~ Phone q1-ring CSS **DONE**
288. ~~G477~~ Phone q1-pin text CSS **DONE**
289. ~~G478~~ Tele sting presence **DONE**
290. ~~G479~~ Horse-dash presence **DONE**
291. ~~G480~~ Heartbeat presence **DONE**
292. ~~G481~~ Thunder presence **DONE**
293. ~~G482~~ Music lead presence **DONE**
294. ~~G483~~ Phone brand-block CSS **DONE**
295. ~~G484~~ Phone orb-cap CSS **DONE**
296. ~~G485~~ Phone cq-row CSS **DONE**
297. ~~G486~~ Phone gather-hold CSS **DONE**
298. ~~G487~~ Phone cmap-filters CSS **DONE**
299. ~~G488~~ Seasonal-chime presence **DONE**
300. ~~G489~~ Npc-greet presence **DONE**
301. ~~G490~~ Splash presence **DONE**
302. ~~G491~~ Jump/land presence **DONE**
303. ~~G492~~ Queue-cue presence **DONE**
304. ~~G493~~ Phone menu chrome CSS **DONE**
305. ~~G494~~ Phone photo-grid CSS **DONE**
306. ~~G495~~ Phone mk-row CSS **DONE**
307. ~~G496~~ Phone stick-zone CSS **DONE**
308. ~~G497~~ UI chrome presence **DONE**
309. ~~G498~~ Roof-rain presence **DONE**
310. ~~G499~~ Animal-small presence **DONE**
311. ~~G500~~ Pack-near presence **DONE**
312. ~~G501~~ Horse-care presence **DONE**
313. ~~G502~~ Pack-load presence **DONE**
314. ~~G503~~ Phone topbar CSS **DONE**
315. ~~G504~~ Phone look-pad CSS **DONE**
316. ~~G505~~ Phone zoom-reset CSS **DONE**
317. ~~G506~~ Phone trade-mid CSS **DONE**
318. ~~G507~~ Phone mk-note CSS **DONE**
319. ~~G508~~ Pack-cancel presence **DONE**
320. ~~G509~~ Eat/drink presence **DONE**
321. ~~G510~~ Door/chest presence **DONE**
322. ~~G511~~ Net/lasso/dart presence **DONE**
323. ~~G512~~ Build place/complete presence **DONE**
324. ~~G513~~ Phone minimap-tag CSS **DONE**
325. ~~G514~~ Phone tutorial CSS **DONE**
326. ~~G515~~ Phone bar-label CSS **DONE**
327. ~~G516~~ Phone inv-hint CSS **DONE**
328. ~~G517~~ Phone toast-stack CSS **DONE**
329. ~~G518~~ Step presence **DONE**
330. ~~G519~~ Hit materials presence **DONE**
331. ~~G520~~ Telegraph presence **DONE**
332. ~~G521~~ Thunder presence **DONE**
333. ~~G522~~ Heartbeat presence **DONE**
334. ~~G523~~ Phone chip.tiny CSS **DONE**
335. ~~G524~~ Phone rotate-card CSS **DONE**
336. ~~G525~~ Phone recipe-row CSS **DONE**
337. ~~G526~~ Phone menu-row CSS **DONE**
338. ~~G527~~ Phone hint-line CSS **DONE**
339. ~~G528~~ Hoof presence **DONE**
340. ~~G529~~ Pickup/build presence **DONE**
341. ~~G530~~ Music lead presence **DONE**
342. ~~G531~~ Roof/village presence **DONE**
343. ~~G532~~ Horse floor presence **DONE**
344. ~~G533~~ Phone hb qty CSS **DONE**
345. ~~G534~~ Phone pn-foot CSS **DONE**
346. ~~G535~~ Phone fps-chip CSS **DONE**
347. ~~G536~~ Phone need-chip CSS **DONE**
348. ~~G537~~ Phone cmap-costs CSS **DONE**
349. ~~G538~~ Shore/fire spot presence **DONE**
350. ~~G539~~ Bed-cicadas presence **DONE**
351. ~~G540~~ Deer/lizard/bird presence **DONE**
352. ~~G541~~ Tension pad presence **DONE**
353. ~~G542~~ Fear/wolf/croc presence **DONE**
354. ~~G543~~ Phone hint-miss CSS **DONE**
355. ~~G544~~ Phone presence-badge CSS **DONE**
356. ~~G545~~ Phone goal-only CSS **DONE**
357. ~~G546~~ Phone tut-skip CSS **DONE**
358. ~~G547~~ Phone cmap-actions CSS **DONE**
359. ~~G548~~ Travel pads presence **DONE**
360. ~~G549~~ Day pad presence **DONE**
361. ~~G550~~ Spot floor presence **DONE**
362. ~~G551~~ Bed floor presence **DONE**
363. ~~G552~~ Animal-small presence **DONE**
364. ~~G553~~ Phone perf-hud CSS **DONE**
365. ~~G554~~ Phone orb-ico CSS **DONE**
366. ~~G555~~ Phone stick-ring CSS **DONE**
367. ~~G556~~ Phone inv-hot CSS **DONE**
368. ~~G557~~ Phone error-toast CSS **DONE**
369. ~~G558~~ Pack-near presence **DONE**
370. ~~G559~~ Seasonal-chime presence **DONE**
371. ~~G560~~ Pack-load presence **DONE**
372. ~~G561~~ Horse-dash presence **DONE**
373. ~~G562~~ Animal floor presence **DONE**
374. ~~G563~~ Phone v-stock CSS **DONE**
375. ~~G564~~ Phone native-hp CSS **DONE**
376. ~~G565~~ Phone wp-hold CSS **DONE**
377. ~~G566~~ Phone pwa-hint CSS **DONE**
378. ~~G567~~ Phone fx-float CSS **DONE**
379. ~~G568~~ Music lead presence **DONE**
380. ~~G569~~ Telegraph presence **DONE**
381. ~~G570~~ Thunder/heartbeat presence **DONE**
382. ~~G571~~ Music-pad floor presence **DONE**
383. ~~G572~~ Music floor presence **DONE**
384. ~~G573~~ Phone v-proj CSS **DONE**
385. ~~G574~~ Phone dlg-line CSS **DONE**
386. ~~G575~~ Phone rel-bar CSS **DONE**
387. ~~G576~~ Phone skill-card CSS **DONE**
388. ~~G577~~ Phone away-ok CSS **DONE**
389. ~~G578~~ Goal/capture presence **DONE**
390. ~~G579~~ Craft/hurt presence **DONE**
391. ~~G580~~ Eat/door presence **DONE**
392. ~~G581~~ Travel/ui presence **DONE**
393. ~~G582~~ Level/build-complete presence **DONE**
394. ~~G583~~ Phone skill-family CSS **DONE**
395. ~~G584~~ Phone recipe.miss CSS **DONE**
396. ~~G585~~ Phone cell.picked CSS **DONE**
397. ~~G586~~ Phone hint-craft.ready CSS **DONE**
398. ~~G587~~ Phone net-banner.solo CSS **DONE**
399. ~~G588~~ Splash presence **DONE**
400. ~~G589~~ Jump/land presence **DONE**
401. ~~G590~~ Queue-cue presence **DONE**
402. ~~G591~~ Hit materials presence **DONE**
403. ~~G592~~ Build place presence **DONE**
404. ~~G593~~ Phone gather-hp CSS **DONE**
405. ~~G594~~ Phone mk-tab CSS **DONE**
406. ~~G595~~ Phone mk-chip CSS **DONE**
407. ~~G596~~ Phone skill-txt CSS **DONE**
408. ~~G597~~ Phone mk-wallet CSS **DONE**
409. ~~G598~~ Pickup presence **DONE**
410. ~~G599~~ Net/lasso/dart presence **DONE**
411. ~~G600~~ Thunder/heartbeat presence **DONE**
412. ~~G601~~ Tension pad presence **DONE**
413. ~~G602~~ Travel pads presence **DONE**
414. ~~G603~~ Phone mk-b CSS **DONE**
415. ~~G604~~ Phone mk-step CSS **DONE**
416. ~~G605~~ Phone mk-xwrap CSS **DONE**
417. ~~G606~~ Phone center-dot CSS **DONE**
418. ~~G607~~ Phone craft-queue CSS **DONE**
419. ~~G608~~ Roof/village presence **DONE**
420. ~~G609~~ Shore/fire spot presence **DONE**
421. ~~G610~~ Wetland/threat fauna presence **DONE**
422. ~~G611~~ Step/hoof presence **DONE**
423. ~~G612~~ Horse floor presence **DONE**
424. ~~G613~~ Phone mk-best CSS **DONE**
425. ~~G614~~ Phone mk-status CSS **DONE**
426. ~~G615~~ Phone mk-xact CSS **DONE**
427. ~~G616~~ Phone travel-list CSS **DONE**
428. ~~G617~~ Phone skill-list CSS **DONE**
429. ~~G618~~ Bed floor presence **DONE**
430. ~~G619~~ Deer/lizard/bird presence **DONE**
431. ~~G620~~ Animal-small presence **DONE**
432. ~~G621~~ Music lead presence **DONE**
433. ~~G622~~ Thunder/heartbeat presence **DONE**
434. ~~G623~~ Phone hint-empty/ok CSS **DONE**
435. ~~G624~~ Phone lvl-row CSS **DONE**
436. ~~G625~~ Phone mk-nm/tr CSS **DONE**
437. ~~G626~~ Phone mk-ic CSS **DONE**
438. ~~G627~~ Phone presence-tri.lg CSS **DONE**
439. ~~G628~~ Spot floor presence **DONE**
440. ~~G629~~ Music-pad floor presence **DONE**
441. ~~G630~~ Animal floor presence **DONE**
442. ~~G631~~ UI-toast floor presence **DONE**
443. ~~G632~~ Telegraph presence **DONE**
444. ~~G633~~ Phone tf-book-chip CSS **DONE**
445. ~~G634~~ Phone hint-k CSS **DONE**
446. ~~G635~~ Phone skill-ico CSS **DONE**
447. ~~G636~~ Phone toast-gi CSS **DONE**
448. ~~G637~~ Phone cs-tile ico CSS **DONE**
449. ~~G638~~ Roof/village presence **DONE**
450. ~~G639~~ Shore/fire presence **DONE**
451. ~~G640~~ Bed floor presence **DONE**
452. ~~G641~~ Music lead presence **DONE**
453. ~~G642~~ Thunder/heartbeat presence **DONE**
454. ~~G643~~ Phone icon-btn gi CSS **DONE**
455. ~~G644~~ Phone hb gi CSS **DONE**
456. ~~G645~~ Phone cell gi CSS **DONE**
457. ~~G646~~ Phone wp-ico gi CSS **DONE**
458. ~~G647~~ Phone cs-make gi CSS **DONE**
459. ~~G648~~ Deer/lizard/bird presence **DONE**
460. ~~G649~~ Animal-small presence **DONE**
461. ~~G650~~ Wetland/threat fauna presence **DONE**
462. ~~G651~~ Tension pad presence **DONE**
463. ~~G652~~ Travel pads presence **DONE**
464. ~~G653~~ Phone signpost pn-head CSS **DONE**
465. ~~G654~~ Phone pn-head gap CSS **DONE**
466. ~~G655~~ Phone ic-ico gi CSS **DONE**
467. ~~G656~~ Phone cs-hero gi CSS **DONE**
468. ~~G657~~ Phone cs-tile nm CSS **DONE**
469. ~~G658~~ Step floor presence **DONE**
470. ~~G659~~ Hoof floor presence **DONE**
471. ~~G660~~ Horse floor presence **DONE**
472. ~~G661~~ Spot floor presence **DONE**
473. ~~G662~~ Music-pad floor presence **DONE**
474. ~~G663~~ Phone tf-book-npc CSS **DONE**
475. ~~G664~~ Phone tf-book-npc-note CSS **DONE**
476. ~~G665~~ Phone tf-book-quote CSS **DONE**
477. ~~G666~~ Phone cs-title CSS **DONE**
478. ~~G667~~ Phone cs-badge CSS **DONE**
479. ~~G668~~ Roof/village presence **DONE**
480. ~~G669~~ Shore/fire presence **DONE**
481. ~~G670~~ Animal floor presence **DONE**
482. ~~G671~~ Telegraph presence **DONE**
483. ~~G672~~ UI-toast floor presence **DONE**
484. ~~G673~~ Phone cs-desc CSS **DONE**
485. ~~G674~~ Phone cs-costs CSS **DONE**
486. ~~G675~~ Phone cs-q CSS **DONE**
487. ~~G676~~ Phone cs-dot CSS **DONE**
488. ~~G677~~ Phone tf-book-fills CSS **DONE**
489. ~~G678~~ Thunder/heartbeat presence **DONE**
490. ~~G679~~ Music lead presence **DONE**
491. ~~G680~~ Bed floor presence **DONE**
492. ~~G681~~ Deer/lizard/bird presence **DONE**
493. ~~G682~~ Animal-small presence **DONE**
494. ~~G683~~ Phone cs-empty CSS **DONE**
495. ~~G684~~ Phone cs-hero CSS **DONE**
496. ~~G685~~ Phone cs-qty CSS **DONE**
497. ~~G686~~ Phone cs-qlabel CSS **DONE**
498. ~~G687~~ Phone tf-book-ord CSS **DONE**
499. ~~G688~~ Tension pad presence **DONE**
500. ~~G689~~ Travel pads presence **DONE**
501. ~~G690~~ Step floor presence **DONE**
502. ~~G691~~ Hoof floor presence **DONE**
503. ~~G692~~ Horse floor presence **DONE**
504. ~~G693~~ Phone tf-book-row CSS **DONE**
505. ~~G694~~ Phone tf-book-depth CSS **DONE**
506. ~~G695~~ Phone tf-book-x CSS **DONE**
507. ~~G696~~ Phone cs-goal CSS **DONE**
508. ~~G697~~ Phone cs-job CSS **DONE**
509. ~~G698~~ Roof/village presence **DONE**
510. ~~G699~~ Shore/fire presence **DONE**
511. ~~G700~~ Spot floor presence **DONE**
512. ~~G701~~ Music-pad floor presence **DONE**
513. ~~G702~~ UI-toast floor presence **DONE**
514. ~~G703~~ Phone cs-jtx CSS **DONE**
515. ~~G704~~ Phone cs-jx CSS **DONE**
516. ~~G705~~ Phone cs-jbar CSS **DONE**
517. ~~G706~~ Phone tf-book-scroll h4 CSS **DONE**
518. ~~G707~~ Phone tf-book-head status CSS **DONE**
519. ~~G708~~ Thunder/heartbeat presence **DONE**
520. ~~G709~~ Music lead presence **DONE**
521. ~~G710~~ Bed floor presence **DONE**
522. ~~G711~~ Deer/lizard/bird presence **DONE**
523. ~~G712~~ Animal-small presence **DONE**
524. ~~G713~~ Phone cs-dscroll CSS **DONE**
525. ~~G714~~ Phone cs-dfoot CSS **DONE**
526. ~~G715~~ Phone cs-why CSS **DONE**
527. ~~G716~~ Phone cs-meta CSS **DONE**
528. ~~G717~~ Phone cs-src CSS **DONE**
529. ~~G718~~ Tension pad presence **DONE**
530. ~~G719~~ Travel pads presence **DONE**
531. ~~G720~~ Step floor presence **DONE**
532. ~~G721~~ Hoof floor presence **DONE**
533. ~~G722~~ Horse floor presence **DONE**
534. ~~G723~~ Phone tf-book-foot CSS **DONE**
535. ~~G724~~ Phone tf-book-go.limit CSS **DONE**
536. ~~G725~~ Phone cs-go CSS **DONE**
537. ~~G726~~ Phone cs-ci CSS **DONE**
538. ~~G727~~ Phone cs-cn CSS **DONE**
539. ~~G728~~ Roof/village presence **DONE**
540. ~~G729~~ Shore/fire presence **DONE**
541. ~~G730~~ Spot floor presence **DONE**
542. ~~G731~~ Music-pad floor presence **DONE**
543. ~~G732~~ Net/lasso/dart presence **DONE**
544. ~~G733~~ Phone cs-actions CSS **DONE**
545. ~~G734~~ Phone cs-qty max CSS **DONE**
546. ~~G735~~ Phone tf-book-head CSS **DONE**
547. ~~G736~~ Phone tf-pack-pin-arrow CSS **DONE**
548. ~~G737~~ Phone tf-pack-pin-text CSS **DONE**
549. ~~G738~~ Thunder/heartbeat presence **DONE**
550. ~~G739~~ Music lead presence **DONE**
551. ~~G740~~ Tension pad presence **DONE**
552. ~~G741~~ Travel pads presence **DONE**
553. ~~G742~~ Pickup presence **DONE**
554. ~~G743~~ Phone tf-pack-pin-dist CSS **DONE**
555. ~~G744~~ Phone tf-pack-chip CSS **DONE**
556. ~~G745~~ Phone tf-pack-ring-ico CSS **DONE**
557. ~~G746~~ Phone cs-queue CSS **DONE**
558. ~~G747~~ Phone cs-make CSS **DONE**
559. ~~G748~~ Bed floor / cicadas presence **DONE**
560. ~~G749~~ Deer/lizard/bird + wetland/threat presence **DONE**
561. ~~G750~~ Animal-small presence **DONE**
562. ~~G751~~ Step floor presence **DONE**
563. ~~G752~~ Hoof / horse floor presence **DONE**
564. ~~G753~~ Phone tf-trader-chip CSS **DONE**
565. ~~G754~~ Phone tf-trader-head CSS **DONE**
566. ~~G755~~ Phone tf-trader-note CSS **DONE**
567. ~~G756~~ Phone tf-trader-row CSS **DONE**
568. ~~G757~~ Phone tf-trader-rec CSS **DONE**
569. ~~G758~~ Roof/village presence **DONE**
570. ~~G759~~ Shore/fire spot presence **DONE**
571. ~~G760~~ Spot floor presence **DONE**
572. ~~G761~~ Music-pad floor presence **DONE**
573. ~~G762~~ Net/lasso/dart presence **DONE**
574. ~~G763~~ Phone tf-exch-chip CSS **DONE**
575. ~~G764~~ Phone tf-exch-head CSS **DONE**
576. ~~G765~~ Phone tf-exch-note CSS **DONE**
577. ~~G766~~ Phone tf-exch-row CSS **DONE**
578. ~~G767~~ Phone tf-steal-chip CSS **DONE**
579. ~~G768~~ Thunder/heartbeat presence **DONE**
580. ~~G769~~ Music lead presence **DONE**
581. ~~G770~~ Tension pad presence **DONE**
582. ~~G771~~ Travel pads presence **DONE**
583. ~~G772~~ Pickup presence **DONE**
584. ~~G773~~ Phone tf-steal-head CSS **DONE**
585. ~~G774~~ Phone tf-steal-note CSS **DONE**
586. ~~G775~~ Phone tf-steal-row CSS **DONE**
587. ~~G776~~ Phone tf-exch-offer CSS **DONE**
588. ~~G777~~ Phone tf-exch-status CSS **DONE**
589. ~~G778~~ Bed floor / cicadas presence **DONE**
590. ~~G779~~ Deer/lizard/bird + wetland/threat presence **DONE**
591. ~~G780~~ Animal-small presence **DONE**
592. ~~G781~~ Step floor presence **DONE**
593. ~~G782~~ Hoof / horse floor presence **DONE**
594. ~~G783~~ Capture/goal tier equality restore **DONE**
595. ~~G784~~ Phone tf-book-chip CSS **DONE**
596. ~~G785~~ Phone tf-family-chip CSS **DONE**
597. ~~G786~~ Phone tf-family-head CSS **DONE**
598. ~~G787~~ Phone tf-family-scroll h4 CSS **DONE**
599. ~~G788~~ Phone tf-family-row CSS **DONE**
600. ~~G789~~ Roof/village presence **DONE**
601. ~~G790~~ Shore/fire spot presence **DONE**
602. ~~G791~~ Spot floor presence **DONE**
603. ~~G792~~ Music-pad floor presence **DONE**
604. ~~G793~~ Phone tf-family-muted CSS **DONE**
605. ~~G794~~ Phone tf-family-x CSS **DONE**
606. ~~G795~~ Phone tf-exch-cols CSS **DONE**
607. ~~G796~~ Phone tf-steal-x CSS **DONE**
608. ~~G797~~ Phone tf-book-quote CSS **DONE**
609. ~~G798~~ Thunder/heartbeat presence **DONE**
610. ~~G799~~ Music lead presence **DONE**
611. ~~G800~~ Tension pad presence **DONE**
612. ~~G801~~ Travel pads presence **DONE**
613. ~~G802~~ UI toast floor presence **DONE**
614. ~~G803~~ Phone tf-trader-x CSS **DONE**
615. ~~G804~~ Phone tf-exch-x CSS **DONE**
616. ~~G805~~ Phone tf-exch-ok CSS **DONE**
617. ~~G806~~ Phone tf-trader-meter CSS **DONE**
618. ~~G807~~ Phone tf-book-x CSS **DONE**
619. ~~G808~~ Bed floor / cicadas presence **DONE**
620. ~~G809~~ Deer/lizard/bird + wetland/threat presence **DONE**
621. ~~G810~~ Animal-small presence **DONE**
622. ~~G811~~ Step floor presence **DONE**
623. ~~G812~~ Hoof / horse floor presence **DONE**
624. ~~G813~~ Phone cs-tabs CSS **DONE**
625. ~~G814~~ Phone cs-tab CSS **DONE**
626. ~~G815~~ Phone cs-tile CSS **DONE**
627. ~~G816~~ Phone cs-tpic CSS **DONE**
628. ~~G817~~ Phone sc-text CSS **DONE**
629. ~~G818~~ Roof/village presence **DONE**
630. ~~G819~~ Shore/fire spot presence **DONE**
631. ~~G820~~ Spot floor presence **DONE**
632. ~~G821~~ Music-pad floor presence **DONE**
633. ~~G822~~ Motion SFX presence **DONE**
634. ~~G823~~ Phone sc-who CSS **DONE**
635. ~~G824~~ Phone sc-skip CSS **DONE**
636. ~~G825~~ Phone sc-choices CSS **DONE**
637. ~~G826~~ Phone sc-next CSS **DONE**
638. ~~G827~~ Phone story-prompt CSS **DONE**
639. ~~G828~~ Thunder/heartbeat presence **DONE**
640. ~~G829~~ Music lead presence **DONE**
641. ~~G830~~ Tension pad presence **DONE**
642. ~~G831~~ Travel pads presence **DONE**
643. ~~G832~~ Hit materials presence **DONE**
644. ~~G833+~~ **STOPPED** — owner GX program supersedes micro CSS/gain loop
645. **GX1** Release recovery + QA tester — package ready on `cursor/gx1-release-recovery-d20c` (await merge/Pages)
646. **GX2** Mobile UX system — frozen on `cursor/gx2-mobile-ux-d20c` @ `864e8c0b` (Lead review)
647. **GX3** First hour playable — ready on `cursor/gx3-first-hour-d20c` @ `9c33d736`
648. **GX4** Construction/estate UX — `cursor/gx4-construction-estate-d20c` (placeReason + shelter route)
649. GX5–GX8 per `coord/inbox-grok.md` OWNER DIRECTIVE

Ops: `docs/STUDIO-PLAYBOOK.md` · ChatGPT sync: `docs/STUDIO-CHATGPT-SYNC.md`  
Canvas: [Studio playbook](https://cursor.com/canvas/store-8dc1f617-ce88-4ded-b69a-4204d2e99b56/7d8a9979-7b5e-4fc4-b634-57eb99f97d37)

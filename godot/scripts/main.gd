## WORLD W-B1: Godot pilot entry. Loads the world exported from shared/, places the hero at the game's spawn, wires
## input, shows a small RU/EN HUD. Command-line (after `--`):
##   --world=res://data/world-v1-s42   which export to load
##   --golden                          M1d: load the Golden Scene window (data/golden-v2-s42); with --bench its 3 checkpoints
##   --at=x,z  --yaw=rad  --pitch=rad  start somewhere else
##   --walk=sec                        hold "forward" for sec seconds (screenshots, tests)
##   --shot=path.png  --frames=n       save a screenshot after n frames, then quit
##   --bench=sec                       M1a WD bench (scripts/bench.gd): the contract's scenes, sec each (1 = the contract's
##                                     120 s), matched rows + TF_BENCH json, then quit (exit 3 on a renderer FALLBACK)
##   --spots=camp,village,forest       bench scenes (default: the contract's)
##   --stress=min                      keep looping the scenes until min minutes have passed (30, then 60 if stable)
##   --expect=mobile[/metal]           the renderer (and driver) this run must get; else FALLBACK (also: tf_mobile,
##                                     tf_compat, tf_forward, tf_metal export feature tags; tf_bench = bench on launch)
##   --nolod                           terrain at full detail everywhere (to measure the LOD gain)
##   --server=ws://host:3861/tf-ws     W-B2: play in a live room (docs/WIRE.md); with --join=CODE or --create
##   --name=Godot                      the player name shown to the others
##   --face=other                      (live room) turn the camera to the first other player once seen
extends Node3D

var world: TfWorld
var hero: TfHero
var input: TfInput
var hud: Label
var args := {}
var frames := 0
var walk_left := 0.0
var walk_end_ms := 0
var bench: TfBench
var net: TfNet
var avatars := {}
var status := ""


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	var ui := CanvasLayer.new()
	add_child(ui)
	hud = Label.new()
	hud.position = Vector2(16, 12)
	hud.add_theme_font_size_override("font_size", 22)
	hud.add_theme_color_override("font_color", Color(1, 1, 1, 0.92))
	hud.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	hud.add_theme_constant_override("outline_size", 5)
	input = TfInput.new()
	ui.add_child(input)
	ui.add_child(hud)
	if args.has("server"):
		net = TfNet.new()
		net.log_cmds = args.has("netlog")
		add_child(net)
		net.room_joined.connect(_on_room)
		net.error.connect(func(k: String) -> void: status = "net error: " + k; print(JSON.stringify({"net_error": k})))
		net.start(str(args.server), str(args.get("join", "")), args.has("create"), str(args.get("name", "Godot")))
		status = "connecting " + str(args.server)
		if args.has("world"):
			_build(str(args.world))
	else:
		_build(str(args.get("world", "res://data/golden-v2-s42" if args.has("golden") else "res://data/world-v1-s42")))


func _on_room(room: Dictionary) -> void:
	status = "room %s · seed %s · v%s" % [room.get("code", "?"), room.get("seed", "?"), room.get("worldV", 1)]
	print(JSON.stringify({"room": room.get("code"), "seed": room.get("seed"), "worldV": room.get("worldV", 1)}))
	if world == null:
		var base := "res://data/world-v%d-s%d" % [int(room.get("worldV", 1)), int(room.get("seed", 0))]
		if not FileAccess.file_exists(base + ".json"):
			status = "no world export for this room: npx tsx scripts/godot-export.mts %d %d" % [int(room.get("seed", 0)), int(room.get("worldV", 1))]
			return
		_build(base)


func _build(base: String) -> void:
	world = TfWorld.new()
	world.lod = not args.has("nolod")
	add_child(world)
	if not world.load_world(base):
		get_tree().quit(2)
		return
	world.build()
	hero = TfHero.new()
	hero.net_driven = net != null
	add_child(hero)
	var sp: Dictionary = world.meta.spawn
	var x := float(sp.x)
	var z := float(sp.z)
	if args.has("at"):
		var p: PackedStringArray = args.at.split(",")
		x = float(p[0])
		z = float(p[1])
	hero.position = Vector3(x, world.height_at(x, z) + 0.05, z)
	hero.yaw = float(args.get("yaw", sp.yaw))
	hero.pitch = float(args.get("pitch", -0.25))
	walk_left = float(args.get("walk", 0))
	input.hero = hero
	if args.has("bench") or OS.has_feature("tf_bench"):
		_start_bench()


## M1a: the WD bench — CLI (--bench) quits when done; an export with the tf_bench tag stays on the results screen.
func _start_bench() -> void:
	bench = TfBench.new()
	bench.secs = float(args.bench) if args.has("bench") and str(args.bench) != "1" else 0.0
	if args.has("spots"):
		bench.scenes = str(args.spots).split(",", false)
	bench.stress_min = float(args.get("stress", 0))
	bench.quit_when_done = args.has("bench")
	bench.quality = str(args.get("quality", "default"))
	var ex: PackedStringArray = str(args.get("expect", "")).split("/", false)
	for tag in [["tf_mobile", "mobile"], ["tf_compat", "gl_compatibility"], ["tf_forward", "forward_plus"]]:
		if OS.has_feature(tag[0]):
			bench.expect_method = tag[1]
	if OS.has_feature("tf_metal"):
		bench.expect_driver = "metal"
	if ex.size() > 0:
		bench.expect_method = {"compat": "gl_compatibility", "forward": "forward_plus"}.get(ex[0], ex[0])
	if ex.size() > 1:
		bench.expect_driver = ex[1]
	add_child(bench)
	bench.finished.connect(func(r: Dictionary) -> void:
		if bench.quit_when_done:
			get_tree().quit(3 if str(r.get("fallback", "")) != "" else (0 if not r.is_empty() else 2)))
	bench.setup(world, hero)


func _ru() -> bool:
	return OS.get_locale_language() == "ru"


func _process(dt: float) -> void:
	if hero == null:
		return
	frames += 1
	var wait_other: bool = net != null and args.get("face", "") == "other" and avatars.is_empty()
	if walk_left > 0.0 and not wait_other:
		# real seconds, not frame dt: a slow software-GL frame can take seconds, and the room server walks in real time
		if walk_end_ms == 0:
			walk_end_ms = Time.get_ticks_msec() + int(walk_left * 1000.0)
		hero.scripted = true
		hero.wish = Vector2(0, 1)
		if Time.get_ticks_msec() >= walk_end_ms:
			walk_left = 0.0
			hero.wish = Vector2.ZERO
	if net != null:
		_net_tick(dt)
	var p := hero.global_position
	var title := "Тропа Рубежа — пилот Godot" if _ru() else "Trail Frontier — Godot pilot"
	var keys := "WASD/стик — идти, мышь/правый стик — смотреть, пробел/A — прыжок" if _ru() else "WASD/stick — walk, mouse/right stick — look, Space/A — jump"
	hud.text = "%s\n%s\n%d FPS · x %.0f z %.0f" % [title, keys, Engine.get_frames_per_second(), p.x, p.z]
	if net != null:
		hud.text += "\n%s · %d players · %d frames" % [status, 1 + avatars.size(), net.frames]
	if args.has("shot") and frames >= int(args.get("frames", 90)):
		set_process(false)
		await RenderingServer.frame_post_draw
		var img := get_viewport().get_texture().get_image()
		img.save_png(args.shot)
		var info := {"shot": args.shot, "size": [img.get_width(), img.get_height()], "hero": [p.x, p.y, p.z], "ground": world.height_at(p.x, p.z), "fps": Engine.get_frames_per_second()}
		if net != null:
			var others := []
			for id in avatars:
				var a: Node3D = avatars[id]
				others.append({"id": id, "name": net.member_name(id), "at": [a.global_position.x, a.global_position.y, a.global_position.z]})
			info["net"] = {"room": net.room.get("code"), "me": net.player_id, "frames": net.frames, "acks": net.acks, "others": others}
		print(JSON.stringify(info))
		get_tree().quit()


## W-B2: my hero follows the server's pose for me; the others get avatars; input goes out as room commands.
func _net_tick(dt: float) -> void:
	# game yaw: forward = (sin, cos); the Godot camera looks along (−sin, −cos) of its yaw → game = godot + PI
	net.drive(dt, hero.wish, wrapf(hero.yaw + PI, -PI, PI), 0.0, hero.want_jump)
	hero.want_jump = false
	var mine: Dictionary = net.poses.get(net.player_id, {})
	if not mine.is_empty():
		hero.net_target = Vector3(float(mine.x), float(mine.y) - 1.0, float(mine.z))
	for id in net.poses:
		if id == net.player_id:
			continue
		var pz: Dictionary = net.poses[id]
		var target := Vector3(float(pz.x), float(pz.y) - 1.0, float(pz.z))
		if not avatars.has(id):
			var av := TfHero.make_avatar(net.member_name(id))
			add_child(av)
			av.global_position = target
			avatars[id] = av
		var a: Node3D = avatars[id]
		a.global_position = a.global_position.lerp(target, minf(1.0, dt * 10.0))
		a.rotation.y = float(pz.yaw)
		if args.get("face", "") == "other" and (walk_end_ms == 0 or walk_left <= 0.0) and not mine.is_empty():
			# face the other player before walking (so --walk heads to them) and every frame after it; the camera follows yaw
			var d := target - hero.global_position
			hero.yaw = atan2(-d.x, -d.z) # the camera looks along (−sin, −cos) of its yaw

## WORLD W-B1: Godot pilot entry. Loads the world exported from shared/, places the hero at the game's spawn, wires
## input, shows a small RU/EN HUD. Command-line (after `--`):
##   --world=res://data/world-v1-s42   which export to load
##   --at=x,z  --yaw=rad  --pitch=rad  start somewhere else
##   --walk=sec                        hold "forward" for sec seconds (screenshots, tests)
##   --shot=path.png  --frames=n       save a screenshot after n frames, then quit
##   --bench=sec                       print mean / 1% low FPS over sec seconds (real time) as JSON, then quit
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
var bench_t := 0.0
var bench_dts := PackedFloat32Array()
var bench_last_us := 0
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
		_build(str(args.get("world", "res://data/world-v1-s42")))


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
	if args.has("bench"):
		# real time per frame: Godot clamps the process delta to 8 physics steps (0.133 s) on slow frames
		var now_us := Time.get_ticks_usec()
		if frames > 30 and bench_last_us > 0:
			var real := (now_us - bench_last_us) / 1000000.0
			bench_t += real
			bench_dts.append(real)
		bench_last_us = now_us
		if bench_t >= float(args.bench):
			_bench_report()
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


func _bench_report() -> void:
	var s := bench_dts.duplicate()
	s.sort()
	var mean := 0.0
	for d in s:
		mean += d
	mean /= maxf(1.0, s.size())
	var low := s[int(s.size() * 0.99)] if s.size() > 0 else 0.0
	print(JSON.stringify({"bench_s": bench_t, "frames": s.size(), "fps_mean": 1.0 / mean, "fps_1pct_low": 1.0 / maxf(low, 1e-6), "renderer": RenderingServer.get_video_adapter_name()}))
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

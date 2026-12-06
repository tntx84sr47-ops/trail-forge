## WORLD W-B1: Godot pilot entry. Loads the world exported from shared/, places the hero at the game's spawn, wires
## input, shows a small RU/EN HUD. Command-line (after `--`):
##   --world=res://data/world-v1-s42   which export to load
##   --at=x,z  --yaw=rad  --pitch=rad  start somewhere else
##   --walk=sec                        hold "forward" for sec seconds (screenshots, tests)
##   --shot=path.png  --frames=n       save a screenshot after n frames, then quit
##   --bench=sec                       print mean / 1% low FPS over sec seconds as JSON, then quit
extends Node3D

var world: TfWorld
var hero: TfHero
var input: TfInput
var hud: Label
var args := {}
var frames := 0
var walk_left := 0.0
var bench_t := 0.0
var bench_dts := PackedFloat32Array()


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	world = TfWorld.new()
	add_child(world)
	if not world.load_world(args.get("world", "res://data/world-v1-s42")):
		get_tree().quit(2)
		return
	world.build()
	hero = TfHero.new()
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
	var ui := CanvasLayer.new()
	add_child(ui)
	input = TfInput.new()
	input.hero = hero
	ui.add_child(input)
	hud = Label.new()
	hud.position = Vector2(16, 12)
	hud.add_theme_font_size_override("font_size", 22)
	hud.add_theme_color_override("font_color", Color(1, 1, 1, 0.92))
	hud.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.7))
	hud.add_theme_constant_override("outline_size", 5)
	ui.add_child(hud)


func _ru() -> bool:
	return OS.get_locale_language() == "ru"


func _process(dt: float) -> void:
	if hero == null:
		return
	frames += 1
	if walk_left > 0.0:
		walk_left -= dt
		hero.scripted = true
		hero.wish = Vector2(0, 1)
		if walk_left <= 0.0:
			hero.wish = Vector2.ZERO
	var p := hero.global_position
	var title := "Тропа Рубежа — пилот Godot" if _ru() else "Trail Frontier — Godot pilot"
	var keys := "WASD/стик — идти, мышь/правый стик — смотреть, пробел/A — прыжок" if _ru() else "WASD/stick — walk, mouse/right stick — look, Space/A — jump"
	hud.text = "%s\n%s\n%d FPS · x %.0f z %.0f" % [title, keys, Engine.get_frames_per_second(), p.x, p.z]
	if args.has("bench"):
		if frames > 30:
			bench_t += dt
			bench_dts.append(dt)
		if bench_t >= float(args.bench):
			_bench_report()
	if args.has("shot") and frames >= int(args.get("frames", 90)):
		set_process(false)
		await RenderingServer.frame_post_draw
		var img := get_viewport().get_texture().get_image()
		img.save_png(args.shot)
		print(JSON.stringify({"shot": args.shot, "size": [img.get_width(), img.get_height()], "hero": [p.x, p.y, p.z], "ground": world.height_at(p.x, p.z), "fps": Engine.get_frames_per_second()}))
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

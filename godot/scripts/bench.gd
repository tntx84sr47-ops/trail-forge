## WORLD M1a (owner APPLE-FIRST M1, WD-2/WD-3): the Godot side of ONE benchmark contract (shared/world/bench-contract.ts).
## Same world (v1 seed 42), same three scenes and spots (the export's meta.bench, computed by the web picker), same
## camera (6.5 m back, 3.6 m up, 18 m ahead, 60° FOV), one full orbit per scene, same numbers, same matched row.
## Reports the renderer that ACTUALLY ran and says FALLBACK loudly when it is not the one asked for (--expect=, or the
## export's tf_mobile / tf_compat / tf_forward feature tag). Results: stdout (TF_BENCH json + rows), a file in user://,
## and on screen with a Copy button. Only rows from a real device count (docs/perf/DEVICE-2026-12.md).
class_name TfBench
extends Node

signal finished(report: Dictionary)

var world: TfWorld
var hero: Node3D
var secs := 120.0
var scenes: PackedStringArray = []
var stress_min := 0.0
var quit_when_done := true
var expect_method := ""
var expect_driver := ""
var quality := "default"

var _contract: Dictionary = {}
var _spots: Array = []
var _cam: Camera3D
var _phase := "warm"
var _phase_us := 0
var _ix := -1
var _loop := 0
var _ms := PackedFloat64Array()
var _last_us := 0
var _draws := 0
var _tris := 0
var _start_us := 0
var _rows: PackedStringArray = []
var _points: Array = []
var _ui: Label
var _start_res := ""


func setup(w: TfWorld, h: Node3D) -> void:
	world = w
	hero = h
	var b: Dictionary = w.meta.get("bench", {})
	_contract = b.get("contract", {})
	_spots = b.get("spots", [])
	if secs <= 0.0:
		secs = float(_contract.get("secs", 120))
	if scenes.is_empty():
		for s in _contract.get("scenes", ["camp", "village", "forest"]):
			scenes.append(str(s))
	# the order of the contract's scene list, only the spots asked for
	var picked: Array = []
	for want in scenes:
		for s in _spots:
			if str(s.name) == want:
				picked.append(s)
	_spots = picked
	_cam = Camera3D.new()
	var c: Dictionary = _contract.get("camera", {})
	_cam.fov = float(c.get("fovY", 60))
	_cam.near = float(c.get("near", 0.08))
	_cam.far = float(c.get("far", 1600))
	add_child(_cam)
	_cam.make_current()
	hero.process_mode = Node.PROCESS_MODE_DISABLED # the hero stands on the spot, like the web bench (no physics walk-off)
	var ui := CanvasLayer.new()
	ui.layer = 10
	add_child(ui)
	_ui = Label.new()
	_ui.position = Vector2(12, 120)
	_ui.add_theme_font_size_override("font_size", 16)
	_ui.add_theme_color_override("font_color", Color.WHITE)
	_ui.add_theme_color_override("font_outline_color", Color.BLACK)
	_ui.add_theme_constant_override("outline_size", 4)
	ui.add_child(_ui)
	_start_us = Time.get_ticks_usec()
	_phase_us = _start_us
	if _spots.is_empty():
		push_error("WD bench: the world export has no meta.bench spots (re-run scripts/godot-export.mts)")
		print(JSON.stringify({"bench_error": "no meta.bench spots"}))
		finished.emit({})
		return
	_place(0.0)
	_say("BENCH warm-up…")


## The renderer that actually runs, against what was asked: "" when it matches, else the reason.
func fallback_reason() -> String:
	var m := RenderingServer.get_current_rendering_method()
	var d := RenderingServer.get_current_rendering_driver_name()
	var why := []
	if expect_method != "" and m != expect_method:
		why.append("method %s (asked %s)" % [m, expect_method])
	if expect_driver != "" and d != expect_driver:
		why.append("driver %s (asked %s)" % [d, expect_driver])
	return ", ".join(why)


func backend() -> String:
	var s := "%s · %s · %s" % [RenderingServer.get_current_rendering_driver_name(), RenderingServer.get_current_rendering_method(), RenderingServer.get_video_adapter_name()]
	var fb := fallback_reason()
	return ("FALLBACK %s · %s" % [fb, s]) if fb != "" else s


func _process(_dt: float) -> void:
	if _spots.is_empty() or _phase == "done":
		return
	var now := Time.get_ticks_usec()
	var since_ms := (now - _phase_us) / 1000.0
	if _phase == "warm":
		if since_ms > float(_contract.get("warmMs", 3500)):
			_next(now)
	elif _phase == "settle":
		if since_ms > float(_contract.get("settleMs", 700)):
			_phase = "record"
			_phase_us = now
			_ms = PackedFloat64Array()
			_last_us = 0
			_draws = 0
			_tris = 0
	elif _phase == "record":
		# real time per frame (Godot clamps the process delta on slow frames)
		if _last_us > 0:
			_ms.append((now - _last_us) / 1000.0)
		_last_us = now
		_draws = maxi(_draws, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
		_tris = maxi(_tris, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
		if since_ms > secs * 1000.0:
			_next(now)
	if _phase != "done":
		_place(clampf(since_ms / (secs * 1000.0), 0.0, 1.0) if _phase == "record" else 0.0)


func _place(phase: float) -> void:
	var s: Dictionary = _spots[maxi(0, _ix) % _spots.size()]
	var c: Dictionary = _contract.get("camera", {})
	var heading := float(s.heading) + phase * float(_contract.get("orbitTurns", 1)) * TAU
	var px := float(s.px)
	var pz := float(s.pz)
	var dx := sin(heading)
	var dz := cos(heading)
	var gy := world.height_at(px, pz)
	var look := float(c.get("look", 18))
	var ly := world.height_at(px + dx * look, pz + dz * look)
	var up := float(c.get("lookUp", 1.2))
	hero.position = Vector3(px, gy + 0.05, pz)
	_cam.position = Vector3(px - dx * float(c.get("back", 6.5)), gy + float(c.get("up", 3.6)), pz - dz * float(c.get("back", 6.5)))
	_cam.look_at(Vector3(px + dx * look, maxf(gy + up, ly + up), pz + dz * look), Vector3.UP)


func _next(now: int) -> void:
	if _phase == "record":
		_finish_scene()
	_ix += 1
	if _ix >= _spots.size():
		var elapsed_min := (now - _start_us) / 60000000.0
		if stress_min > 0.0 and elapsed_min < stress_min:
			_loop += 1
			_ix = 0
		else:
			_done()
			return
	_phase = "settle"
	_phase_us = now
	_say("BENCH %s%s…" % [str(_spots[_ix].name), (" · stress loop %d" % _loop) if _loop > 0 else ""])


## The contract's numbers from frame intervals in ms (mirror of frameStats in shared/world/bench-contract.ts).
static func frame_stats(ms: PackedFloat64Array, slow_ms := 33.4) -> Dictionary:
	var n := ms.size()
	var sorted := ms.duplicate()
	sorted.sort()
	var sum := 0.0
	for x in sorted:
		sum += x
	var mean := sum / n if n > 0 else 0.0
	var third := floori(n / 3.0)
	var p99 := _q(sorted, 0.99)
	var slow := 0
	for x in sorted:
		if x > slow_ms:
			slow += 1
	return {
		"frames": n,
		"meanFps": _fps_of(sorted, 0, n),
		"meanMs": _r1(mean),
		"p50Ms": _r1(_q(sorted, 0.5)),
		"p95Ms": _r1(_q(sorted, 0.95)),
		"p99Ms": _r1(p99),
		"low1Fps": int(round(1000.0 / p99)) if p99 > 0.0 else 0,
		"worstMs": _r1(sorted[n - 1] if n > 0 else 0.0),
		"slow33": slow,
		"fpsFirst": _fps_of(ms, 0, third),
		"fpsLast": _fps_of(ms, n - third, n),
	}


static func _q(sorted: PackedFloat64Array, p: float) -> float:
	var n := sorted.size()
	return sorted[mini(n - 1, int(floor(n * p)))] if n > 0 else 0.0


static func _r1(x: float) -> float:
	return floor(x * 10.0 + 0.5) / 10.0 # Math.round(x * 10) / 10


static func _fps_of(ms: PackedFloat64Array, a: int, b: int) -> int:
	if b <= a:
		return 0
	var s := 0.0
	for i in range(a, b):
		s += ms[i]
	return int(floor(1000.0 / (s / (b - a)) + 0.5))


func _finish_scene() -> void:
	var st := frame_stats(_ms, float(_contract.get("slowMs", 33.4)))
	var mb := 1048576.0
	var tex := _r1(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED) / mb)
	var vid := _r1(RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED) / mb)
	var mem := _r1(Performance.get_monitor(Performance.MEMORY_STATIC) / mb)
	var scene := str(_spots[_ix].name)
	var vp := get_viewport()
	var res := "%dx%d" % [int(vp.size.x * vp.scaling_3d_scale), int(vp.size.y * vp.scaling_3d_scale)] # the 3D internal resolution
	var fb := fallback_reason()
	var point := {"scene": scene, "loop": _loop, "stats": st, "draws": _draws, "tris": _tris, "texMB": tex, "videoMB": vid, "memMB": mem, "res": res, "fallback": fb}
	_points.append(point)
	var note := ("stress loop %d" % _loop) if _loop > 0 else ""
	if int(st.frames) < 10:
		note = ("TOO FEW FRAMES (%d): the numbers mean nothing" % int(st.frames)) + ("; " + note if note != "" else "")
	if fb != "":
		note = ("FALLBACK " + fb + ("; " + note if note != "" else ""))
	var row := "| %s | %s | %s | %s | %s | %s | %s | %s | %d | %s | %s | %s | %d | %d | %d->%d | %d | %d | %s | %s | %s | %s |" % [
		device(), runtime(), backend(), build_id(), quality, scene, str(int(secs)), res,
		st.meanFps, str(st.p50Ms), str(st.p95Ms), str(st.p99Ms), st.low1Fps, st.slow33, st.fpsFirst, st.fpsLast,
		_draws, _tris, str(tex), str(mem), "n/a (Godot has no thermal API: read Xcode / Activity Monitor)", note]
	_rows.append(row)
	print(row)


func device() -> String:
	var sz := DisplayServer.screen_get_size()
	return "%s %s %s · %dx%d @%sx" % [OS.get_model_name(), OS.get_name(), OS.get_version(), sz.x, sz.y, str(DisplayServer.screen_get_scale())]


func runtime() -> String:
	return "Godot %s %s" % [Engine.get_version_info().string, OS.get_name()]


func build_id() -> String:
	var f := "res://data/build.txt"
	return FileAccess.get_file_as_string(f).strip_edges() if FileAccess.file_exists(f) else "dev"


const HEADER := "| Device | Runtime | Backend (actual) | Build | Quality | Scene | Sec | Internal res | Mean FPS | p50 ms | p95 ms | p99 ms | 1% low | >33 ms | FPS 1st→3rd | Draws | Tris | Tex MB | Mem MB | Thermal | Note |"


func _done() -> void:
	_phase = "done"
	var report := {
		"contract": _contract.get("version", 0), "secs": secs, "stressMin": stress_min, "loops": _loop + 1,
		"device": device(), "runtime": runtime(), "backend": backend(), "fallback": fallback_reason(),
		"method": RenderingServer.get_current_rendering_method(), "driver": RenderingServer.get_current_rendering_driver_name(),
		"adapter": RenderingServer.get_video_adapter_name(), "adapterVendor": RenderingServer.get_video_adapter_vendor(),
		"points": _points, "rows": _rows, "header": HEADER,
	}
	var text := "%s\n%s\n\n%s" % [HEADER, "\n".join(_rows), JSON.stringify(report)]
	var path := "user://wd-bench-%d.md" % int(Time.get_unix_time_from_system())
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(text)
		f.close()
	report["file"] = ProjectSettings.globalize_path(path)
	if report.fallback != "":
		push_warning("WD FALLBACK: " + str(report.fallback))
		print("WD FALLBACK: " + str(report.fallback))
	print("TF_BENCH " + JSON.stringify(report))
	_say("BENCH done%s\n%s\n%s\n%s" % [(" — FALLBACK " + str(report.fallback)) if report.fallback != "" else "", HEADER, "\n".join(_rows), report.file])
	if report.fallback != "":
		_ui.add_theme_color_override("font_color", Color(1, 0.45, 0.4))
	if not quit_when_done:
		var copy := Button.new()
		copy.text = "Copy report"
		copy.position = Vector2(12, 60)
		copy.custom_minimum_size = Vector2(220, 64)
		copy.pressed.connect(func() -> void:
			DisplayServer.clipboard_set(text)
			copy.text = "Copied ✓")
		_ui.get_parent().add_child(copy)
	finished.emit(report)


func _say(t: String) -> void:
	if _ui:
		_ui.text = t

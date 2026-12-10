## Review-only targeted native regression for the existing TfBench.
## WORLD: copy to godot/tests/test_agent10_bench_receipt.gd in a disposable
## approved checkout AFTER applying AGENT10-wd-bench-receipt-review.patch.
## godot --headless --path godot --import
## godot --headless --path godot --script res://tests/test_agent10_bench_receipt.gd
## Expected-invalid selection cases deliberately emit the existing push_error.
## No scene render, benchmark performance, user:// writes, network or owner save.
extends SceneTree

var _failures: Array[String] = []
var _cases := 0

func _init() -> void:
	call_deferred("_run")

func _check(condition: bool, context: String) -> void:
	if not condition:
		_failures.append(context)
		print("FAIL: " + context)

func _case(label: String, requested: PackedStringArray, expected_names: PackedStringArray, reject: bool, duplicate_meta := false, frame_count := -1) -> void:
	_cases += 1
	var w := TfWorld.new()
	if not w.load_world("res://data/golden-v2-s42"):
		_check(false, label + ": golden load")
		w.free()
		return
	if duplicate_meta:
		var spots: Array = w.meta.bench.spots
		spots.append(spots[0].duplicate(true))
	root.add_child(w)
	var h := Node3D.new()
	w.add_child(h)
	var camera := Camera3D.new()
	w.add_child(camera)
	camera.make_current()
	var b := TfBench.new()
	b.quit_when_done = false
	b.scenes = requested
	root.add_child(b)
	b.set_process(false)
	var receipts: Array[Dictionary] = []
	b.finished.connect(func(report: Dictionary) -> void: receipts.append(report.duplicate(true)))
	b.setup(w, h)
	var names := PackedStringArray()
	for spot in b.get("_spots"):
		names.append(str(spot.name))
	if reject:
		_check(receipts.size() == 1, label + ": exactly one rejection signal")
		if receipts.size() == 1:
			_check(receipts[0].get("invalid", false) == true, label + ": invalid flag")
			_check(not receipts[0].get("invalidReasons", []).is_empty(), label + ": reasons")
			_check(receipts[0].get("points", []).is_empty(), label + ": no partial points")
		_check(b.get("_phase") == "done", label + ": no recording")
		_check(root.get_camera_3d() == camera, label + ": prior camera retained")
		_check(h.process_mode == Node.PROCESS_MODE_INHERIT, label + ": hero not disabled")
	else:
		_check(receipts.is_empty(), label + ": no early rejection")
		_check(names == expected_names, label + ": exact requested scene order")
		_check(root.get_camera_3d() == b.get("_cam"), label + ": benchmark camera active")
		_check(h.process_mode == Node.PROCESS_MODE_DISABLED, label + ": benchmark hero frozen")
		if frame_count >= 0 and not names.is_empty():
			# Exercise the actual _finish_scene, not a rewritten metric calculator.
			var samples := PackedFloat64Array()
			samples.resize(frame_count)
			samples.fill(16.0)
			b.set("_ms", samples)
			b.set("_ix", 0)
			b.call("_finish_scene")
			var reasons: Variant = b.get("_invalid_reasons")
			_check(reasons is Array, label + ": invalid-reasons field exists")
			if reasons is Array:
				_check(reasons.is_empty() == (frame_count >= 10), label + ": minimum-frame gate")
			var points: Array = b.get("_points")
			_check(points.size() == 1, label + ": raw point retained for diagnosis")
			if points.size() == 1:
				_check(int(points[0].stats.frames) == frame_count, label + ": real frame count")
	b.free()
	w.free()

func _run() -> void:
	var all_names := PackedStringArray(["golden-camp", "golden-river", "golden-market"])
	var camp := PackedStringArray(["golden-camp"])
	_case("default", PackedStringArray(), all_names, false)
	_case("ordered subset", PackedStringArray(["golden-market", "golden-camp"]), PackedStringArray(["golden-market", "golden-camp"]), false)
	_case("unknown mixed", PackedStringArray(["golden-camp", "DOES-NOT-EXIST"]), PackedStringArray(), true)
	_case("duplicate requested", PackedStringArray(["golden-camp", "golden-camp"]), PackedStringArray(), true)
	_case("empty requested segment", PackedStringArray(["golden-camp", ""]), PackedStringArray(), true)
	_case("all unknown", PackedStringArray(["DOES-NOT-EXIST"]), PackedStringArray(), true)
	_case("duplicate metadata", camp, PackedStringArray(), true, true)
	_case("zero frames", camp, camp, false, false, 0)
	_case("nine frames", camp, camp, false, false, 9)
	_case("ten frames", camp, camp, false, false, 10)
	print(JSON.stringify({"agent10_native_receipt_cases": _cases, "failures": _failures, "scope": "actual TfBench setup and frame gate; headless only"}))
	quit(0 if _cases == 10 and _failures.is_empty() else 1)

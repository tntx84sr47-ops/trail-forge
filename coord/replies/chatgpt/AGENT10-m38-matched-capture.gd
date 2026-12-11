# Diagnostic helper for existing M37 matched capture script. Software-only.
# Calls actual M38 swap controller with explicit WORLD creation-site refs.
extends RefCounted
const Swap = preload("res://m38-review/combined_review_swap.gd")
const DIGEST = "4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5"
var failures: Array[String] = []
var checks: int = 0

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func delta(a_path: String, b_path: String) -> Dictionary:
	var a := Image.load_from_file(a_path)
	var b := Image.load_from_file(b_path)
	if a == null or b == null or a.is_empty() or b.is_empty() or a.get_size() != b.get_size():
		check(false, "missing or mismatched PNG: " + b_path)
		return {}
	a.convert(Image.FORMAT_RGB8)
	b.convert(Image.FORMAT_RGB8)
	var x := a.get_data()
	var y := b.get_data()
	var changed: int = 0
	var sum: int = 0
	var maximum: int = 0
	for i in range(0, x.size(), 3):
		var dr: int = absi(int(x[i])-int(y[i]))
		var dg: int = absi(int(x[i+1])-int(y[i+1]))
		var db: int = absi(int(x[i+2])-int(y[i+2]))
		var m: int = maxi(dr, maxi(dg, db))
		sum += dr + dg + db
		maximum = maxi(maximum, m)
		if m > 0:
			changed += 1
	return {"width": a.get_width(), "height": a.get_height(), "changed_pixels": changed, "max_channel_delta": maximum, "rgb_mae": float(sum)/float(x.size())}

func run(world: TfWorld, cam: Camera3D, adapter: RefCounted, sample: Dictionary, args: Dictionary, folder: String, settle_frames: int, shot: Callable) -> Dictionary:
	var camera_before := cam.global_transform
	var light_before: Dictionary = adapter.effective()
	var source_raw: Variant = JSON.parse_string(FileAccess.get_file_as_string(str(args.get("m38_expanded", ""))))
	var files := ["after.png", "m38-repeat.png", "m38-static.png", "m38-dynamic.png", "m38-restored.png"]
	var result: Dictionary = {"scope": "matched actual WORLD software OpenGL diagnostic only; no QA-F, Metal or device verdict", "visualAccepted": false, "deviceAccepted": false, "manifest_sha256": DIGEST}
	check(source_raw is Dictionary and source_raw.get("source") is Dictionary, "expanded source")
	if not failures.is_empty():
		result.merge({"checks": checks, "failures": failures})
		return result
	check(world.agent10_terrain_refs.size() == 75 and world.agent10_water_refs.size() == 4, "all legacy refs")
	var initial: Array[bool] = []
	var legacy: Array[MeshInstance3D] = []
	legacy.append_array(world.agent10_terrain_refs)
	legacy.append_array(world.agent10_water_refs)
	for node in legacy:
		initial.append(node.visible)
	check(await shot.call(folder.path_join("m38-repeat.png"), settle_frames), "repeat lighting baseline")
	var shader: Shader = load("res://m38-review/water_balanced.gdshader")
	var s := Swap.new()
	var staged: bool = s.stage_compact(world, world.agent10_terrain_refs, world.agent10_water_refs, str(args.get("m38_compact", "")), source_raw.source, DIGEST, 42, 2700820, shader, true, true)
	check(staged, "stage actual canonical geometry")
	if staged:
		check(s.select_static(true, true), "select both static")
		check(await shot.call(folder.path_join("m38-static.png"), settle_frames), "static capture")
		# Frozen diagnostic time/wind; no production lighting coordinator or gameplay integration.
		check(s.set_water_frame(0.0, 0.7, 0.7, 0.5, true), "isolated software dynamic water")
		check(await shot.call(folder.path_join("m38-dynamic.png"), settle_frames), "dynamic capture")
		check(s.restore(), "first restore")
		check(world.get_node_or_null("M38CombinedReview") == null, "preview detached")
		for i in range(legacy.size()):
			check(is_instance_valid(legacy[i]) and legacy[i].visible == initial[i], "original visibility " + str(i))
		check(await shot.call(folder.path_join("m38-restored.png"), settle_frames), "restored capture")
		check(cam.global_transform == camera_before, "same camera")
		check(adapter.effective() == light_before, "same M37 lighting state")
		var comparisons: Dictionary = {}
		for pair in [["repeat", "after.png", "m38-repeat.png"], ["static", "m38-repeat.png", "m38-static.png"], ["dynamic", "m38-static.png", "m38-dynamic.png"], ["restored", "m38-repeat.png", "m38-restored.png"]]:
			comparisons[pair[0]] = delta(folder.path_join(pair[1]), folder.path_join(pair[2]))
		result["comparisons"] = comparisons
		var hashes: Dictionary = {}
		for filename in files:
			var digest: String = FileAccess.get_sha256(folder.path_join(filename))
			check(digest.length() == 64, "capture digest " + filename)
			hashes[filename] = digest
		result["hashes"] = hashes
	result.merge({"checks": checks, "failures": failures})
	return result

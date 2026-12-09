# Standalone matched capture candidate. Copy to res://tests/m37_capture.gd.
# Does not edit pilot main.gd, world.gd or bench.gd. Real renderer required.
extends SceneTree
const Sampler = preload("res://scripts/m37-light-sampler.gd")
const Adapter = preload("res://scripts/m37-light-adapter.gd")

func _init() -> void:
	call_deferred("_run")

func _shot(path: String, settle_frames: int) -> bool:
	for i in settle_frames:
		await process_frame
		await RenderingServer.frame_post_draw
	var img: Image = root.get_texture().get_image()
	return img != null and not img.is_empty() and img.save_png(path) == OK

func _run() -> void:
	if DisplayServer.get_name() == "headless":
		print("M37_CAPTURE: real display required")
		quit(2)
		return
	var args: Dictionary = {}
	for raw in OS.get_cmdline_user_args():
		var kv: PackedStringArray = raw.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	var method: String = RenderingServer.get_current_rendering_method()
	var driver: String = RenderingServer.get_current_rendering_driver_name()
	if str(args.get("expect_method", "mobile")) != method or str(args.get("expect_driver", "metal")) != driver:
		print("M37_CAPTURE: renderer fallback ", method, "/", driver)
		quit(3)
		return
	var spec_raw: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/cinematic-lighting-v1.json"))
	if not spec_raw is Dictionary:
		quit(2)
		return
	# Caller pins exact reviewed source and WORLD export revision; these labels are not authentication.
	var commit_re := RegEx.new()
	commit_re.compile("^[0-9a-fA-F]{40}$")
	for k in ["source_commit", "world_commit"]:
		if commit_re.search(str(args.get(k, ""))) == null:
			print("M37_CAPTURE: missing full commit SHA: ", k)
			quit(2)
			return
	var world_path: String = str(args.get("world", "res://data/golden-v2-s42"))
	var world = load("res://scripts/world.gd").new()
	root.add_child(world)
	if not world.load_world(world_path):
		quit(2)
		return
	# Record the real exported metadata and height grid, not just the scene nickname.
	var height_path: String = world_path.get_base_dir() + "/" + str(world.meta.heightFile) if world.meta.has("heightFile") else world_path.replace("/world-", "/height-")
	var world_hash: String = FileAccess.get_sha256(world_path + ".json")
	var height_hash: String = FileAccess.get_sha256(height_path + ".bin")
	if world_hash.length() != 64 or height_hash.length() != 64:
		print("M37_CAPTURE: missing world provenance")
		quit(2)
		return
	world.build()
	var envs: Array[WorldEnvironment] = []
	var keys: Array[DirectionalLight3D] = []
	for child in world.get_children():
		if child is WorldEnvironment:
			envs.append(child)
		elif child is DirectionalLight3D:
			keys.append(child)
	if envs.size() != 1 or keys.size() != 1:
		print("M37_CAPTURE: expected exactly one existing environment/key")
		quit(2)
		return
	var bench: Dictionary = world.meta.get("bench", {})
	var spot: Dictionary = {}
	for p in bench.get("spots", []):
		if str(p.name) == str(args.get("spot", "golden-camp")):
			spot = p
	if spot.is_empty():
		print("M37_CAPTURE: missing WD spot")
		quit(2)
		return
	var c: Dictionary = bench.get("contract", {}).get("camera", {})
	var cam := Camera3D.new()
	cam.fov = float(c.get("fovY", 60))
	cam.near = float(c.get("near", 0.08))
	cam.far = float(c.get("far", 1600))
	root.add_child(cam)
	var px: float = float(spot.px)
	var pz: float = float(spot.pz)
	var heading: float = float(spot.heading)
	var dx: float = sin(heading)
	var dz: float = cos(heading)
	var gy: float = world.height_at(px, pz)
	if spot.has("gy") and absf(gy - float(spot.gy)) > 0.01:
		print("M37_CAPTURE: exported camera ground mismatch")
		quit(2)
		return
	var ahead: float = float(c.get("look", 18))
	var ly: float = world.height_at(px + dx * ahead, pz + dz * ahead)
	var up: float = float(c.get("lookUp", 1.2))
	var back: float = float(c.get("back", 6.5))
	cam.position = Vector3(px - dx * back, gy + float(c.get("up", 3.6)), pz - dz * back)
	cam.look_at(Vector3(px + dx * ahead, maxf(gy + up, ly + up), pz + dz * ahead), Vector3.UP)
	cam.make_current()
	var folder: String = str(args.get("out", "user://m37-capture"))
	if DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder)) != OK:
		quit(2)
		return
	# Do not mix stale captures with a failed run.
	for filename in ["before.png", "after.png", "restored.png", "report.json"]:
		if FileAccess.file_exists(folder.path_join(filename)):
			print("M37_CAPTURE: output already exists; use an empty directory")
			quit(2)
			return
	var settle_frames: int = clampi(int(args.get("settle_frames", 120)), 12, 600)
	var static_sky: bool = str(args.get("static_sky", "1")) == "1"
	var before: String = folder.path_join("before.png")
	var after: String = folder.path_join("after.png")
	var restored: String = folder.path_join("restored.png")
	var adapter = Adapter.new()
	if not await _shot(before, settle_frames):
		quit(2)
		return
	if not adapter.begin(envs[0], keys[0], {"isolated_preview": true, "exclusive_owner": true, "static_sky_preview": static_sky}):
		quit(2)
		return
	var hour: float = float(args.get("hour", 17.0))
	var weather: String = str(args.get("weather", "clear"))
	var zone: String = str(args.get("zone", "camp"))
	var tier: String = str(args.get("tier", "medium"))
	var sample: Dictionary = Sampler.sample(spec_raw, hour, weather, weather, 0.0, zone)
	if not adapter.apply_frame(sample, tier):
		adapter.restore()
		quit(2)
		return
	var effective: Dictionary = adapter.effective()
	var after_ok: bool = await _shot(after, settle_frames)
	adapter.restore()
	var restored_ok: bool = await _shot(restored, settle_frames)
	var report: Dictionary = {"schema": 3, "settle_frames": settle_frames, "static_sky_requested": static_sky, "engine": Engine.get_version_info().string, "device": OS.get_model_name(), "build": FileAccess.get_file_as_string("res://data/build.txt").strip_edges() if FileAccess.file_exists("res://data/build.txt") else "dev", "spec_sha256": FileAccess.get_sha256("res://data/cinematic-lighting-v1.json"), "scope": "isolated visual capture, not a benchmark", "spot": spot.name, "world": world_path, "world_sha256": world_hash, "height_sha256": height_hash, "height_path": height_path + ".bin", "spot_ground_y": gy, "camera_contract": c, "source_commit": str(args.get("source_commit", "")), "world_commit": str(args.get("world_commit", "")), "hour": hour, "weather": weather, "zone": zone, "tier": tier, "method": method, "driver": driver, "adapter": RenderingServer.get_video_adapter_name(), "camera_position": str(cam.position), "camera_basis": str(cam.global_transform.basis), "viewport": str(root.size), "effective": effective, "before": before, "after": after, "restored": restored, "saved": after_ok and restored_ok}
	if after_ok and restored_ok:
		report["hashes"] = {"before": FileAccess.get_sha256(before), "after": FileAccess.get_sha256(after), "restored": FileAccess.get_sha256(restored)}
		report["restore_effective"] = adapter.effective()
	print("M37_CAPTURE ", JSON.stringify(report))
	var report_file := FileAccess.open(folder.path_join("report.json"), FileAccess.WRITE)
	if report_file != null:
		report_file.store_string(JSON.stringify(report, "\t"))
		report_file.close()
	quit(0 if after_ok and restored_ok and report_file != null else 2)

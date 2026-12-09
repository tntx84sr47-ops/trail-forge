# Standalone M3.7 material calibration. Staged ART source; WORLD copies into res://tests/.
# One fixed rig, one renderer, one lighting sample; vary native tone operator only.
extends SceneTree
const Sampler = preload("res://scripts/m37-light-sampler.gd")
const Adapter = preload("res://scripts/m37-light-adapter.gd")
const OPERATORS = {"linear": Environment.TONE_MAPPER_LINEAR, "reinhard": Environment.TONE_MAPPER_REINHARDT,
	"filmic": Environment.TONE_MAPPER_FILMIC, "aces": Environment.TONE_MAPPER_ACES}

func _init() -> void:
	call_deferred("_run")

func _fail(message: String) -> void:
	print("M37_RIG FAIL: ", message)
	quit(2)

func _material(linear: Array, roughness: float, metalness: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(float(linear[0]), float(linear[1]), float(linear[2])).linear_to_srgb()
	mat.roughness = roughness
	mat.metallic = metalness
	return mat

func _mesh(parent: Node3D, mesh: Mesh, mat: StandardMaterial3D, pos: Vector3) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = mat
	parent.add_child(node)
	node.position = pos
	return node

func _shot(path: String, frames: int) -> bool:
	for i in frames:
		await process_frame
		await RenderingServer.frame_post_draw
	var img: Image = root.get_texture().get_image()
	return img != null and not img.is_empty() and img.save_png(path) == OK

func _run() -> void:
	if DisplayServer.get_name() == "headless":
		_fail("real display required")
		return
	var args: Dictionary = {}
	for raw in OS.get_cmdline_user_args():
		var kv: PackedStringArray = raw.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	var method: String = RenderingServer.get_current_rendering_method()
	var driver: String = RenderingServer.get_current_rendering_driver_name()
	if method != str(args.get("expect_method", "mobile")) or driver != str(args.get("expect_driver", "metal")):
		_fail("unexpected renderer " + method + "/" + driver)
		return
	var manifest_path: String = "res://data/m37-calibration-v1.json"
	var spec_path: String = "res://data/cinematic-lighting-v1.json"
	var rig: Variant = JSON.parse_string(FileAccess.get_file_as_string(manifest_path))
	var spec: Variant = JSON.parse_string(FileAccess.get_file_as_string(spec_path))
	if not rig is Dictionary or not spec is Dictionary or rig.get("schema") != 1:
		_fail("missing calibration data")
		return
	var selected: Dictionary = {}
	for condition in rig.conditions:
		if condition.id == str(args.get("condition", "noon")):
			selected = condition
	if selected.is_empty():
		_fail("unknown condition")
		return
	var out: String = str(args.get("out", "user://m37-rig"))
	if DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(out)) != OK:
		_fail("cannot create output")
		return
	for id in rig.operators + ["restored"]:
		if FileAccess.file_exists(out.path_join(str(id) + ".png")):
			_fail("existing capture; use new output directory")
			return
	if FileAccess.file_exists(out.path_join("rig-report.json")):
		_fail("existing report")
		return
	root.size = Vector2i(int(rig.camera.viewport[0]), int(rig.camera.viewport[1]))
	var world := Node3D.new()
	root.add_child(world)
	var env_node := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.18, 0.18, 0.18)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ambient_light_energy = 0.45
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 1.0
	env.tonemap_white = 4.0
	env.glow_enabled = false
	env.fog_enabled = false
	env.volumetric_fog_enabled = false
	env_node.environment = env
	world.add_child(env_node)
	var key := DirectionalLight3D.new()
	key.light_energy = 1.05
	key.rotation_degrees = Vector3(-50, -35, 0)
	key.shadow_enabled = true
	world.add_child(key)
	var floor_mesh := BoxMesh.new()
	floor_mesh.size = Vector3(10, 0.15, 7)
	_mesh(world, floor_mesh, _material([0.12, 0.12, 0.12], 1.0, 0.0), Vector3(0, -0.08, 0))
	var ball := SphereMesh.new()
	ball.radius = 0.34
	ball.height = 0.68
	ball.radial_segments = 32
	ball.rings = 16
	var tile := BoxMesh.new()
	tile.size = Vector3(0.72, 0.04, 0.45)
	var probes: Array = []
	for i in rig.patches.size():
		var p: Dictionary = rig.patches[i]
		var x: float = (float(i % 6) - 2.5) * 1.18
		var z: float = -0.95 if i < 6 else 0.85
		var mat: StandardMaterial3D = _material(p.linear, float(p.roughness), float(p.metalness))
		var center := Vector3(x, 0.40, z)
		_mesh(world, ball, mat, center)
		var flat := Vector3(x, 0.03, z + 0.65)
		_mesh(world, tile, mat, flat)
		probes.append({"id": p.id, "sphere": center, "tile": flat})
	var camera := Camera3D.new()
	world.add_child(camera)
	var cp: Array = rig.camera.position
	var ct: Array = rig.camera.target
	camera.position = Vector3(cp[0], cp[1], cp[2])
	camera.look_at(Vector3(ct[0], ct[1], ct[2]), Vector3.UP)
	camera.fov = float(rig.camera.fov)
	camera.make_current()
	var adapter = Adapter.new()
	if not adapter.begin(env_node, key, {"isolated_preview": true, "exclusive_owner": true}):
		_fail("adapter admission")
		return
	var sample: Dictionary = Sampler.sample(spec, float(selected.hour), str(selected.weather), str(selected.weather), 0.0, str(selected.zone))
	if not adapter.apply_frame(sample, str(args.get("tier", "medium"))):
		_fail("adapter apply")
		return
	var active: Environment = env_node.environment
	var original_mode: int = active.tonemap_mode
	var frames: int = clampi(int(args.get("settle_frames", 120)), 12, 600)
	var hashes: Dictionary = {}
	for id in rig.operators + ["restored"]:
		active.tonemap_mode = original_mode if id in ["baseline", "restored"] else OPERATORS[id]
		var path: String = out.path_join(str(id) + ".png")
		if not await _shot(path, frames):
			adapter.restore()
			_fail("capture " + str(id))
			return
		hashes[id] = FileAccess.get_sha256(path)
	var projected: Array = []
	for p in probes:
		var a: Vector2 = camera.unproject_position(p.sphere)
		var b: Vector2 = camera.unproject_position(p.tile)
		projected.append({"id": p.id, "sphere_px": [a.x, a.y], "tile_px": [b.x, b.y]})
	var effective: Dictionary = adapter.effective()
	adapter.restore()
	var report: Dictionary = {"schema": 1, "scope": "isolated solid-color rig; not game/device acceptance", "condition": selected, "tier": str(args.get("tier", "medium")), "method": method, "driver": driver,
		"engine": Engine.get_version_info().string, "adapter": RenderingServer.get_video_adapter_name(), "device": OS.get_model_name(),
		"manifest_sha256": FileAccess.get_sha256(manifest_path), "spec_sha256": FileAccess.get_sha256(spec_path),
		"viewport": [root.size.x, root.size.y], "camera": rig.camera, "baseline_operator": original_mode, "exposure_setting": active.tonemap_exposure, "white_setting": active.tonemap_white, "settle_frames": frames,
		"patch_centers": projected, "hashes": hashes, "effective": effective, "restored": env_node.environment == env and not adapter.effective().active}
	var file := FileAccess.open(out.path_join("rig-report.json"), FileAccess.WRITE)
	if file == null:
		_fail("report write")
		return
	file.store_string(JSON.stringify(report, "\t"))
	file.close()
	print("M37_RIG ", JSON.stringify(report))
	quit(0)

# M37-NATIVE-02 N1 / isolated reviewer, not the production game.
# Copy only to a disposable pilot's res://tests/m37_interactive_preview.gd.
# No new lights, gameplay hooks, network, save writes or Frontier X admission.
extends SceneTree

const Sampler = preload("res://scripts/m37-light-sampler.gd")
const Adapter = preload("res://scripts/m37-light-adapter.gd")
const WEATHER = ["clear", "rain", "storm", "fog"]
const TIERS = ["low", "medium", "high", "ultra"]
const HOURS = [0.0, 5.5, 7.0, 13.0, 17.0, 19.0]
const DAY_SECONDS: float = 120.0
const WEATHER_SECONDS: float = 4.0
const SKY_INTERVAL: float = 1.0
const SKY_MIN_DELTA: float = 0.025
const CAPTURE_SETTLE_FRAMES: int = 120
const CAPTURE_ROOT: String = "user://m37-interactive-captures"
const SEQUENCE_INTERVAL_US: int = 100000
const SEQUENCE_MAX_US: int = 18000000
const SEQUENCE_MAX_FRAMES: int = 120
const SEQUENCE_MAX_BYTES: int = 134217728
var _world: Node3D
var _environment: WorldEnvironment
var _key: DirectionalLight3D
var _camera: Camera3D
var _adapter = Adapter.new()
var _spec: Dictionary = {}
var _spots: Array = []
var _camera_contract: Dictionary = {}
var _spot_index: int = 0
var _hour: float = 17.0
var _weather_index: int = 0
var _weather_from: int = 0
var _weather_mix: float = 1.0
var _continuous: bool = false
var _running: bool = false
var _last_tick_us: int = 0
var _status_elapsed: float = 0.0
var _weather_button: Button
var _play_button: Button
var _sky_button: Button
var _sky_trial: bool = false
var _motion_sky: ProceduralSkyMaterial
var _motion_sky_env: Environment
var _sky_palette: Array[Color] = []
var _sky_elapsed: float = 0.0
var _sky_updates: int = 0
var _sky_note: String = ""
var _baseline_snapshot: Dictionary = {}
var _restore_checks: int = 0
var _restore_note: String = "Restore: not checked"
var _capture_busy: bool = false
var _capture_note: String = ""
var _capture_button: Button
var _sequence_button: Button
var _controls_layer: CanvasLayer
var _tier_index: int = 1
var _candidate: bool = false
var _status: Label
var _ready: bool = false

func _init() -> void:
	call_deferred("_start")

func _start() -> void:
	if DisplayServer.get_name() == "headless":
		_abort("Interactive preview requires a display.")
		return
	var raw: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/cinematic-lighting-v1.json"))
	if not raw is Dictionary:
		_abort("Missing lighting spec.")
		return
	_spec = raw
	var world_script = load("res://scripts/world.gd")
	if world_script == null:
		_abort("Missing WORLD script.")
		return
	_world = world_script.new()
	root.add_child(_world)
	if not _world.call("load_world", "res://data/golden-v2-s42"):
		_abort("Golden Scene load failed.")
		return
	var meta: Dictionary = _world.get("meta")
	var bench: Dictionary = meta.get("bench", {})
	_spots = bench.get("spots", [])
	_camera_contract = bench.get("contract", {}).get("camera", {})
	if _spots.size() != 3 or _camera_contract.is_empty():
		_abort("Unexpected Golden Scene camera contract.")
		return
	for i in 3:
		if str(_spots[i].get("name", "")) != ["golden-camp", "golden-river", "golden-market"][i]:
			_abort("Unexpected Golden Scene spot order.")
			return
	_world.call("build")
	var envs: Array[WorldEnvironment] = []
	var keys: Array[DirectionalLight3D] = []
	for child in _world.get_children():
		if child is WorldEnvironment:
			envs.append(child)
		elif child is DirectionalLight3D:
			keys.append(child)
	if envs.size() != 1 or keys.size() != 1:
		_abort("Expected one environment and one directional key.")
		return
	_environment = envs[0]
	_key = keys[0]
	_baseline_snapshot = _snapshot_baseline()
	if _baseline_snapshot.is_empty():
		_abort("Missing baseline for restoration checks.")
		return
	_camera = Camera3D.new()
	root.add_child(_camera)
	_camera.fov = float(_camera_contract.get("fovY", 60))
	_camera.near = float(_camera_contract.get("near", 0.08))
	_camera.far = float(_camera_contract.get("far", 1600))
	_camera.make_current()
	_create_controls()
	_ready = true
	_move_camera()
	if not _ready:
		return
	_restart_session()
	if not _ready:
		return
	_last_tick_us = Time.get_ticks_usec()
	process_frame.connect(_tick)
	auto_accept_quit = false
	root.close_requested.connect(_exit_preview)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _create_controls() -> void:
	_controls_layer = CanvasLayer.new()
	root.add_child(_controls_layer)
	var panel := PanelContainer.new()
	_controls_layer.add_child(panel)
	panel.position = Vector2(12, 12)
	var column := VBoxContainer.new()
	panel.add_child(column)
	_status = Label.new()
	column.add_child(_status)
	var row := HBoxContainer.new()
	column.add_child(row)
	_button(row, "A/B", _toggle_candidate)
	_button(row, "Location", _next_location)
	_button(row, "Time", _next_hour)
	_weather_button = _button(row, "Weather", _next_weather)
	_button(row, "Quality", _next_tier)
	var motion := HBoxContainer.new()
	column.add_child(motion)
	_button(motion, "Static / Motion", _toggle_continuous)
	_play_button = _button(motion, "Play clock", _toggle_clock)
	_sky_button = _button(motion, "Sky trial", _toggle_sky)
	_button(motion, "Exit", _exit_preview)
	_capture_button = _button(column, "Capture A / B / restored (static)", _capture_triplet)
	_sequence_button = _button(column, "Record weather transition (motion)", _capture_sequence)

func _button(parent: Control, label: String, callback: Callable) -> Button:
	var b := Button.new()
	b.text = label
	parent.add_child(b)
	b.pressed.connect(callback)
	return b

func _move_camera() -> void:
	var p: Dictionary = _spots[_spot_index]
	var x: float = float(p.px)
	var z: float = float(p.pz)
	var h: float = float(p.heading)
	var dx: float = sin(h)
	var dz: float = cos(h)
	var gy: float = _world.call("height_at", x, z)
	if absf(gy - float(p.gy)) > 0.01:
		_abort("Ground mismatch.")
		return
	var ahead: float = float(_camera_contract.look)
	var back: float = float(_camera_contract.back)
	var up: float = float(_camera_contract.lookUp)
	var ly: float = _world.call("height_at", x + dx * ahead, z + dz * ahead)
	_camera.position = Vector3(x - dx * back, gy + float(_camera_contract.up), z - dz * back)
	_camera.look_at(Vector3(x + dx * ahead, maxf(gy + up, ly + up), z + dz * ahead), Vector3.UP)

func _sample() -> Dictionary:
	var zone: String = ["camp", "river", "market"][_spot_index]
	var weather: String = WEATHER[_weather_from]
	var target: String = WEATHER[_weather_index]
	return Sampler.sample(_spec, _hour, weather, target, _weather_mix, zone)

func _apply(dt: float) -> bool:
	var sample: Dictionary = _sample()
	if not _adapter.apply_frame(sample, TIERS[_tier_index], dt):
		_abort("Preview application failed: " + str(_adapter.reason))
		return false
	if _motion_sky != null:
		if _environment.environment != _motion_sky_env or _motion_sky_env.sky == null or _motion_sky_env.sky.sky_material != _motion_sky:
			_abort("Motion sky ownership lost.")
			return false
		_advance_sky(sample, dt)
	return true

func _clear_sky_trial() -> void:
	_motion_sky = null
	_motion_sky_env = null
	_sky_palette.clear()
	_sky_elapsed = 0.0
	_sky_updates = 0
	_sky_note = ""

func _begin_sky_trial() -> void:
	# Adapter owns a private Environment. Duplicate both nested resources before editing.
	var env: Environment = _environment.environment
	if env == null or env.sky == null or not env.sky.sky_material is ProceduralSkyMaterial:
		_sky_note = "Sky trial unsupported; fixed background"
		return
	var private_sky: Sky = env.sky.duplicate() as Sky
	var private_material: ProceduralSkyMaterial = env.sky.sky_material.duplicate() as ProceduralSkyMaterial
	if private_sky == null or private_material == null:
		_sky_note = "Sky copy failed; fixed background"
		return
	private_sky.sky_material = private_material
	env.sky = private_sky
	_motion_sky_env = env
	_motion_sky = private_material
	_advance_sky(_sample(), 0.0)

func _advance_sky(sample: Dictionary, dt: float) -> void:
	var top: Color = sample.skyColor
	var horizon: Color = sample.horizonColor
	var ground: Color = sample.groundColor
	var palette: Array[Color] = [top, horizon, horizon.lerp(ground, 0.35), ground]
	_sky_elapsed = minf(SKY_INTERVAL, _sky_elapsed + maxf(0.0, dt))
	if not _sky_palette.is_empty():
		if _sky_elapsed + 0.000000001 < SKY_INTERVAL:
			return
		var delta: float = 0.0
		for i in 4:
			var a: Color = palette[i]
			var b: Color = _sky_palette[i]
			delta = maxf(delta, maxf(absf(a.r - b.r), maxf(absf(a.g - b.g), absf(a.b - b.b))))
		if delta < SKY_MIN_DELTA:
			return
	_motion_sky.sky_top_color = palette[0].linear_to_srgb()
	_motion_sky.sky_horizon_color = palette[1].linear_to_srgb()
	_motion_sky.ground_horizon_color = palette[2].linear_to_srgb()
	_motion_sky.ground_bottom_color = palette[3].linear_to_srgb()
	_sky_palette = palette
	_sky_updates += 1
	_sky_elapsed = 0.0

# Independent reviewer-side readback of the original resources and touched properties.
# Object identity and authored fields, not pixel equivalence or GPU allocation cleanup.
func _snapshot_baseline() -> Dictionary:
	if not is_instance_valid(_environment) or not is_instance_valid(_key) or _environment.environment == null:
		return {}
	var env: Environment = _environment.environment
	var sky: Sky = env.sky
	var mat: Material = sky.sky_material if sky != null else null
	var state: Dictionary = {
		"environment": env, "sky": sky, "sky_material": mat,
		"ambient_source": env.ambient_light_source, "ambient_color": env.ambient_light_color,
		"ambient_sky": env.ambient_light_sky_contribution, "ambient_energy": env.ambient_light_energy,
		"exposure": env.tonemap_exposure, "volume": env.volumetric_fog_enabled,
		"fog": env.fog_enabled, "fog_color": env.fog_light_color, "fog_density": env.fog_density,
		"key_transform": _key.global_transform, "key_energy": _key.light_energy,
		"key_color": _key.light_color, "key_shadow": _key.shadow_enabled,
		"key_shadow_distance": _key.directional_shadow_max_distance
	}
	if mat is ProceduralSkyMaterial:
		var sm: ProceduralSkyMaterial = mat as ProceduralSkyMaterial
		state["sky_top"] = sm.sky_top_color
		state["sky_horizon"] = sm.sky_horizon_color
		state["ground_horizon"] = sm.ground_horizon_color
		state["ground_bottom"] = sm.ground_bottom_color
	return state

func _check_restore(label: String) -> bool:
	var actual: Dictionary = _snapshot_baseline()
	var mismatches: Array[String] = []
	if _baseline_snapshot.is_empty() or actual.is_empty():
		mismatches.append("missing-state")
	else:
		for field in _baseline_snapshot:
			if not actual.has(field):
				mismatches.append(str(field))
				continue
			if field == "key_transform":
				var before: Transform3D = _baseline_snapshot[field]
				var after: Transform3D = actual[field]
				if not before.is_equal_approx(after):
					mismatches.append(str(field))
			elif _baseline_snapshot[field] != actual[field]:
				mismatches.append(str(field))
		if actual.size() != _baseline_snapshot.size():
			mismatches.append("field-count")
	_restore_checks += 1
	_restore_note = "Restore %d: %s" % [_restore_checks, "PASS" if mismatches.is_empty() else "FAIL"]
	print(JSON.stringify({"m37_preview_restore": mismatches.is_empty(), "label": label,
		"checks": _restore_checks, "fields": _baseline_snapshot.size(), "mismatches": mismatches,
		"scope": "object identity and property readback only", "visualAccepted": false, "deviceAccepted": false}))
	return mismatches.is_empty()

func _restart_session() -> void:
	if not _ready:
		return
	# Restore before switching modes; discard trial-owned resource references.
	_adapter.restore()
	_clear_sky_trial()
	if not _check_restore("session-restart"):
		_abort("Baseline restoration mismatch.")
		return
	_running = false
	_weather_from = _weather_index
	_weather_mix = 1.0
	_last_tick_us = Time.get_ticks_usec()
	if _candidate:
		if not _adapter.begin(_environment, _key, {"isolated_preview": true, "exclusive_owner": true, "static_sky_preview": not _continuous}):
			_abort("Preview admission failed: " + str(_adapter.reason))
			return
		if not _apply(0.0 if _continuous else -1.0):
			return
		if _continuous and _sky_trial:
			_begin_sky_trial()
	_update_status()

func _update_status() -> void:
	var backend: String = RenderingServer.get_current_rendering_method() + "/" + RenderingServer.get_current_rendering_driver_name()
	var mode: String = "B: candidate" if _candidate else "A: original WORLD (fixed baseline)"
	var motion: String = "Motion / fixed sky background" if _continuous else "Static / sampled sky"
	if _motion_sky != null:
		motion = "Motion / sky trial: %d writes" % _sky_updates
	elif not _sky_note.is_empty():
		motion = _sky_note
	var weather: String = str(WEATHER[_weather_index])
	if _weather_mix < 1.0:
		weather = "%s > %s (%d%%)" % [WEATHER[_weather_from], WEATHER[_weather_index], roundi(_weather_mix * 100.0)]
	var diagnostics: String = "Adapter off"
	if _candidate:
		var effective: Dictionary = _adapter.effective()
		diagnostics = "Key: %s | EV: %+.3f | gain: %.3f" % [effective.source, effective.environment_ev, effective.key_gain]
	var hour_minutes: int = floori(_hour * 60.0) % 1440
	_status.text = mode + " | " + str(_spots[_spot_index].name) + "\n" + motion + " | %02d:%02d | %s | %s\n" % [floori(float(hour_minutes) / 60.0), hour_minutes % 60, weather, TIERS[_tier_index]] + diagnostics + " | " + _restore_note + "\n" + backend + " | isolated preview"
	if not _capture_note.is_empty():
		_status.text += "\n" + _capture_note
	_capture_button.disabled = _continuous or _capture_busy or not _ready
	_sequence_button.disabled = not (_continuous and _candidate and _ready) or _capture_busy
	_sky_button.disabled = not (_candidate and _continuous)
	_sky_button.text = "Sky trial on" if _motion_sky != null else "Sky trial off"
	_play_button.disabled = not (_candidate and _continuous)
	_play_button.text = "Pause clock" if _running else "Play clock"
	_weather_button.disabled = _candidate and _continuous and _weather_mix < 1.0

func _tick() -> void:
	var now: int = Time.get_ticks_usec()
	var dt: float = clampf(float(now - _last_tick_us) / 1000000.0, 0.0, 0.1)
	_last_tick_us = now
	if not _ready or _capture_busy or not _candidate or not _continuous:
		return
	# Do not catch up after suspension; the same clamped elapsed time feeds both controls and adapter.
	if _running:
		_hour = fposmod(_hour + dt * 24.0 / DAY_SECONDS, 24.0)
	if _weather_mix < 1.0:
		_weather_mix = minf(1.0, _weather_mix + dt / WEATHER_SECONDS)
		if _weather_mix >= 1.0 - 0.000000001:
			_weather_from = _weather_index
			_weather_mix = 1.0
	if not _apply(dt):
		return
	_status_elapsed += dt
	if _status_elapsed >= 0.25:
		_status_elapsed = 0.0
		_update_status()

func _settings_changed() -> void:
	if not _ready:
		return
	if _candidate and _continuous:
		# Keep the existing adaptation session; the next tick approaches the new target.
		_update_status()
	else:
		_restart_session()

func _toggle_candidate() -> void:
	if not _ready or _capture_busy:
		return
	_candidate = not _candidate
	_restart_session()

func _toggle_continuous() -> void:
	if not _ready or _capture_busy:
		return
	_continuous = not _continuous
	_restart_session()

func _toggle_sky() -> void:
	if not _ready or _capture_busy:
		return
	if _ready and _candidate and _continuous:
		_sky_trial = not _sky_trial
		_restart_session()

func _toggle_clock() -> void:
	if not _ready or _capture_busy:
		return
	if _ready and _candidate and _continuous:
		_running = not _running
		_update_status()

func _next_location() -> void:
	if not _ready or _capture_busy:
		return
	_spot_index = (_spot_index + 1) % _spots.size()
	_move_camera()
	_settings_changed()

func _next_hour() -> void:
	if not _ready or _capture_busy:
		return
	var next: float = 0.0
	for h in HOURS:
		if float(h) > _hour + 0.000001:
			next = float(h)
			break
	_hour = next
	_settings_changed()

func _next_weather() -> void:
	if not _ready or _capture_busy:
		return
	if _candidate and _continuous and _weather_mix < 1.0:
		return
	_weather_from = _weather_index
	_weather_index = (_weather_index + 1) % WEATHER.size()
	_weather_mix = 0.0 if _candidate and _continuous else 1.0
	_settings_changed()

func _next_tier() -> void:
	if not _ready or _capture_busy:
		return
	_tier_index = (_tier_index + 1) % TIERS.size()
	_settings_changed()

# Manual static triplet only. Different evidence scope from automated M37_CAPTURE.
# Uses a new user:// folder; no export into the repository or save data.
func _camera_receipt() -> Dictionary:
	var t: Transform3D = _camera.global_transform
	return {"position": [t.origin.x, t.origin.y, t.origin.z],
		"basis": [t.basis.x.x, t.basis.x.y, t.basis.x.z, t.basis.y.x, t.basis.y.y, t.basis.y.z, t.basis.z.x, t.basis.z.y, t.basis.z.z],
		"fov": _camera.fov, "near": _camera.near, "far": _camera.far,
		"window": [root.size.x, root.size.y],
		"current": root.get_camera_3d() == _camera}

func _capture_one(folder: String, role: String, camera_state: Dictionary) -> Dictionary:
	for i in CAPTURE_SETTLE_FRAMES:
		await process_frame
		await RenderingServer.frame_post_draw
		if not _ready or _camera_receipt() != camera_state:
			return {"error": "camera/window changed while settling " + role}
	var img: Image = root.get_texture().get_image()
	if img == null or img.is_empty():
		return {"error": "empty viewport " + role}
	# Save the displayed RGB image; the existing offline decoder supports RGB8.
	img.convert(Image.FORMAT_RGB8)
	var path: String = folder.path_join(role + ".png")
	if FileAccess.file_exists(path) or img.save_png(path) != OK:
		return {"error": "PNG write failed " + role}
	var sha: String = FileAccess.get_sha256(path)
	if sha.length() != 64:
		return {"error": "PNG hash failed " + role}
	return {"role": role, "sha256": sha, "width": img.get_width(), "height": img.get_height(),
		"camera": _camera_receipt(), "effective": _adapter.effective()}

func _capture_triplet() -> void:
	if not _ready or _capture_busy or _continuous:
		return
	var base: String = ProjectSettings.globalize_path(CAPTURE_ROOT)
	if DirAccess.make_dir_recursive_absolute(base) != OK:
		_capture_note = "Cannot create capture root"
		_update_status()
		return
	var folder: String = base.path_join("review-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()])
	if DirAccess.dir_exists_absolute(folder) or DirAccess.make_dir_absolute(folder) != OK:
		_capture_note = "Cannot create new capture folder"
		_update_status()
		return
	_capture_busy = true
	_running = false
	_candidate = false
	_adapter.restore()
	_clear_sky_trial()
	_controls_layer.visible = false
	var camera_state: Dictionary = _camera_receipt()
	var report: Dictionary = {"schema": 1, "kind": "m37-interactive-static-triplet",
		"status": "INCOMPLETE", "scope": "manual visual review only; not automated native gate",
		"spot": str(_spots[_spot_index].name), "zone": ["camp", "river", "market"][_spot_index],
		"hour": _hour, "weather": WEATHER[_weather_index], "tier": TIERS[_tier_index],
		"settle_frames": CAPTURE_SETTLE_FRAMES, "camera": camera_state,
		"method": RenderingServer.get_current_rendering_method(), "driver": RenderingServer.get_current_rendering_driver_name(),
		"engine": str(Engine.get_version_info().string), "device": OS.get_model_name(),
		"adapter": RenderingServer.get_video_adapter_name(),
		"spec_sha256": FileAccess.get_sha256("res://data/cinematic-lighting-v1.json"),
		"world_sha256": FileAccess.get_sha256("res://data/golden-v2-s42.json"),
		"height_sha256": FileAccess.get_sha256("res://data/golden-height-v2-s42.bin"),
		"preview_sha256": FileAccess.get_sha256("res://tests/m37_interactive_preview.gd"),
		"frames": [], "hashes": {}, "visualAccepted": false, "deviceAccepted": false}
	var error: String = ""
	var baseline_ok: bool = _check_restore("capture-before")
	if not baseline_ok or not bool(camera_state.current):
		error = "Baseline or camera invalid"
	for role in ["before", "after", "restored"]:
		if not error.is_empty():
			break
		if role == "after":
			if not _adapter.begin(_environment, _key, {"isolated_preview": true, "exclusive_owner": true, "static_sky_preview": true}):
				error = "Candidate admission: " + str(_adapter.reason)
				break
			if not _adapter.apply_frame(_sample(), TIERS[_tier_index], -1.0):
				error = "Candidate application: " + str(_adapter.reason)
				break
		elif role == "restored":
			_adapter.restore()
			baseline_ok = _check_restore("capture-restored")
			if not baseline_ok:
				error = "Restoration before final image failed"
				break
		var frame: Dictionary = await _capture_one(folder, role, camera_state)
		if frame.has("error"):
			error = str(frame.error)
			break
		if frame.camera != camera_state:
			error = "Camera changed during readback"
			break
		if not report.frames.is_empty():
			var first: Dictionary = report.frames[0]
			if frame.width != first.width or frame.height != first.height:
				error = "Image dimensions changed"
				break
		report.frames.append(frame)
		report.hashes[role] = frame.sha256
	_adapter.restore()
	var final_ok: bool = _check_restore("capture-finish")
	report["baseline_restored"] = baseline_ok and final_ok
	if not final_ok and error.is_empty():
		error = "Final restoration failed"
	if error.is_empty() and report.frames.size() == 3 and bool(report.baseline_restored):
		report.status = "CAPTURED"
	else:
		report.status = "REJECTED"
		report["error"] = error
	# The report is written last; an interrupted capture is deliberately incomplete.
	var receipt_path: String = folder.path_join("manual-review.json")
	var file := FileAccess.open(receipt_path, FileAccess.WRITE) if not FileAccess.file_exists(receipt_path) else null
	if file != null:
		file.store_string(JSON.stringify(report, "\t"))
		file.close()
	_capture_busy = false
	_controls_layer.visible = true
	_last_tick_us = Time.get_ticks_usec()
	_capture_note = "Capture " + str(report.status) + ": " + folder if file != null else "Capture receipt write failed"
	print("M37_MANUAL_CAPTURE ", JSON.stringify({"status": report.status if file != null else "RECEIPT_WRITE_FAILED", "folder": folder}))
	if not final_ok:
		_abort("Manual capture restoration failed.")
		return
	_update_status()

# Manual motion sampling: actual post-draw timestamps; PNG encoding affects cadence.
# The clock stays at one hour. One weather change, no moving camera or user controls.
func _sequence_pins() -> Dictionary:
	var pins: Dictionary = {}
	var re := RegEx.new()
	re.compile("^[0-9a-f]{40}$")
	for arg in OS.get_cmdline_user_args():
		for k in ["source_commit", "world_commit"]:
			var prefix: String = "--" + k + "="
			if arg.begins_with(prefix):
				var value: String = arg.trim_prefix(prefix)
				if pins.has(k) or re.search(value) == null:
					return {}
				pins[k] = value
	return pins if pins.size() == 2 else {}

func _capture_sequence() -> void:
	if not _ready or _capture_busy or not _continuous or not _candidate:
		return
	var pins: Dictionary = _sequence_pins()
	if pins.is_empty():
		_capture_note = "Sequence requires --source_commit and --world_commit (full SHA)"
		_update_status()
		return
	var base: String = ProjectSettings.globalize_path(CAPTURE_ROOT)
	if DirAccess.make_dir_recursive_absolute(base) != OK:
		_capture_note = "Cannot create sequence root"
		_update_status()
		return
	var folder: String = base.path_join("sequence-%d-%d" % [OS.get_process_id(), Time.get_ticks_usec()])
	if DirAccess.dir_exists_absolute(folder) or DirAccess.make_dir_absolute(folder) != OK:
		_capture_note = "Cannot create new sequence folder"
		_update_status()
		return
	_capture_busy = true
	var from_index: int = _weather_index
	var to_index: int = (from_index + 1) % WEATHER.size()
	_restart_session()
	if not _ready:
		return
	_controls_layer.visible = false
	var camera_state: Dictionary = _camera_receipt()
	var report: Dictionary = {"schema": 1, "capture_kind": "m37-interactive-weather-sequence",
		"status": "INCOMPLETE", "source_commit": pins.source_commit, "world_commit": pins.world_commit,
		"device": OS.get_model_name(), "engine": str(Engine.get_version_info().string),
		"driver": RenderingServer.get_current_rendering_driver_name(), "method": RenderingServer.get_current_rendering_method(),
		"spot": str(_spots[_spot_index].name), "cameraLabel": "fixed Golden Scene camera",
		"camera": camera_state, "hour": _hour, "tier": TIERS[_tier_index],
		"weather_from": WEATHER[from_index], "weather_to": WEATHER[to_index], "sky_trial": _motion_sky != null,
		"thresholds": {"stepThreshold": 12.0, "reversalThreshold": 8.0, "maxGapMs": 250.0},
		"scope": "manual sampled weather transition; not FPS or native acceptance",
		"spec_sha256": FileAccess.get_sha256("res://data/cinematic-lighting-v1.json"),
		"world_sha256": FileAccess.get_sha256("res://data/golden-v2-s42.json"),
		"height_sha256": FileAccess.get_sha256("res://data/golden-height-v2-s42.bin"),
		"preview_sha256": FileAccess.get_sha256("res://tests/m37_interactive_preview.gd"),
		"frames": [], "visualAccepted": false, "deviceAccepted": false}
	var error: String = "" if bool(camera_state.current) else "Camera not current"
	for i in CAPTURE_SETTLE_FRAMES:
		if not error.is_empty():
			break
		await process_frame
		await RenderingServer.frame_post_draw
		if not _ready or _camera_receipt() != camera_state:
			error = "Camera/window changed during sequence settling"
	var start_us: int = Time.get_ticks_usec()
	var last_tick: int = start_us
	var last_sample: int = start_us - SEQUENCE_INTERVAL_US
	var elapsed: float = 0.0
	var transitioned: bool = false
	var total_bytes: int = 0
	var size: Vector2i = Vector2i.ZERO
	while error.is_empty():
		await process_frame
		var now: int = Time.get_ticks_usec()
		if not _ready or _camera_receipt() != camera_state or now - start_us > SEQUENCE_MAX_US:
			error = "Sequence cancelled, resized or wall-time budget exceeded"
			break
		var dt: float = clampf(float(now - last_tick) / 1000000.0, 0.0, 0.1)
		last_tick = now
		elapsed += dt
		if not transitioned and elapsed >= 1.0:
			transitioned = true
			_weather_from = from_index
			_weather_index = to_index
			_weather_mix = 0.0
		if transitioned:
			_weather_mix = minf(1.0, _weather_mix + dt / WEATHER_SECONDS)
		if not _apply(dt):
			return
		await RenderingServer.frame_post_draw
		var drawn_us: int = Time.get_ticks_usec()
		if not _ready or _camera_receipt() != camera_state or drawn_us - start_us > SEQUENCE_MAX_US:
			error = "Sequence frame invalid or wall-time budget exceeded"
			break
		if drawn_us - last_sample < SEQUENCE_INTERVAL_US:
			continue
		if report.frames.size() >= SEQUENCE_MAX_FRAMES:
			error = "Sequence frame budget exceeded"
			break
		var img: Image = root.get_texture().get_image()
		if img == null or img.is_empty() or img.get_width() * img.get_height() > 2073600:
			error = "Empty or oversized sequence image"
			break
		if size == Vector2i.ZERO:
			size = img.get_size()
		elif size != img.get_size():
			error = "Sequence image dimensions changed"
			break
		img.convert(Image.FORMAT_RGB8)
		var png: PackedByteArray = img.save_png_to_buffer()
		if png.is_empty() or total_bytes + png.size() > SEQUENCE_MAX_BYTES:
			error = "Sequence PNG byte budget exceeded"
			break
		var filename: String = "frame-%04d.png" % (report.frames.size() + 1)
		var path: String = folder.path_join(filename)
		var file := FileAccess.open(path, FileAccess.WRITE) if not FileAccess.file_exists(path) else null
		if file == null:
			error = "Sequence PNG open failed"
			break
		file.store_buffer(png)
		var write_error: Error = file.get_error()
		file.close()
		var sha: String = FileAccess.get_sha256(path)
		if write_error != OK or sha.length() != 64:
			error = "Sequence PNG write/hash failed"
			break
		total_bytes += png.size()
		var effective: Dictionary = _adapter.effective()
		report.frames.append({"file": filename, "ms": float(drawn_us - start_us) / 1000.0,
			"segment": "fixed-weather-transition", "sha256": sha, "sim_seconds": elapsed,
			"weather_mix": _weather_mix if transitioned else 0.0, "key": effective.source,
			"ev": effective.environment_ev, "gain": effective.key_gain, "sky_updates": _sky_updates})
		last_sample = drawn_us
		if elapsed >= 7.0 and transitioned and _weather_mix >= 1.0:
			break
	_adapter.restore()
	_clear_sky_trial()
	var restored: bool = _check_restore("sequence-finish")
	_candidate = false
	_running = false
	_weather_index = from_index
	_weather_from = from_index
	_weather_mix = 1.0
	report["baseline_restored"] = restored
	report["width"] = size.x
	report["height"] = size.y
	report["total_bytes"] = total_bytes
	if error.is_empty() and restored and report.frames.size() >= 3 and transitioned and elapsed >= 7.0:
		report.status = "CAPTURED"
	else:
		report.status = "REJECTED"
		report["error"] = error if not error.is_empty() else "Incomplete sequence or restoration"
	var receipt_name: String = "sequence.json" if report.status == "CAPTURED" else "sequence-rejected.json"
	var receipt_path: String = folder.path_join(receipt_name)
	var receipt := FileAccess.open(receipt_path, FileAccess.WRITE) if not FileAccess.file_exists(receipt_path) else null
	if receipt != null:
		receipt.store_string(JSON.stringify(report, "\t"))
		receipt.close()
	_capture_busy = false
	_controls_layer.visible = true
	_last_tick_us = Time.get_ticks_usec()
	_capture_note = "Sequence " + str(report.status) + ": " + folder if receipt != null else "Sequence receipt write failed"
	print("M37_MANUAL_SEQUENCE ", JSON.stringify({"status": report.status if receipt != null else "RECEIPT_WRITE_FAILED", "folder": folder}))
	if not restored:
		_abort("Sequence restoration failed.")
		return
	_update_status()

func _exit_preview() -> void:
	_ready = false
	_running = false
	_adapter.restore()
	_clear_sky_trial()
	if not _check_restore("exit"):
		push_error("M37 interactive preview: exit restoration mismatch.")
		quit(2)
		return
	quit(0)

func _abort(message: String) -> void:
	_ready = false
	_running = false
	_adapter.restore()
	_clear_sky_trial()
	if not _baseline_snapshot.is_empty():
		_check_restore("abort")
	push_error("M37 interactive preview: " + message)
	quit(2)

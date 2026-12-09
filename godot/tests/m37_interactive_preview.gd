# M37-NATIVE-02 N1 / isolated reviewer, not the production game.
# Copy only to a disposable pilot's res://tests/m37_interactive_preview.gd.
# No new lights, gameplay hooks, network, save writes or Frontier X admission.
extends SceneTree

const Sampler = preload("res://scripts/m37-light-sampler.gd")
const Adapter = preload("res://scripts/m37-light-adapter.gd")
const WEATHER = ["clear", "rain", "storm", "fog"]
const TIERS = ["low", "medium", "high", "ultra"]
const HOURS = [5.5, 7.0, 13.0, 17.0, 19.0, 0.0]
var _world: Node3D
var _environment: WorldEnvironment
var _key: DirectionalLight3D
var _camera: Camera3D
var _adapter = Adapter.new()
var _spec: Dictionary = {}
var _spots: Array = []
var _camera_contract: Dictionary = {}
var _spot_index: int = 0
var _hour_index: int = 3
var _weather_index: int = 0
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
	_refresh()
	auto_accept_quit = false
	root.close_requested.connect(_exit_preview)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _create_controls() -> void:
	var layer := CanvasLayer.new()
	root.add_child(layer)
	var panel := PanelContainer.new()
	layer.add_child(panel)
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
	_button(row, "Weather", _next_weather)
	_button(row, "Quality", _next_tier)
	_button(row, "Exit", _exit_preview)

func _button(parent: Control, label: String, callback: Callable) -> void:
	var b := Button.new()
	b.text = label
	parent.add_child(b)
	b.pressed.connect(callback)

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

func _refresh() -> void:
	if not _ready:
		return
	# Static palette only on deliberate controls. Always restore before another sample.
	_adapter.restore()
	if _candidate:
		var zone: String = ["camp", "river", "market"][_spot_index]
		var weather: String = WEATHER[_weather_index]
		var sample: Dictionary = Sampler.sample(_spec, HOURS[_hour_index], weather, weather, 0.0, zone)
		if not _adapter.begin(_environment, _key, {"isolated_preview": true, "exclusive_owner": true, "static_sky_preview": true}):
			_abort("Preview admission failed: " + str(_adapter.reason))
			return
		if not _adapter.apply_frame(sample, TIERS[_tier_index]):
			_abort("Preview application failed: " + str(_adapter.reason))
			return
	var backend: String = RenderingServer.get_current_rendering_method() + "/" + RenderingServer.get_current_rendering_driver_name()
	var mode: String = "B: candidate" if _candidate else "A: original WORLD (fixed baseline)"
	_status.text = mode + " | " + str(_spots[_spot_index].name) + "\nCandidate settings: %.1f h / %s / %s | %s\nIsolated preview — not device acceptance" % [HOURS[_hour_index], WEATHER[_weather_index], TIERS[_tier_index], backend]

func _toggle_candidate() -> void:
	_candidate = not _candidate
	_refresh()

func _next_location() -> void:
	_spot_index = (_spot_index + 1) % _spots.size()
	_move_camera()
	_refresh()

func _next_hour() -> void:
	_hour_index = (_hour_index + 1) % HOURS.size()
	_refresh()

func _next_weather() -> void:
	_weather_index = (_weather_index + 1) % WEATHER.size()
	_refresh()

func _next_tier() -> void:
	_tier_index = (_tier_index + 1) % TIERS.size()
	_refresh()

func _exit_preview() -> void:
	_ready = false
	_adapter.restore()
	quit(0)

func _abort(message: String) -> void:
	_ready = false
	_adapter.restore()
	push_error("M37 interactive preview: " + message)
	quit(2)

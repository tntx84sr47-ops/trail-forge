# M3.7 native candidate — WORLD installs after review; not wired to production.
# Owns one existing directional light and one private copy of Environment.
# No new lights, shaders, render passes or gameplay changes.
extends RefCounted

const KeyTransition = preload("res://scripts/m37-key-transition.gd")
var _transition = KeyTransition.new()
const EnvironmentAdaptation = preload("res://scripts/m37-environment-adaptation.gd")
var _adaptation = EnvironmentAdaptation.new()
var _environment_state: Dictionary = {}
var _key_gain: float = 0.0
var _frame_mode: String = ""
var _last_direction: Vector3 = Vector3.UP
var _last_color: Color = Color.WHITE

var _world_env: WorldEnvironment
var _key: DirectionalLight3D
var _original: Environment
var _candidate: Environment
var _baseline: Dictionary = {}
var _source: String = "none"
var _preview_sky: ProceduralSkyMaterial
var _sky_applied: bool = false
var _sky_requested: bool = false
var _active: bool = false
var reason: String = "off"

func begin(world_env: WorldEnvironment, key: DirectionalLight3D, admission: Dictionary) -> bool:
	if _active:
		return false
	if not is_instance_valid(world_env) or not is_instance_valid(key) or not world_env.is_inside_tree() or not key.is_inside_tree() or world_env.environment == null:
		reason = "missing-existing-nodes"
		return false
	# Isolated preview is explicitly restricted to an owner-controlled QA scene.
	# Production uses actual WD-4/M3.8 gates, backend and independently verified path.
	var preview: bool = admission.get("isolated_preview", false) == true
	if not preview:
		# No native per-frame budget/readiness/ownership lease yet. Do not activate live.
		reason = "production-host-integration-required"
		return false
	if admission.get("exclusive_owner", false) != true:
		reason = "not-owner"
		return false
	_world_env = world_env
	_key = key
	_original = world_env.environment
	# Only mutate top-level properties, not shared sky/material subresources.
	_candidate = _original.duplicate() as Environment
	if _candidate == null:
		reason = "environment-copy-failed"
		return false
	_sky_requested = preview and admission.get("static_sky_preview", false) == true
	_sky_applied = false
	if _sky_requested:
		if _original.sky == null or not _original.sky.sky_material is ProceduralSkyMaterial:
			_candidate = null
			_original = null
			reason = "unsupported-preview-sky"
			return false
		var sky_copy: Sky = _original.sky.duplicate() as Sky
		_preview_sky = _original.sky.sky_material.duplicate() as ProceduralSkyMaterial
		if sky_copy == null or _preview_sky == null:
			_candidate = null
			_original = null
			_preview_sky = null
			reason = "sky-copy-failed"
			return false
		sky_copy.sky_material = _preview_sky
		_candidate.sky = sky_copy
	_baseline = {"transform": key.global_transform, "energy": key.light_energy,
		"color": key.light_color, "shadow": key.shadow_enabled,
		"distance": key.directional_shadow_max_distance}
	_world_env.environment = _candidate
	_active = true
	_source = "none"
	reason = "isolated-preview" if preview else "accepted"
	return true

func apply_frame(s: Dictionary, tier: String = "medium", dt: float = -1.0) -> bool:
	if not _active:
		return false
	if not is_instance_valid(_world_env) or not is_instance_valid(_key) or _world_env.environment != _candidate:
		restore()
		reason = "ownership-lost"
		return false
	for k in ["sun", "moon", "sky", "exposureGain", "extinction"]:
		var v: Variant = s.get(k)
		if not (v is float or v is int) or not is_finite(float(v)) or float(v) < 0.0:
			restore()
			reason = "invalid-scalar:" + k
			return false
	for k in ["sunColor", "moonColor", "skyColor", "groundColor", "horizonColor"]:
		var v: Variant = s.get(k)
		if not v is Color or not is_finite(v.r) or not is_finite(v.g) or not is_finite(v.b) or minf(v.r, minf(v.g, v.b)) < 0.0 or maxf(v.r, maxf(v.g, v.b)) > 1.0:
			restore()
			reason = "invalid-color:" + k
			return false
	for k in ["sunDirection", "moonDirection"]:
		var v: Variant = s.get(k)
		if not v is Vector3 or not v.is_finite() or v.length_squared() < 0.000001:
			restore()
			reason = "invalid-direction:" + k
			return false
	if tier not in ["low", "medium", "high", "ultra"]:
		restore()
		reason = "unknown-tier"
		return false
	if _sky_requested and _sky_applied:
		restore()
		reason = "static-sky-preview-requires-new-session"
		return false
	# dt=-1 is independent static capture. Continuous mode supplies real elapsed seconds.
	if not is_finite(dt) or (dt < 0.0 and dt != -1.0) or (_sky_requested and dt != -1.0):
		restore()
		reason = "invalid-transition-mode"
		return false
	var mode: String = "static" if dt == -1.0 else "continuous"
	if not _frame_mode.is_empty() and _frame_mode != mode:
		restore()
		reason = "transition-mode-changed"
		return false
	_frame_mode = mode
	if dt == -1.0:
		_transition.reset()
		_adaptation.reset()
	var key_state: Dictionary = _transition.step(float(s.sun), float(s.moon), maxf(0.0, dt))
	if key_state.is_empty():
		restore()
		reason = "invalid-key-state"
		return false
	var env_state: Dictionary = _adaptation.step(s, maxf(0.0, dt))
	if env_state.is_empty():
		restore()
		reason = "invalid-environment-state"
		return false
	_environment_state = env_state
	_source = key_state.source
	_key_gain = float(key_state.gain)
	var toward: Vector3 = s.sunDirection if _source != "moon" else s.moonDirection
	var color: Color = s.sunColor if _source != "moon" else s.moonColor
	# A time jump can move the old sun while it is still bright. Freeze its last pose/color during retirement.
	if bool(key_state.retiring):
		toward = _last_direction
		color = _last_color
	else:
		_last_direction = toward
		_last_color = color
	var energy: float = _key_gain
	var up: Vector3 = Vector3.FORWARD if absf(toward.normalized().dot(Vector3.UP)) > 0.98 else Vector3.UP
	# DirectionalLight3D emits along local -Z, away from the source.
	var pose: Transform3D = _baseline.transform
	pose.basis = Basis.looking_at(-toward.normalized(), up)
	_key.global_transform = pose
	_key.light_color = color.linear_to_srgb()
	# Relative calibration anchor only: no claim of photometric equivalence.
	_key.light_energy = float(_baseline.energy) * clampf(energy / 3.1, 0.0, 1.5)
	_key.shadow_enabled = bool(_baseline.shadow) and tier != "low" and bool(key_state.shadowEligible)
	var span: float = {"low": 0.0, "medium": 48.0, "high": 72.0, "ultra": 96.0}[tier]
	_key.directional_shadow_max_distance = minf(float(_baseline.distance), maxf(1.0, span))
	_candidate.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	_candidate.ambient_light_color = (env_state.skyColor as Color).linear_to_srgb()
	_candidate.ambient_light_sky_contribution = 0.0
	_candidate.ambient_light_energy = _original.ambient_light_energy * clampf(float(env_state.sky) / 0.81, 0.0, 2.0)
	_candidate.tonemap_exposure = _original.tonemap_exposure * clampf(float(env_state.exposureGain), 0.5, 2.0)
	_candidate.volumetric_fog_enabled = false
	_candidate.fog_enabled = _original.fog_enabled
	_candidate.fog_light_color = (env_state.horizonColor as Color).linear_to_srgb()
	# Match the baseline at the authored noon extinction. Actual optical mapping needs calibration.
	_candidate.fog_density = clampf(_original.fog_density * float(env_state.extinction) / 0.0009, 0.0, 0.04)
	# Static preview only: updating procedural sky can rebuild radiance cubemaps.
	# Never enable this path for continuous world frames without measured cost.
	if _preview_sky != null:
		var sky_color: Color = s.skyColor
		var horizon: Color = s.horizonColor
		var ground: Color = s.groundColor
		_preview_sky.sky_top_color = sky_color.linear_to_srgb()
		_preview_sky.sky_horizon_color = horizon.linear_to_srgb()
		_preview_sky.ground_horizon_color = horizon.lerp(ground, 0.35).linear_to_srgb()
		_preview_sky.ground_bottom_color = ground.linear_to_srgb()
		_sky_applied = true
	return true

func restore() -> void:
	if _active:
		if is_instance_valid(_world_env) and _world_env.environment == _candidate:
			_world_env.environment = _original
		if is_instance_valid(_key):
			_key.global_transform = _baseline.transform
			_key.light_energy = float(_baseline.energy)
			_key.light_color = _baseline.color
			_key.shadow_enabled = bool(_baseline.shadow)
			_key.directional_shadow_max_distance = float(_baseline.distance)
	_active = false
	_candidate = null
	_original = null
	_preview_sky = null
	_sky_applied = false
	_sky_requested = false
	_baseline.clear()
	_source = "none"
	_transition.reset()
	_adaptation.reset()
	_environment_state.clear()
	_key_gain = 0.0
	_frame_mode = ""
	_last_direction = Vector3.UP
	_last_color = Color.WHITE
	_world_env = null
	_key = null
	reason = "off"

func effective() -> Dictionary:
	return {"active": _active, "reason": reason, "source": _source, "key_gain": _key_gain, "environment_ev": _environment_state.get("exposureEV", 0.0), "environment_sky": _environment_state.get("sky", 0.0), "environment_extinction": _environment_state.get("extinction", 0.0),
		"method": RenderingServer.get_current_rendering_method(),
		"driver": RenderingServer.get_current_rendering_driver_name(),
		"volume": false, "local_lights": 0, "frontier_x": false, "static_sky_preview": _sky_applied}

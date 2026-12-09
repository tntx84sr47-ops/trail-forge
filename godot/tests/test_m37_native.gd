# Copy to godot/tests/test_m37_native.gd with the staged sources and JSON.
# godot --headless --path godot --script res://tests/test_m37_native.gd
extends SceneTree

const Sampler = preload("res://scripts/m37-light-sampler.gd")
const Adapter = preload("res://scripts/m37-light-adapter.gd")
const KeyTransition = preload("res://scripts/m37-key-transition.gd")
const EnvironmentAdaptation = preload("res://scripts/m37-environment-adaptation.gd")
var failures: int = 0
var checks: int = 0
var max_error: float = 0.0

func _init() -> void:
	call_deferred("_run")

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures <= 20:
			print("M37 FAIL: ", label)

func compare(actual: float, expected: float, tolerance: float, label: String) -> void:
	var err: float = absf(actual - expected)
	max_error = maxf(max_error, err)
	check(err <= tolerance, label)

func _run() -> void:
	var spec_raw: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/cinematic-lighting-v1.json"))
	var parity_raw: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://tests/m37-native-parity.json"))
	if not spec_raw is Dictionary or not parity_raw is Dictionary:
		print("M37 FAIL: missing fixture data")
		quit(2)
		return
	var spec: Dictionary = spec_raw
	var parity: Dictionary = parity_raw
	for c in parity.cases:
		var p: Dictionary = c.input
		var got: Dictionary = Sampler.sample(spec, float(p.hour), str(p.weather), str(p.nextWeather), float(p.weatherMix), str(p.zone))
		for k in c.expected:
			var want: Variant = c.expected[k]
			var value: Variant = got.get(k)
			if value is Color:
				for i in 3:
					compare(value[i], float(want[i]), float(parity.tolerance), k)
			elif value is Vector3:
				for i in 3:
					compare(value[i], float(want[i]), float(parity.tolerance), k)
			elif value is float or value is int:
				compare(float(value), float(want), float(parity.tolerance), k)
			else:
				check(false, "missing " + k)
	var parent := Node3D.new()
	root.add_child(parent)
	var world_env := WorldEnvironment.new()
	world_env.environment = Environment.new()
	parent.add_child(world_env)
	var key := DirectionalLight3D.new()
	parent.add_child(key)
	key.light_energy = 1.05
	key.light_color = Color(0.8, 0.7, 0.6)
	key.rotation_degrees = Vector3(-50, -35, 0)
	key.shadow_enabled = true
	key.directional_shadow_max_distance = 90.0
	var original: Environment = world_env.environment
	var original_sky := Sky.new()
	var original_sky_material := ProceduralSkyMaterial.new()
	original_sky_material.sky_top_color = Color(0.36, 0.56, 0.86)
	original_sky.sky_material = original_sky_material
	original.sky = original_sky
	original.background_mode = Environment.BG_SKY
	var old_sky_color: Color = original_sky_material.sky_top_color
	original.fog_enabled = true
	original.fog_density = 0.0016
	original.ambient_light_energy = 0.45
	original.tonemap_exposure = 0.8
	var old_transform: Transform3D = key.global_transform
	var old_color: Color = key.light_color
	var adapter = Adapter.new()
	check(not adapter.begin(world_env, key, {}), "default off")
	check(not adapter.begin(world_env, key, {"wd4": true, "m38": true, "adapter_verified": true, "rollback_verified": true, "exclusive_owner": true}), "production disabled until native host integration")
	check(world_env.environment == original, "no mutation before admission")
	check(not adapter.begin(world_env, key, {"isolated_preview": true}), "no ownership")
	check(adapter.begin(world_env, key, {"isolated_preview": true, "exclusive_owner": true}), "isolated preview only")
	check(world_env.environment != original, "private environment")
	var s: Dictionary = Sampler.sample(spec, 13.0, "clear", "clear", 0.0, "camp")
	check(adapter.apply_frame(s, "medium"), "apply valid frame")
	var toward: Vector3 = s.sunDirection
	check((-key.global_transform.basis.z).dot(-toward) > 0.9999, "light rays point away from source")
	check(absf(original.fog_density - 0.0016) < 0.000001, "original fog untouched")
	check(absf(original.ambient_light_energy - 0.45) < 0.000001, "original ambient untouched")
	check(not world_env.environment.volumetric_fog_enabled, "no second medium")
	check(adapter.apply_frame(s, "low"), "low profile")
	check(not key.shadow_enabled, "low shadows off")
	adapter.restore()
	check(world_env.environment == original, "original environment identity restored")
	check(key.global_transform.is_equal_approx(old_transform), "original pose restored")
	check(key.light_color.is_equal_approx(old_color), "original color restored")
	check(absf(key.light_energy - 1.05) < 0.000001, "original energy restored")
	check(key.shadow_enabled and absf(key.directional_shadow_max_distance - 90.0) < 0.000001, "shadow settings restored")
	check(adapter.begin(world_env, key, {"isolated_preview": true, "exclusive_owner": true}), "rearm")
	s.erase("sun")
	check(not adapter.apply_frame(s), "invalid sample rejected")
	check(world_env.environment == original and not adapter.effective().active, "invalid sample restores baseline")
	adapter.restore()
	check(adapter.begin(world_env, key, {"isolated_preview": true, "exclusive_owner": true, "static_sky_preview": true}), "sky preview admitted")
	var night: Dictionary = Sampler.sample(spec, 0.0, "clear", "clear", 0.0, "camp")
	check(adapter.apply_frame(night, "medium"), "static sky frame")
	check(world_env.environment.sky != original_sky, "private sky")
	check(world_env.environment.sky.sky_material != original_sky_material, "private sky material")
	check(original_sky_material.sky_top_color.is_equal_approx(old_sky_color), "shared sky untouched")
	var preview_material: ProceduralSkyMaterial = world_env.environment.sky.sky_material as ProceduralSkyMaterial
	var wanted_color: Color = night.skyColor
	check(preview_material.sky_top_color.is_equal_approx(wanted_color.linear_to_srgb()), "night palette")
	check(adapter.effective().static_sky_preview, "actual sky state recorded")
	check(not adapter.apply_frame(night, "medium"), "no continuous static sky updates")
	check(world_env.environment == original and original.sky == original_sky, "restore sky identity")
	check(original_sky_material.sky_top_color.is_equal_approx(old_sky_color), "restore sky color")
	adapter.restore()
	# Continuous mode never changes source at nonzero gain.
	var temporal = KeyTransition.new()
	var state: Dictionary = temporal.step(1.0, 0.0, 0.0)
	var switches: int = 0
	for i in 180:
		var next: Dictionary = temporal.step(0.0, 0.7, 1.0 / 60.0)
		check(absf(float(next.gain) - float(state.gain)) <= 0.020000001, "key gain slew")
		if next.source != state.source:
			switches += 1
			check(float(next.gain) == 0.0 and not next.shadowEligible, "dark handover")
		state = next
	check(switches == 1 and state.source == "moon" and absf(float(state.gain) - 0.7) < 0.000001, "one settled handover")
	check(adapter.begin(world_env, key, {"isolated_preview": true, "exclusive_owner": true}), "continuous preview")
	var noon: Dictionary = Sampler.sample(spec, 13.0, "clear", "clear", 0.0, "camp")
	check(adapter.apply_frame(noon, "medium", 0.0), "continuous first frame")
	var old_gain: float = float(adapter.effective().key_gain)
	var bright_pose: Transform3D = key.global_transform
	var bright_color: Color = key.light_color
	check(adapter.apply_frame(night, "medium", 1.0 / 60.0), "continuous transition frame")
	check(adapter.effective().source == "sun" and absf(float(adapter.effective().key_gain) - old_gain) <= 0.020000001, "adapter does not flip bright key")
	check(key.global_transform.is_equal_approx(bright_pose) and key.light_color.is_equal_approx(bright_color), "retiring source retains pose and color")
	check(not adapter.apply_frame(noon, "medium"), "mixed mode rejected")
	check(world_env.environment == original, "mixed mode restores baseline")
	adapter.restore()
	check(world_env.environment == original and key.global_transform.is_equal_approx(old_transform), "continuous restore")
	# Independent native environment rate and reset checks.
	var adaptation = EnvironmentAdaptation.new()
	var bright: Dictionary = {"exposureGain": pow(2.0, -0.65), "sky": 1.0, "extinction": 0.001,
		"skyColor": Color(0.7, 0.8, 0.9), "horizonColor": Color(0.8, 0.8, 0.8)}
	var dark: Dictionary = {"exposureGain": pow(2.0, 0.65), "sky": 0.18, "extinction": 0.02,
		"skyColor": Color(0.1, 0.2, 0.3), "horizonColor": Color(0.1, 0.1, 0.2)}
	var adapted: Dictionary = adaptation.step(bright, 0.0)
	compare(float(adapted.exposureEV), -0.65, 0.000001, "initial exposure")
	for i in 60:
		adapted = adaptation.step(dark, 1.0 / 60.0)
	compare(float(adapted.exposureEV), -0.2, 0.000001, "one second EV ramp")
	adaptation.reset()
	adapted = adaptation.step(bright, 0.0)
	adapted = adaptation.step(dark, 100.0)
	compare(float(adapted.exposureEV), -0.605, 0.000001, "suspension cap")
	check(adaptation.step({}, 0.1).is_empty(), "reject missing adaptation sample")
	check(adapter.begin(world_env, key, {"isolated_preview": true, "exclusive_owner": true}), "environment continuous preview")
	check(adapter.apply_frame(noon, "medium", 0.0), "environment first")
	var old_ev: float = float(adapter.effective().environment_ev)
	check(adapter.apply_frame(night, "medium", 1.0 / 60.0), "environment second")
	check(absf(float(adapter.effective().environment_ev) - old_ev) <= 0.00750001, "native exposure rise bounded")
	adapter.restore()
	check(world_env.environment == original and not adapter.effective().active, "environment rollback")
	parent.queue_free()
	print(JSON.stringify({"suite": "M37 native parity and restore", "checks": checks, "failures": failures, "max_error": max_error, "scope": "headless state only, no visual or Metal proof"}))
	quit(1 if failures > 0 else 0)

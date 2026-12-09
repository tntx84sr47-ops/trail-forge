# M3.7 native candidate — copy into res://scripts/ only after WORLD review.
# Pure port of cinematic-lighting.mjs. No engine scene changes.
extends RefCounted

static func _smooth(x: float) -> float:
	x = clampf(x, 0.0, 1.0)
	return x * x * (3.0 - 2.0 * x)

static func _mix(a: float, b: float, t: float) -> float:
	return a if t <= 0.0 else (b if t >= 1.0 else lerpf(a, b, t))

static func _color(a: String, b: String, t: float) -> Color:
	return Color.from_string(a, Color.BLACK).srgb_to_linear().lerp(Color.from_string(b, Color.BLACK).srgb_to_linear(), t)

static func _direction(hour: float, moon: bool = false) -> Vector3:
	var phase: float = (fposmod(hour + (12.0 if moon else 0.0), 24.0) - 6.0) * PI / 13.0
	var altitude: float = maxf(deg_to_rad(3.0), sin(phase) * deg_to_rad(57.0))
	var azimuth: float = deg_to_rad(90.0 + 180.0 * clampf(phase / PI, 0.0, 1.0))
	return Vector3(sin(azimuth) * cos(altitude), sin(altitude), -cos(azimuth) * cos(altitude)).normalized()

static func sample(spec: Dictionary, hour: float, weather: String, next_weather: String, weather_mix: float, zone: String) -> Dictionary:
	var h: float = fposmod(hour if is_finite(hour) else 13.0, 24.0)
	var keys: Array = spec["keys"]
	var index: int = keys.size()
	for i in keys.size():
		if float(keys[i]["hour"]) > h:
			index = i
			break
	var a: Dictionary = keys[index - 1]
	var b: Dictionary = keys[index % keys.size()]
	var end_hour: float = float(b["hour"]) + (24.0 if index == keys.size() else 0.0)
	var t: float = _smooth((h - float(a["hour"])) / (end_hour - float(a["hour"])))
	var w0: Dictionary = spec["weather"].get(weather, spec["weather"]["clear"])
	var w1: Dictionary = spec["weather"].get(next_weather, w0)
	var wt: float = _smooth(weather_mix if is_finite(weather_mix) else 0.0)
	var w: Dictionary = {}
	for k in ["sun", "moon", "sky", "ev", "extinctionAdd", "tintMix"]:
		w[k] = _mix(float(w0[k]), float(w1[k]), wt)
	var z: Dictionary = spec["zones"].get(zone, spec["zones"]["camp"])
	var day: float = _smooth(h - 5.5) * _smooth(19.5 - h)
	var limit: float = float(spec["limits"]["maxExposureEV"])
	var ev: float = clampf(_mix(float(a["exposureEV"]), float(b["exposureEV"]), t) + float(w["ev"]) + float(z["ev"]), -limit, limit)
	var out: Dictionary = {
		"hour": h,
		"sun": _mix(float(a["sun"]), float(b["sun"]), t) * float(w["sun"]) * day,
		"moon": _mix(float(a["moon"]), float(b["moon"]), t) * float(w["moon"]) * (1.0 - day),
		"sky": maxf(float(spec["limits"]["minSky"]), _mix(float(a["sky"]), float(b["sky"]), t) * float(w["sky"]) * float(z["ambient"])),
		"exposureEV": ev,
		"exposureGain": pow(2.0, ev),
		"extinction": clampf((_mix(float(a["fogExtinction"]), float(b["fogExtinction"]), t) + float(w["extinctionAdd"])) * float(z["fog"]), 0.0, float(spec["limits"]["maxFogExtinction"])),
		"sunDirection": _direction(h),
		"moonDirection": _direction(h, true)
	}
	var tint: Color = _color(str(w0["tint"]), str(w1["tint"]), wt)
	for k in ["sunColor", "moonColor", "skyColor", "groundColor", "horizonColor"]:
		out[k] = _color(str(a[k]), str(b[k]), t).lerp(tint, float(w["tintMix"]))
	return out

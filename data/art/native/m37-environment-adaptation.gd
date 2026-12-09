# Staged native port of environment-adaptation.mjs. No render pass or GPU readback.
extends RefCounted
var state: Dictionary = {}

func reset() -> void:
	state.clear()

func _color_valid(v: Variant) -> bool:
	return v is Color and is_finite(v.r) and is_finite(v.g) and is_finite(v.b) and minf(v.r, minf(v.g, v.b)) >= 0.0 and maxf(v.r, maxf(v.g, v.b)) <= 1.0

func _color_approach(a: Color, b: Color, delta: float) -> Color:
	return Color(move_toward(a.r, b.r, delta), move_toward(a.g, b.g, delta), move_toward(a.b, b.b, delta))

func step(target: Dictionary, dt: float) -> Dictionary:
	if not is_finite(dt) or dt < 0.0:
		return {}
	for k in ["exposureGain", "sky", "extinction"]:
		var v: Variant = target.get(k)
		if not (v is float or v is int) or not is_finite(float(v)):
			return {}
	if float(target.exposureGain) <= 0.0 or float(target.sky) < 0.18 or float(target.extinction) < 0.0:
		return {}
	if not _color_valid(target.get("skyColor")) or not _color_valid(target.get("horizonColor")):
		return {}
	var t: Dictionary = {"ev": clampf(log(float(target.exposureGain)) / log(2.0), -0.65, 0.65),
		"ambientEV": log(clampf(float(target.sky), 0.18, 2.0)) / log(2.0),
		"extinction": clampf(float(target.extinction), 0.0, 0.02),
		"skyColor": target.skyColor, "horizonColor": target.horizonColor}
	var d: float = minf(dt, 0.1)
	if state.is_empty():
		state = t
	else:
		state.ev = move_toward(float(state.ev), float(t.ev), d * (0.45 if t.ev > state.ev else 1.5))
		state.ambientEV = move_toward(float(state.ambientEV), float(t.ambientEV), d * (0.8 if t.ambientEV > state.ambientEV else 1.2))
		state.extinction = move_toward(float(state.extinction), float(t.extinction), d * 0.006)
		state.skyColor = _color_approach(state.skyColor, t.skyColor, d * 0.45)
		state.horizonColor = _color_approach(state.horizonColor, t.horizonColor, d * 0.45)
	return {"exposureEV": state.ev, "exposureGain": pow(2.0, float(state.ev)),
		"sky": pow(2.0, float(state.ambientEV)), "extinction": state.extinction,
		"skyColor": state.skyColor, "horizonColor": state.horizonColor}

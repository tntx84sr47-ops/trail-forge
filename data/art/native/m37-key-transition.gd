# Staged native candidate. Mirrors single-key-transition.mjs; not engine-tested.
extends RefCounted

var source: String = "none"
var gain: float = 0.0
var initialized: bool = false

func reset() -> void:
	source = "none"
	gain = 0.0
	initialized = false

func step(sun: float, moon: float, dt: float) -> Dictionary:
	if not is_finite(sun) or not is_finite(moon) or not is_finite(dt) or sun < 0.0 or moon < 0.0 or dt < 0.0:
		return {}
	var target: String = "none" if maxf(sun, moon) < 0.025 else ("sun" if sun >= moon else "moon")
	if target != "none" and source == "sun" and sun >= 0.025 and moon < sun + 0.12:
		target = "sun"
	if target != "none" and source == "moon" and moon >= 0.025 and sun < moon + 0.12:
		target = "moon"
	var desired: float = 0.0 if target == "none" else (sun if target == "sun" else moon)
	if not initialized:
		initialized = true
		source = target
		gain = desired
	else:
		var delta: float = 1.2 * minf(dt, 0.1)
		if target != source:
			gain = move_toward(gain, 0.0, delta)
			if gain <= 0.0000000001:
				gain = 0.0
				source = target
		else:
			gain = move_toward(gain, desired, delta)
	return {"source": source, "gain": gain, "shadowEligible": source != "none" and gain >= 0.025, "retiring": target != source}

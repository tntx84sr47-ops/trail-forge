# Staged diagnostic helper for WORLD's existing WD recorder. Godot 4.5+.
# Read at loading/route boundaries, NOT a new per-frame telemetry service.
# Counters are engine-wide; zero counts do not prove compilation completion or absence of hitches.
extends RefCounted

const COUNTERS = {
	"canvas": Performance.PIPELINE_COMPILATIONS_CANVAS,
	"mesh": Performance.PIPELINE_COMPILATIONS_MESH,
	"surface": Performance.PIPELINE_COMPILATIONS_SURFACE,
	"draw": Performance.PIPELINE_COMPILATIONS_DRAW,
	"specialization": Performance.PIPELINE_COMPILATIONS_SPECIALIZATION
}

static func snapshot(epoch: String) -> Dictionary:
	var method: String = RenderingServer.get_current_rendering_method()
	var driver: String = RenderingServer.get_current_rendering_driver_name()
	if epoch.is_empty() or DisplayServer.get_name() == "headless" or method not in ["mobile", "forward_plus"]:
		return {"valid": false, "reason": "unsupported-context"}
	var counts: Dictionary = {}
	for name in COUNTERS:
		var value: float = Performance.get_monitor(COUNTERS[name])
		if not is_finite(value) or value < 0.0 or value != floor(value):
			return {"valid": false, "reason": "invalid-monitor:" + name}
		counts[name] = int(value)
	return {"valid": true, "epoch": epoch, "method": method, "driver": driver,
		"ticks_usec": Time.get_ticks_usec(), "counts": counts}

static func delta(before: Dictionary, after: Dictionary) -> Dictionary:
	if before.get("valid", false) != true or after.get("valid", false) != true:
		return {"valid": false, "reason": "missing-snapshot"}
	for k in ["epoch", "method", "driver"]:
		if before.get(k) != after.get(k):
			return {"valid": false, "reason": "scope-changed"}
	if int(after.get("ticks_usec", -1)) <= int(before.get("ticks_usec", -1)):
		return {"valid": false, "reason": "nonmonotonic-time"}
	var counts: Dictionary = {}
	for name in COUNTERS:
		var a: Variant = before.get("counts", {}).get(name)
		var b: Variant = after.get("counts", {}).get(name)
		if not a is int or not b is int or a < 0 or b < a:
			return {"valid": false, "reason": "counter-reset-or-invalid:" + name}
		counts[name] = b - a
	return {"valid": true, "epoch": after.epoch, "method": after.method, "driver": after.driver,
		"elapsed_usec": int(after.ticks_usec) - int(before.ticks_usec), "counts": counts,
		"draw_or_surface_observed": counts.draw > 0 or counts.surface > 0,
		"note": "Counters only; correlate with frame-time trace. Not a readiness receipt."}

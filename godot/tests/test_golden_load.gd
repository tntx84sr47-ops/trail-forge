## WORLD M1d: the Godot client loads the Golden Scene window (data/golden-v2-s42, off-centre: meta.origin) and its
## ground at the bench spots matches the exported grid lookup (gy, scripts/golden-export.mts) within 1 cm — a wrong
## origin offset would read another part of the grid.
## Run: godot --headless --path godot --script res://tests/test_golden_load.gd
extends SceneTree


func _init() -> void:
	var w := TfWorld.new()
	if not w.load_world("res://data/golden-v2-s42"):
		print(JSON.stringify({"golden_load": false}))
		quit(1)
		return
	var bad := 0
	var spots: Array = w.meta.bench.spots
	for s in spots:
		var got := w.height_at(float(s.px), float(s.pz))
		if absf(got - float(s.gy)) > 0.01:
			bad += 1
			print("MISMATCH %s: ground %.3f want %.3f" % [str(s.name), got, float(s.gy)])
	var names := []
	for s in spots:
		names.append(str(s.name))
	var ok_names: bool = names == ["golden-camp", "golden-river", "golden-market"]
	var has_stable := false
	for b in w.meta.buildings:
		if str(b.type) == "stable":
			has_stable = true
	print(JSON.stringify({"golden_load": true, "origin": [w.ox, w.oz], "n": w.n, "spots": names, "mismatches": bad, "stable": has_stable}))
	w.free()
	quit(0 if bad == 0 and ok_names and has_stable else 1)

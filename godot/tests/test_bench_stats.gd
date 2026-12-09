## WORLD M1a: TfBench.frame_stats must give the same answers as frameStats in shared/world/bench-contract.ts
## (both pinned by tests/wd-frame-stats.json). Run: godot --headless --path godot --script res://tests/test_bench_stats.gd
extends SceneTree


func _init() -> void:
	var fx: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tests/wd-frame-stats.json"))
	var bad := 0
	for c in fx.cases:
		var ms := PackedFloat64Array()
		for x in c.ms:
			ms.append(float(x))
		var got := TfBench.frame_stats(ms)
		for k in c.expect:
			if absf(float(got[k]) - float(c.expect[k])) > 1e-9:
				bad += 1
				print("MISMATCH %s: got %s want %s (n=%d)" % [k, str(got[k]), str(c.expect[k]), ms.size()])
	print(JSON.stringify({"bench_stats_cases": fx.cases.size(), "mismatches": bad}))
	quit(1 if bad > 0 else 0)

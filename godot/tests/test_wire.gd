## WORLD W-B2 headless test: TfNet applies wire frames exactly as docs/WIRE.md §4 / server/world/wire.ts applyWire —
## every del first, then every set; "" replaces the state; array indices are keys; a missing parent is skipped.
## Run: godot --headless --path godot --script res://tests/test_wire.gd   (exit 0 = pass)
extends SceneTree

var fails := 0


func check(ok: bool, what: String) -> void:
	print(("PASS " if ok else "FAIL ") + what)
	if not ok:
		fails += 1


func _initialize() -> void:
	var n := TfNet.new()
	n.state = {"animals": [{"x": 1.0}, {"x": 2.0}, {"x": 3.0}], "drops": {"5": {"q": 1}, "6": {"q": 2}}, "combat": {"mobs": [{"hp": 10}]}}
	n._apply_frame({"del": ["drops/5", "animals/2"], "set": [["animals/0/x", 12.4], ["combat/mobs/0/hp", 7], ["drops/7", {"q": 3}], ["nope/deep/x", 1]]})
	check(n.state.animals.size() == 2 and is_equal_approx(float(n.state.animals[0].x), 12.4), "set inside an array element, del of the last element shortens it")
	check(not n.state.drops.has("5") and n.state.drops.has("6") and n.state.drops["7"].q == 3, "del then set on a dictionary")
	check(int(n.state.combat.mobs[0].hp) == 7, "nested array / dictionary path")
	check(not n.state.has("nope"), "a path whose parent does not exist creates nothing")
	n._apply_frame({"set": [["", {"fresh": true}]]})
	check(n.state.has("fresh") and not n.state.has("animals"), "empty path replaces the whole state")
	n.free()
	print("RESULT %s" % ("PASS" if fails == 0 else "FAIL %d" % fails))
	quit(0 if fails == 0 else 1)

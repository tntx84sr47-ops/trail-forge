## WORLD W-B1 headless test (no GPU): loads the exported world, checks the hero stands on the game's ground, walks it
## at a lonely tree trunk and at a finished house, and checks Jolt stops it (same radii as the web / server sweep).
## Run: godot --headless --path godot --script res://tests/test_walk.gd   (exit 0 = pass)
extends SceneTree

var fails := 0


func check(ok: bool, what: String) -> void:
	print(("PASS " if ok else "FAIL ") + what)
	if not ok:
		fails += 1


func _initialize() -> void:
	var main: Node3D = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await process_frame
	var w: TfWorld = main.world
	var h: TfHero = main.hero
	h.scripted = true
	check(w != null and w.n > 0, "world loaded (%d² heights, %d trees, %d deco, %d rocks, %d buildings)" % [w.n, w.meta.trees.size(), w.meta.deco.size(), w.meta.rocks.size(), w.meta.buildings.size()])
	# settle on the ground at spawn
	for i in 30:
		await physics_frame
	var p := h.global_position
	check(absf(p.y - w.height_at(p.x, p.z)) < 0.25 and h.is_on_floor(), "hero on the game's ground at spawn (dy %.3f m)" % (p.y - w.height_at(p.x, p.z)))
	# lonely tree: no other trunk or rock within 4 m, no building within 8 m
	var all := []
	for t in w.meta.trees:
		all.append(Vector2(t[0], t[1]))
	for t in w.meta.deco:
		all.append(Vector2(t[0], t[1]))
	var lonely := Vector2.INF
	for t in all:
		var ok := true
		for o in all:
			if o != t and o.distance_to(t) < 4.0:
				ok = false
				break
		for b in w.meta.buildings:
			if Vector2(b.x, b.z).distance_to(t) < 8.0:
				ok = false
		for r in w.meta.rocks:
			if Vector2(r[0], r[1]).distance_to(t) < 4.0:
				ok = false
		if ok and absf(w.height_at(t.x, t.y - 6.0) - w.height_at(t.x, t.y)) < 1.5:
			lonely = t
			break
	check(lonely != Vector2.INF, "found a lonely tree")
	var min_d := await walk_at(h, w, lonely, 6.0)
	check(min_d > 0.6, "stopped at the trunk, never through it (closest %.2f m, trunk 0.32 + body 0.35)" % min_d)
	# a finished house
	var house := {}
	for b in w.meta.buildings:
		if b.type == "house":
			house = b
			break
	var hc := Vector2(house.x, house.z)
	var min_h := await walk_at(h, w, hc, 8.0)
	check(min_h > 2.3 + 0.3, "stopped at the house wall (closest %.2f m to the centre, footprint 2.3 m)" % min_h)
	# open ground: walks ~3.8 m/s
	h.global_position = Vector3(lonely.x + 3.0, w.height_at(lonely.x + 3.0, lonely.y - 12.0) + 0.05, lonely.y - 12.0)
	h.yaw = PI
	for i in 10:
		await physics_frame
	var s := h.global_position
	h.wish = Vector2(0, 1)
	for i in 60:
		await physics_frame
	h.wish = Vector2.ZERO
	var walked := Vector2(h.global_position.x - s.x, h.global_position.z - s.z).length()
	check(walked > 3.0 and walked < 4.6, "open ground: 1 s of forward walks %.2f m (game walk 3.8 m/s)" % walked)
	print("RESULT %s" % ("PASS" if fails == 0 else "FAIL %d" % fails))
	quit(0 if fails == 0 else 1)


## Places the hero `dist` m from target (on the side the camera looks from), walks forward 4 s; returns the closest distance.
func walk_at(h: TfHero, w: TfWorld, target: Vector2, dist: float) -> float:
	h.yaw = 0.0
	await physics_frame
	var fwd := -h.arm.global_basis.z
	var f := Vector2(fwd.x, fwd.z).normalized()
	var start := target - f * dist
	h.global_position = Vector3(start.x, w.height_at(start.x, start.y) + 0.05, start.y)
	h.velocity = Vector3.ZERO
	for i in 10:
		await physics_frame
	var min_d := INF
	h.wish = Vector2(0, 1)
	for i in 240:
		await physics_frame
		min_d = minf(min_d, Vector2(h.global_position.x, h.global_position.z).distance_to(target))
	h.wish = Vector2.ZERO
	return min_d

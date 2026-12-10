# Actual pinned TfWorld.build() host; explicit refs recorded at three creation sites.
# Only disposable instrumentation in CI; no production WORLD hook or GPU approval.
extends SceneTree
const Swap = preload("combined_review_swap.gd")
const DIGEST = "4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5"
var checks: int = 0
var failures: Array[String] = []
var cases: Array[Dictionary] = []
var package_dir: String
var source: Dictionary
var shader: Shader

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func _init() -> void:
	call_deferred("run")

func snapshot(w: TfWorld) -> Array[Dictionary]:
	var rows: Array[Dictionary] = []
	for node in w.get_children():
		var row: Dictionary = {"node": node, "id": node.get_instance_id()}
		if node is Node3D:
			row["transform"] = node.transform
			row["visible"] = node.visible
		if node is StaticBody3D:
			row["layer"] = node.collision_layer
			row["mask"] = node.collision_mask
			var shapes: Array[Dictionary] = []
			for child in node.get_children():
				if child is CollisionShape3D:
					shapes.append({"node": child, "shape": child.shape, "disabled": child.disabled, "transform": child.transform})
			row["shapes"] = shapes
		rows.append(row)
	return rows

func invariant(w: TfWorld, rows: Array[Dictionary], t: bool, wet: bool, label: String) -> void:
	for row in rows:
		var node: Variant = row.node
		var alive: bool = is_instance_valid(node)
		check(alive, label + " baseline node alive")
		if not alive:
			continue
		check(node.get_parent() == w and node.get_instance_id() == row.id, label + " baseline identity")
		if node is Node3D:
			check(node.transform == row.transform, label + " baseline transform")
			var replaced: bool = node is MeshInstance3D and ((t and w.agent10_terrain_refs.has(node)) or (wet and w.agent10_water_refs.has(node)))
			check(node.visible == (false if replaced else row.visible), label + " baseline visibility")
		if node is StaticBody3D:
			check(node.collision_layer == row.layer and node.collision_mask == row.mask, label + " collision masks")
			for item in row.shapes:
				var col: Variant = item.node
				check(is_instance_valid(col) and col.get_parent() == node and col.shape == item.shape and col.disabled == item.disabled and col.transform == item.transform, label + " collider identity/state")

func ray_samples(w: TfWorld) -> Array[Dictionary]:
	var samples: Array[Dictionary] = []
	var space := w.get_world_3d().direct_space_state
	for spot in w.meta.bench.spots:
		var p := Vector3(float(spot.px), float(spot.gy), float(spot.pz))
		var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 100.0, p - Vector3.UP * 100.0)
		var hit := space.intersect_ray(q)
		samples.append(hit)
	return samples

func same_rays(before: Array[Dictionary], after: Array[Dictionary], label: String) -> void:
	check(before.size() == after.size() and before.size() == 3, label + " 3 rays")
	for i in range(mini(before.size(), after.size())):
		var a: Dictionary = before[i]
		var b: Dictionary = after[i]
		check(not a.is_empty() and not b.is_empty(), label + " ray hit")
		if not a.is_empty() and not b.is_empty():
			check(a.rid == b.rid and a.shape == b.shape and a.position.is_equal_approx(b.position) and a.normal.is_equal_approx(b.normal), label + " same physics contact")

func test_world(use_lod: bool) -> void:
	var label := "lod" if use_lod else "nolod"
	var w := TfWorld.new()
	w.lod = use_lod
	root.add_child(w)
	var loaded: bool = w.load_world("res://data/golden-v2-s42")
	check(loaded, label + " actual golden data")
	if not loaded:
		w.free()
		return
	w.build()
	await physics_frame
	await physics_frame
	var terrain_count: int = w.agent10_terrain_refs.size()
	var water_count: int = w.agent10_water_refs.size()
	check(terrain_count == (75 if use_lod else 25), label + " all terrain LOD refs")
	check(water_count == 4, label + " actual lake and three rivers")
	var rows := snapshot(w)
	var heightfields: int = 0
	var colliders: int = 0
	for row in rows:
		if row.has("shapes"):
			colliders += row.shapes.size()
			for item in row.shapes:
				if item.shape is HeightMapShape3D:
					heightfields += 1
					check(item.shape.map_width == w.n and item.shape.map_depth == w.n and item.shape.map_data == w.heights, label + " original heightfield")
	check(heightfields == 1 and colliders > 1, label + " actual terrain and prop colliders")
	var before := ray_samples(w)
	var s := Swap.new()
	var ok: bool = s.stage_compact(w, w.agent10_terrain_refs, w.agent10_water_refs, package_dir, source, DIGEST, 42, 2700820, shader, true, true)
	check(ok, label + " stage on actual world")
	if ok:
		invariant(w, rows, false, false, label + " staged")
		for mode in [[true, false], [false, true], [true, true], [false, false], [true, true]]:
			var t: bool = mode[0]
			var wet: bool = mode[1]
			check(s.select_static(t, wet), label + " static selection")
			invariant(w, rows, t, wet, label + " selected")
			var preview: Node = w.get_node_or_null("M38CombinedReview")
			check(preview != null and preview.get_child_count() == 42, label + " preview geometry")
			await physics_frame
			await physics_frame
			same_rays(before, ray_samples(w), label + " selected")
		check(not s.set_water_frame(0.0, 0.5, 0.0, 0.5, false), label + " unverified dynamic rejected")
		check(s.restore(), label + " first restore")
		check(w.get_node_or_null("M38CombinedReview") == null, label + " root removed")
		check(w.get_child_count() == rows.size(), label + " exact original children")
		invariant(w, rows, false, false, label + " restored")
		await physics_frame
		await physics_frame
		same_rays(before, ray_samples(w), label + " restored")
	cases.append({"lod": use_lod, "terrain_refs": terrain_count, "water_refs": water_count, "baseline_children": rows.size(), "colliders": colliders, "heightfields": heightfields, "stage": ok})
	w.free()
	await process_frame

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2:
		quit(2)
		return
	package_dir = args[0]
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	if not parsed is Dictionary:
		quit(2)
		return
	source = parsed.source
	shader = Shader.new()
	shader.code = "shader_type spatial; void fragment() { ALBEDO = vec3(0.5); }"
	await test_world(true)
	await test_world(false)
	print("M38_WORLD_HOST_RESULT " + JSON.stringify({"checks": checks, "failures": failures.size(), "examples": failures.slice(0, 30), "cases": cases, "scope": "actual pinned TfWorld build and physics rays with disposable reference hooks; headless, no GPU or production approval"}))
	quit(0 if failures.is_empty() and cases.size() == 2 else 1)

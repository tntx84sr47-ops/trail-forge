extends SceneTree
# G3 isolated native consumer: replay offline planner output on actual MeshInstance3D nodes.
# No runtime planner port, frame pacing or GPU profiling in this test.
var failures := 0
var checks := 0
var catalog := {}
var triangle_cost := {}
var live := {}
var ghosts := {}
var peak_combined := 0
var peak_ghosts := 0
var total_swaps := 0
var total_spawned := 0
var total_removed := 0
var peak_triangles := 0
var stage: Node3D

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures <= 20:
			push_error(label)

func vec(a: Array) -> Vector3:
	return Vector3(float(a[0]), float(a[1]), float(a[2]))

func collect(node: Node, kind: String, names: Dictionary) -> void:
	if node is MeshInstance3D:
		var mesh: Mesh = node.mesh
		var name_key: String = str(node.name)
		check(names.has(name_key), "unexpected node: " + name_key)
		if mesh != null and names.has(name_key):
			var key: String = kind + ":" + str(names[name_key])
			check(not catalog.has(key), "duplicate mesh key " + key)
			catalog[key] = mesh
			var triangles := 0
			for i in mesh.get_surface_count():
				var arrays: Array = mesh.surface_get_arrays(i)
				var index: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
				var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
				triangles += int((index.size() if not index.is_empty() else verts.size()) / 3.0)
			triangle_cost[key] = triangles
	for child in node.get_children():
		collect(child, kind, names)

func load_catalog(spec: Dictionary) -> void:
	for kind in spec:
		var entry: Dictionary = spec[kind]
		var names := {}
		for item in entry.nodes:
			names[item.name] = item.mesh
		var doc := GLTFDocument.new()
		var state := GLTFState.new()
		var err := doc.append_from_file(entry.path, state)
		check(err == OK, "load " + str(entry.path))
		if err != OK:
			continue
		var scene := doc.generate_scene(state)
		check(scene != null, "generate scene")
		if scene != null:
			collect(scene, str(kind), names)
			scene.free()
		for n in entry.names:
			check(catalog.has(str(kind) + ":" + str(n)), "missing catalog mesh")

func apply_frame(frame: Dictionary, anchors: Dictionary) -> void:
	var items: Dictionary = frame.items
	var spawned := 0
	var removed := 0
	var triangles := 0
	for id in live.keys():
		if not items.has(id):
			var old: MeshInstance3D = live[id].node
			old.free()
			live.erase(id)
			removed += 1
	for id in items:
		var lod: int = int(items[id])
		var a: Dictionary = anchors[id]
		var key: String = str(a.kind) + ":" + str(a.meshes[lod])
		if not catalog.has(key):
			check(false, "missing mesh " + key)
			continue
		var basis := Basis(vec(a.basis[0]), vec(a.basis[1]), vec(a.basis[2])).scaled(Vector3.ONE * float(a.scale))
		var pose := Transform3D(basis, vec(a.position))
		var instance: MeshInstance3D
		if not live.has(id):
			instance = MeshInstance3D.new()
			instance.mesh = catalog[key]
			instance.transform = pose
			stage.add_child(instance)
			live[id] = {"node": instance, "lod": lod, "native_id": instance.get_instance_id()}
			spawned += 1
		else:
			instance = live[id].node
			check(instance.get_instance_id() == live[id].native_id, "identity changed")
			check(instance.transform.is_equal_approx(pose), "pose changed")
			if int(live[id].lod) != lod:
				instance.mesh = catalog[key]
				live[id].lod = lod
				total_swaps += 1
		check(instance.mesh == catalog[key], "wrong native mesh")
		check(int(triangle_cost[key]) == int(a.cost[lod]), "mesh triangle mismatch")
		triangles += int(triangle_cost[key])
	check(spawned == int(frame.spawned), "spawn count mismatch")
	check(removed == int(frame.removed), "remove count mismatch")
	check(live.size() == items.size(), "active count mismatch")
	check(triangles == int(frame.triangles) and triangles <= int(frame.cap), "frame triangle budget")
	total_spawned += spawned
	total_removed += removed
	peak_triangles = maxi(peak_triangles, triangles)

func apply_ghosts(frame: Dictionary, anchors: Dictionary) -> void:
	var requested: Dictionary = frame.get("ghosts", {})
	for id in ghosts.keys():
		if not requested.has(id) or ghosts[id].start_ms != requested[id].startMs:
			var old: MeshInstance3D = ghosts[id].node
			old.free()
			ghosts.erase(id)
	var extra := 0
	for id in requested:
		var g: Dictionary = requested[id]
		var a: Dictionary = anchors[id]
		var key: String = str(a.kind) + ":" + str(a.meshes[int(g.from)])
		check(live.has(id) and int(live[id].lod) == int(g.to), "ghost target missing")
		check(float(frame.nowMs) < float(g.endMs), "expired ghost")
		if not catalog.has(key):
			check(false, "ghost mesh missing")
			continue
		if not ghosts.has(id):
			var instance := MeshInstance3D.new()
			instance.mesh = catalog[key]
			var basis := Basis(vec(a.basis[0]), vec(a.basis[1]), vec(a.basis[2])).scaled(Vector3.ONE * float(a.scale))
			instance.transform = Transform3D(basis, vec(a.position))
			stage.add_child(instance)
			ghosts[id] = {"node": instance, "start_ms": g.startMs}
		var instance: MeshInstance3D = ghosts[id].node
		check(instance.mesh == catalog[key], "ghost mesh mismatch")
		if live.has(id):
			check(instance.transform.is_equal_approx(live[id].node.transform), "ghost pose mismatch")
		extra += int(triangle_cost[key])
	check(ghosts.size() == requested.size(), "ghost count")
	check(extra == int(frame.get("extraTriangles", 0)), "ghost triangle count")
	var combined: int = int(frame.triangles) + extra
	check(combined == int(frame.get("totalTriangles", frame.triangles)) and combined <= int(frame.cap), "overlap budget")
	peak_combined = maxi(peak_combined, combined)
	peak_ghosts = maxi(peak_ghosts, ghosts.size())

func _initialize() -> void:
	var trace: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://trace.json"))
	if not trace is Dictionary:
		push_error("trace missing")
		quit(1)
		return
	stage = Node3D.new()
	root.add_child(stage)
	load_catalog(trace.catalog)
	for frame in trace.frames:
		apply_frame(frame, trace.anchors)
		apply_ghosts(frame, trace.anchors)
	check(total_spawned == int(trace.summary.spawned), "total spawn count")
	check(total_removed == int(trace.summary.removed), "total remove count")
	check(total_swaps == int(trace.summary.voluntary) + int(trace.summary.forced), "total swap count")
	print("M35_G3_REPLAY " + JSON.stringify({"frames": trace.frames.size(), "anchors": trace.anchors.size(), "mesh_catalog": catalog.size(), "checks": checks, "failures": failures, "peak_triangles": peak_triangles, "peak_combined": peak_combined, "peak_ghosts": peak_ghosts, "spawned": total_spawned, "removed": total_removed, "swaps": total_swaps, "remaining": live.size()}))
	stage.free()
	quit(0 if failures == 0 else 1)

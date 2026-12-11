# Native execution of existing ART prop composition, not a new exporter or asset.
# Isolated actual WORLD host with current water/terrain and collision; replace only
# exact recorded visual refs. Existing source models remain review candidates.
extends SceneTree
const VIEWPORT := Vector2i(640, 360)
var checks: int = 0
var failures: Array[String] = []
var rows: Array[Dictionary] = []
var output_dir: String
var w: TfWorld
var imported: Node3D
var camera: Camera3D
var legacy: Array[Node3D] = []
var original: Array[bool] = []
var initial_children: int = 0
var collision_ids: Array[int] = []
var collision_shapes: Array[Shape3D] = []
var collision_transforms: Array[Transform3D] = []
var triangles: int = 0
var surfaces: int = 0
var meshes: int = 0
var anchor_counts: Dictionary = {"tree": 0, "rock": 0, "building": 0}
var anchor_max: Dictionary = {"position_m": 0.0, "ground_m": 0.0, "scale": 0.0, "rotation_dot_error": 0.0}

func check(ok: bool, msg: String) -> void:
	checks += 1
	if not ok:
		failures.append(msg)

func _init() -> void:
	call_deferred("run")

func census(node: Node) -> void:
	if node is MeshInstance3D:
		meshes += 1
		var m: Mesh = node.mesh
		check(m != null, "imported mesh exists")
		if m != null:
			for i in range(m.get_surface_count()):
				var a: Array = m.surface_get_arrays(i)
				var count: int = a[Mesh.ARRAY_INDEX].size() if a[Mesh.ARRAY_INDEX] != null else a[Mesh.ARRAY_VERTEX].size()
				check(m.surface_get_primitive_type(i) == Mesh.PRIMITIVE_TRIANGLES and count % 3 == 0, "imported triangles")
				surfaces += 1
				triangles += int(count / 3)
	for child in node.get_children():
		census(child)

# Verify all imported root transforms against the existing exporter roster.
# These are source-relative anchors, not art bounds or live gameplay approval.
func verify_anchors(roster_path: String) -> void:
	var raw: Variant = JSON.parse_string(FileAccess.get_file_as_string(roster_path))
	check(raw is Dictionary and raw.get("instances") is Array, "existing roster shape")
	if not raw is Dictionary or not raw.get("instances") is Array:
		return
	var items: Array = raw["instances"]
	check(items.size() == 327, "roster count")
	var seen: Dictionary = {}
	for item in items:
		var id: String = item.id
		check(not seen.has(id), "unique roster " + id)
		seen[id] = true
		var matches: Array[Node] = imported.find_children(id, "Node3D", true, false)
		check(matches.size() == 1, "exact imported anchor " + id)
		if matches.size() != 1:
			continue
		var node: Node3D = matches[0] as Node3D
		var t: Array = item.translation
		var scale_row: Array = item.scale
		var q: Array = item.rotation
		var p := Vector3(float(t[0]), float(t[1]), float(t[2]))
		var wanted_scale := Vector3(float(scale_row[0]), float(scale_row[1]), float(scale_row[2]))
		var wanted_rotation := Quaternion(float(q[0]), float(q[1]), float(q[2]), float(q[3])).normalized()
		var actual := node.global_transform
		var ep: float = actual.origin.distance_to(p)
		var eg: float = absf(actual.origin.y - w.height_at(actual.origin.x, actual.origin.z))
		var es: float = actual.basis.get_scale().distance_to(wanted_scale)
		var er: float = absf(1.0 - absf(actual.basis.get_rotation_quaternion().dot(wanted_rotation)))
		for pair in [["position_m", ep, 0.001], ["ground_m", eg, 0.01], ["scale", es, 0.001], ["rotation_dot_error", er, 0.00001]]:
			var key: String = pair[0]
			var value: float = pair[1]
			if is_finite(value):
				anchor_max[key] = maxf(float(anchor_max[key]), value)
			check(is_finite(value) and value <= float(pair[2]), id + " " + key + "=" + str(value))
		var group: String = "tree" if str(item.key).begins_with("nature/") else ("rock" if str(item.key).begins_with("rocks/") else "building")
		anchor_counts[group] += 1
	check(anchor_counts == {"tree": 87, "rock": 228, "building": 12}, "all imported source groups")
	for name in ["stable", "hearth", "hearth_fire", "field"]:
		check(imported.find_children(name, "MeshInstance3D", true, false).size() == 1, "exact procedural mesh " + name)
	check(imported.find_children("*", "CollisionObject3D", true, false).is_empty(), "imported visual scene adds no colliders")

func collision_snapshot() -> void:
	collision_ids.clear()
	collision_shapes.clear()
	collision_transforms.clear()
	for child in w.get_children():
		if child is StaticBody3D:
			for col in child.get_children():
				if col is CollisionShape3D:
					collision_ids.append(col.get_instance_id())
					collision_shapes.append(col.shape)
					collision_transforms.append(col.global_transform)

func verify_collision(label: String) -> void:
	var idx: int = 0
	for child in w.get_children():
		if child is StaticBody3D:
			for col in child.get_children():
				if col is CollisionShape3D:
					check(idx < collision_ids.size(), label + " collider index")
					if idx < collision_ids.size():
						check(col.get_instance_id() == collision_ids[idx] and col.shape == collision_shapes[idx] and col.global_transform == collision_transforms[idx] and not col.disabled, label + " collider unchanged")
					idx += 1
	check(idx == collision_ids.size() and idx == 330, label + " collider count")

func shot(label: String) -> Image:
	for i in range(12):
		await process_frame
		await RenderingServer.frame_post_draw
	var im: Image = root.get_texture().get_image()
	check(im != null and not im.is_empty() and im.get_size() == VIEWPORT, label + " image size")
	if im == null or im.is_empty():
		return Image.new()
	im.convert(Image.FORMAT_RGB8)
	check(im.save_png(output_dir.path_join(label + ".png")) == OK, label + " saved")
	return im

func diff(a: Image, b: Image) -> int:
	if a.is_empty() or b.is_empty() or a.get_size() != b.get_size():
		return -1
	var x := a.get_data()
	var y := b.get_data()
	var n: int = 0
	for i in range(0,x.size(),3):
		if x[i] != y[i] or x[i+1] != y[i+1] or x[i+2] != y[i+2]:
			n += 1
	return n

func position_camera(spot: Dictionary, c: Dictionary) -> void:
	var px: float = spot.px
	var pz: float = spot.pz
	var dx: float = sin(float(spot.heading))
	var dz: float = cos(float(spot.heading))
	var gy: float = w.height_at(px,pz)
	check(absf(gy-float(spot.gy)) <= 0.01, "camera ground")
	var ahead: float = float(c.look)
	var ly: float = w.height_at(px+dx*ahead,pz+dz*ahead)
	camera.position = Vector3(px-dx*float(c.back),gy+float(c.up),pz-dz*float(c.back))
	camera.look_at(Vector3(px+dx*ahead,maxf(gy+float(c.lookUp),ly+float(c.lookUp)),pz+dz*ahead),Vector3.UP)

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2:
		quit(2)
		return
	output_dir = args[1]
	var driver: String = RenderingServer.get_current_rendering_driver_name()
	var adapter: String = RenderingServer.get_video_adapter_name()
	check(driver == "opengl3" and adapter.to_lower().contains("llvmpipe"), "software renderer only")
	var ps: PackedScene = load("res://prop-review/golden-props-review.gltf")
	check(ps != null, "existing exported prop scene loaded")
	if ps == null:
		finish()
		return
	imported = ps.instantiate() as Node3D
	check(imported != null, "existing imported scene instantiated")
	if imported == null:
		finish()
		return
	census(imported)
	check(triangles == 358607 and surfaces == 487, "exact existing composition triangle/surface count")
	# Native importer may sanitize names; explicit root name must resolve exactly.
	var terrain_matches: Array[Node] = imported.find_children("GoldenAdaptiveTerrain","MeshInstance3D",true,false)
	check(terrain_matches.size() == 1, "one explicit exported terrain root")
	if terrain_matches.size() != 1:
		imported.free()
		finish()
		return
	var exported_terrain: Node = terrain_matches[0]
	exported_terrain.get_parent().remove_child(exported_terrain)
	exported_terrain.free()
	# No replacement of current terrain/water: only trees/rocks/building visual groups.
	w = TfWorld.new()
	root.add_child(w)
	check(w.load_world("res://data/golden-v2-s42"), "current WORLD export")
	w.build()
	initial_children = w.get_child_count()
	# The source world deliberately skips field r=0, so exactly 14 building
	# visual groups and 3 MultiMeshes exist. Do not count the metadata row as a mesh.
	var buildings_built: int = 0
	for building in w.meta.buildings:
		if float(building.r) > 0.0:
			buildings_built += 1
	check(buildings_built == 14 and w.meta.buildings.size() == 15, "pinned WORLD zero-radius field contract")
	var multimeshes: int = 0
	var building_groups: int = 0
	for visual in w.agent10_prop_visuals:
		if visual is MultiMeshInstance3D:
			multimeshes += 1
		else:
			building_groups += 1
	check(multimeshes == 3 and building_groups == buildings_built and w.agent10_prop_visuals.size() == 17, "explicit 3 MultiMesh and 14 built visual groups")
	legacy.assign(w.agent10_prop_visuals)
	for node in legacy:
		original.append(node.visible)
	collision_snapshot()
	check(collision_ids.size() == 330, "original physics")
	w.add_child(imported)
	verify_anchors(args[0])
	imported.visible = false
	camera = Camera3D.new()
	root.add_child(camera)
	var c: Dictionary = w.meta.bench.contract.camera
	camera.fov = c.fovY
	camera.near = c.near
	camera.far = c.far
	camera.make_current()
	for spot in w.meta.bench.spots:
		var label: String = spot.name
		position_camera(spot,c)
		var pose := camera.global_transform
		var a: Image = await shot(label + "-pilot")
		for node in legacy:
			node.visible = false
		imported.visible = true
		var b: Image = await shot(label + "-props")
		verify_collision(label)
		imported.visible = false
		for i in range(legacy.size()):
			legacy[i].visible = original[i]
		var restored: Image = await shot(label + "-restored")
		var effect: int = diff(a,b)
		var restore: int = diff(a,restored)
		check(effect > 0, label + " visible prop change")
		check(restore == 0, label + " exact deterministic software rollback")
		check(camera.global_transform == pose, label + " unchanged camera")
		verify_collision(label + " restore")
		rows.append({"spot":label,"changed_pixels":effect,"restored_pixels":restore,"camera":str(pose)})
	w.remove_child(imported)
	imported.free()
	check(w.get_child_count() == initial_children, "original child inventory restored")
	w.free()
	camera.free()
	finish()

func finish() -> void:
	print("M38_PROP_NATIVE_RESULT " + JSON.stringify({"checks":checks,"failures":failures.size(),"examples":failures.slice(0,30),"mesh_instances":meshes,"surfaces":surfaces,"triangles":triangles,"anchor_counts":anchor_counts,"anchor_max_error":anchor_max,"rows":rows,"scope":"existing parked prop composition imported into disposable current WORLD software preview; no production, visual, GPU or device acceptance","visualAccepted":false,"deviceAccepted":false}))
	quit(0 if failures.is_empty() and rows.size() == 3 else 1)

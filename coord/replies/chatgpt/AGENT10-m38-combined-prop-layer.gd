# Existing prop composition on top of active M37 lighting and M38 water.
# Temporary capture helper only; no new runtime, renderer, or placement authority.
extends RefCounted
var checks: int = 0
var failures: Array[String] = []
var colliders: Array[Dictionary] = []

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func record_colliders(world: TfWorld) -> void:
	for body in world.get_children():
		if body is StaticBody3D:
			for shape in body.get_children():
				if shape is CollisionShape3D:
					colliders.append({"body":body,"shape":shape,"resource":shape.shape,"transform":shape.global_transform,"disabled":shape.disabled,"layer":body.collision_layer,"mask":body.collision_mask})
	check(colliders.size() == 330, "exact initial collision count")

func verify_colliders(world: TfWorld, label: String) -> void:
	var count: int = 0
	for body in world.get_children():
		if body is StaticBody3D:
			for child in body.get_children():
				if child is CollisionShape3D:
					count += 1
	check(count == colliders.size(), label + " same collision inventory")
	for row in colliders:
		var body: StaticBody3D = row.body
		var shape: CollisionShape3D = row.shape
		check(is_instance_valid(body) and is_instance_valid(shape) and body.get_parent() == world and shape.get_parent() == body and shape.shape == row.resource and shape.global_transform == row.transform and shape.disabled == row.disabled and body.collision_layer == row.layer and body.collision_mask == row.mask, label + " same collider state")

func run(world: TfWorld, cam: Camera3D, adapter: RefCounted, swap: RefCounted, folder: String, frames: int, shot: Callable) -> Dictionary:
	var result: Dictionary = {"scope":"actual combined software preview; not art, GPU, device or production acceptance","visualAccepted":false,"deviceAccepted":false}
	var ps: PackedScene = load("res://prop-review/golden-props-review.gltf")
	check(ps != null, "pinned prop scene")
	if ps == null:
		result.merge({"checks":checks,"failures":failures})
		return result
	var layer: Node3D = ps.instantiate() as Node3D
	check(layer != null, "native prop scene instance")
	if layer == null:
		result.merge({"checks":checks,"failures":failures})
		return result
	var old_terrain := layer.find_children("GoldenAdaptiveTerrain","MeshInstance3D",true,false)
	check(old_terrain.size() == 1, "one old review terrain removed")
	if old_terrain.size() != 1:
		layer.free()
		result.merge({"checks":checks,"failures":failures})
		return result
	old_terrain[0].free()
	check(layer.find_children("*","CollisionObject3D",true,false).is_empty(), "props add no physics")
	var nodes: Array[Node] = layer.find_children("*","MeshInstance3D",true,false)
	check(nodes.size() == 331, "331 prop mesh instances, excluding old terrain")
	var originals: Array[Node3D] = world.agent10_prop_visuals
	var visible_before: Array[bool] = []
	check(originals.size() == 17, "exact existing 17 prop visual groups")
	for node in originals:
		visible_before.append(node.visible)
	var state: Dictionary = swap.get_review_state()
	check(state.terrain and state.water and state.dynamic_water, "M38 dynamic layer already active")
	var light: Dictionary = adapter.effective()
	var pose := cam.global_transform
	var children: int = world.get_child_count()
	record_colliders(world)
	world.add_child(layer)
	for node in originals:
		node.visible = false
	check(await shot.call(folder.path_join("combined-props.png"),frames), "combined M37 M38 props capture")
	verify_colliders(world, "combined")
	check(cam.global_transform == pose and adapter.effective() == light and swap.get_review_state() == state, "camera lighting water remain unchanged")
	world.remove_child(layer)
	layer.free()
	for i in range(originals.size()):
		originals[i].visible = visible_before[i]
	check(world.get_child_count() == children, "exact original child inventory")
	verify_colliders(world, "props restored")
	check(await shot.call(folder.path_join("combined-props-restored.png"),frames), "props rollback capture")
	check(cam.global_transform == pose and adapter.effective() == light and swap.get_review_state() == state, "other layers unchanged after rollback")
	var hashes: Dictionary = {}
	for name in ["combined-props.png","combined-props-restored.png"]:
		var digest: String = FileAccess.get_sha256(folder.path_join(name))
		check(digest.length() == 64, "capture hash " + name)
		hashes[name] = digest
	result.merge({"checks":checks,"failures":failures,"hashes":hashes,"prop_meshes":nodes.size(),"original_colliders":colliders.size()})
	return result

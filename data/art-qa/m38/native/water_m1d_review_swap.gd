# ART staging only. WORLD supplies exact legacy water nodes; no name/mesh heuristics.
# No scene discovery, clock, physics, collision or runtime ownership.
extends RefCounted

const Adapter = preload("water_review_mesh.gd")
var _world: Node3D
var _legacy: Array[MeshInstance3D] = []
var _original_visibility: Array[bool] = []
var _candidate: Array[MeshInstance3D] = []
var _active := false

func stage(world: Node3D, legacy: Array[MeshInstance3D], payload: Dictionary, shader: Shader, provenance_verified: bool) -> bool:
	if not provenance_verified or not _candidate.is_empty() or _active or not is_instance_valid(world) or not world.is_inside_tree() or shader == null:
		return false
	if not world.global_transform.is_equal_approx(Transform3D.IDENTITY) or legacy.is_empty():
		return false
	var seen := {}
	for node in legacy:
		if not is_instance_valid(node) or node.get_parent() != world or seen.has(node.get_instance_id()):
			return false
		seen[node.get_instance_id()] = true
	if payload.get("schema") != 1 or payload.get("reviewOnly") != true or not payload.get("surfaces") is Dictionary:
		return false
	var surfaces: Dictionary = payload["surfaces"]
	var prepared: Array[MeshInstance3D] = []
	for kind in ["lake", "rivers"]:
		if not surfaces.get(kind) is Dictionary:
			_free_prepared(prepared)
			return false
		var mesh := Adapter.make_surface(surfaces[kind])
		var material := Adapter.make_material(shader)
		if mesh == null or material == null:
			_free_prepared(prepared)
			return false
		var node := MeshInstance3D.new()
		node.name = "M38Review_" + kind
		node.mesh = mesh
		node.material_override = material
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.visible = false
		prepared.append(node)
	_world = world
	_legacy.assign(legacy)
	_candidate.assign(prepared)
	for node in _candidate:
		_world.add_child(node)
	return true

# First activate static candidate only. WORLD validates actual viewport and GPU compilation.
func activate_static() -> bool:
	if _active or not is_instance_valid(_world) or _candidate.size() != 2 or _legacy.is_empty():
		return false
	for node in _legacy + _candidate:
		if not is_instance_valid(node) or node.get_parent() != _world:
			return false
	_original_visibility.clear()
	for node in _legacy:
		_original_visibility.append(node.visible)
	for node in _legacy:
		node.visible = false
	for node in _candidate:
		node.visible = true
	_active = true
	return true

# No self-updating clock. Host supplies bounded test parameters only after native verification.
func set_review_frame(time_s: float, wind: float, heading: float, foam: float, native_verified: bool) -> bool:
	if not _active or not native_verified or not is_finite(time_s) or absf(time_s) > 600.0 or not is_finite(wind) or wind < 0.0 or wind > 1.0 or not is_finite(heading) or absf(heading) > TAU or not is_finite(foam) or foam < 0.0 or foam > 1.0:
		return false
	for node in _candidate:
		if not is_instance_valid(node) or not node.material_override is ShaderMaterial:
			return false
	for node in _candidate:
		var mat := node.material_override as ShaderMaterial
		mat.set_shader_parameter("review_time_s", time_s)
		mat.set_shader_parameter("wind_strength", wind)
		mat.set_shader_parameter("wind_heading", heading)
		mat.set_shader_parameter("foam_strength", foam)
		mat.set_shader_parameter("attributes_verified", true)
		mat.set_shader_parameter("review_enabled", true)
	return true

func restore() -> void:
	# Hide candidate first, then restore exact original visibility; never free baseline nodes.
	for node in _candidate:
		if is_instance_valid(node):
			node.visible = false
			node.queue_free()
	if _active:
		for i in range(_legacy.size()):
			if is_instance_valid(_legacy[i]):
				_legacy[i].visible = _original_visibility[i]
	_candidate.clear()
	_legacy.clear()
	_original_visibility.clear()
	_world = null
	_active = false

func _free_prepared(nodes: Array[MeshInstance3D]) -> void:
	for node in nodes:
		node.free()

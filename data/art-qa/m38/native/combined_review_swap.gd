# Host-owned isolated ART preview. No automatic scene search or collision changes.
# Call only on main thread, outside tree notifications. Host retains controller until restore.
extends RefCounted

const MeshBuilder = preload("combined_review_mesh.gd")
const Materials = preload("combined_review_materials.gd")
const Compact = preload("combined_compact_reader.gd")
var _world: Node3D
var _root: Node3D
var _bank: Materials
var _legacy := {"terrain": [], "water": []}
var _candidate := {"terrain": [], "water": []}
var _snapshot := {}
var _selected := {"terrain": false, "water": false}
var _static_water: Dictionary = {}
var _dynamic_active := false
# Lifecycle survives unexpected destruction of the preview root.
var _staged := false

func _live_world() -> bool:
	return is_instance_valid(_world) and _world.is_inside_tree() and _world.global_transform.is_equal_approx(Transform3D.IDENTITY)

func stage(world: Node3D, terrain_legacy: Array[MeshInstance3D], water_legacy: Array[MeshInstance3D], payload: Dictionary, shader: Shader, provenance_verified: bool, terrain_cast_shadow: bool) -> bool:
	return _stage(world, terrain_legacy, water_legacy, payload, shader, provenance_verified, terrain_cast_shadow, null)

# Digest and expected source are independently approved by WORLD/QA, never read from the bundle as trust.
func stage_compact(world: Node3D, terrain_legacy: Array[MeshInstance3D], water_legacy: Array[MeshInstance3D], dir: String, expected_source: Dictionary, manifest_sha256: String, expected_nodes: int, expected_bytes: int, shader: Shader, provenance_verified: bool, terrain_cast_shadow: bool) -> bool:
	if not provenance_verified:
		return false
	var reader := Compact.new()
	if not reader.open_package(dir, expected_source, manifest_sha256, expected_nodes, expected_bytes):
		return false
	var staged := _stage(world, terrain_legacy, water_legacy, reader.descriptor, shader, true, terrain_cast_shadow, reader)
	reader.close()
	return staged

func _stage(world: Node3D, terrain_legacy: Array[MeshInstance3D], water_legacy: Array[MeshInstance3D], payload: Dictionary, shader: Shader, provenance_verified: bool, terrain_cast_shadow: bool, reader: Compact) -> bool:
	if _staged or is_instance_valid(_root) or not provenance_verified or not is_instance_valid(world) or not world.is_inside_tree() or not world.global_transform.is_equal_approx(Transform3D.IDENTITY):
		return false
	if terrain_legacy.is_empty() or water_legacy.is_empty() or world.get_node_or_null("M38CombinedReview") != null:
		return false
	var seen := {}
	for node in terrain_legacy + water_legacy:
		if not is_instance_valid(node) or node.is_queued_for_deletion() or node.get_parent() != world or seen.has(node.get_instance_id()):
			return false
		seen[node.get_instance_id()] = true
	if payload.get("schema") != 1 or payload.get("reviewOnly") != true or payload.get("nativeAcceptance") != false or payload.get("winding") != "Godot clockwise" or payload.get("coordinateSpace") != "world XYZ, Y up; identity MeshInstance transform" or not payload.get("source") is Dictionary:
		return false
	var rows: Variant = payload.get("blocks")
	var definitions: Variant = payload.get("materials")
	var stats: Variant = payload.get("stats")
	if not rows is Array or not definitions is Array or not stats is Dictionary:
		return false
	if rows.size() < 3 or rows.size() > 200 or stats.get("nodes") != rows.size() or stats.get("triangles") != 82594:
		return false
	var bank := Materials.new()
	if not bank.stage(definitions, shader):
		return false
	var root := Node3D.new()
	root.name = "M38CombinedReview"
	root.visible = false
	var candidates := {"terrain": [], "water": []}
	var names := {}
	var static_water := {}
	var totals := {"terrain": 0, "lake": 0, "rivers": 0}
	for i in range(rows.size()):
		var raw: Variant = reader.next_block() if reader != null else rows[i]
		if not raw is Dictionary or raw.is_empty():
			root.free()
			return false
		var row: Dictionary = raw
		var kind: Variant = row.get("kind")
		var name_value: Variant = row.get("name")
		var mat_id: Variant = row.get("material")
		if not totals.has(kind) or not name_value is String or name_value.is_empty() or names.has(name_value) or (typeof(mat_id) != TYPE_INT and typeof(mat_id) != TYPE_FLOAT) or not is_finite(float(mat_id)) or float(mat_id) != floorf(float(mat_id)):
			root.free()
			return false
		var material := bank.static_for(kind, int(mat_id))
		var mesh := MeshBuilder.make_surface(row)
		if material == null or mesh == null:
			root.free()
			return false
		var node := MeshInstance3D.new()
		node.name = "M38_" + name_value
		node.mesh = mesh
		node.material_override = material
		if kind != "terrain":
			static_water[node.get_instance_id()] = material
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if kind == "terrain" and terrain_cast_shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.visible = false
		root.add_child(node)
		candidates["terrain" if kind == "terrain" else "water"].append(node)
		names[name_value] = true
		totals[kind] += int(row["indices"].size() / 3)
	if totals != {"terrain": 63792, "lake": 9505, "rivers": 9297} or (reader != null and not reader.finish()):
		root.free()
		return false
	_world = world
	_root = root
	_bank = bank
	_legacy = {"terrain": terrain_legacy.duplicate(), "water": water_legacy.duplicate()}
	_candidate = candidates
	_static_water = static_water
	_dynamic_active = false
	_snapshot.clear()
	_selected = {"terrain": false, "water": false}
	_staged = true
	world.add_child(root)
	if not _group_valid("terrain") or not _group_valid("water"):
		restore()
		return false
	root.visible = true
	return true

func _group_valid(group: String) -> bool:
	if not _staged or not _live_world() or not is_instance_valid(_root) or _root.is_queued_for_deletion() or _root.get_parent() != _world or not _root.global_transform.is_equal_approx(Transform3D.IDENTITY) or not _candidate.has(group):
		return false
	for node in _legacy[group]:
		if not is_instance_valid(node) or node.is_queued_for_deletion() or node.get_parent() != _world:
			return false
	for node in _candidate[group]:
		if not is_instance_valid(node) or node.is_queued_for_deletion() or node.get_parent() != _root or not node.transform.is_equal_approx(Transform3D.IDENTITY):
			return false
	return true

# A broken staged scene must fall back to original visuals, not leave them hidden.
func select_static(terrain: bool, water: bool) -> bool:
	if not _group_valid("terrain") or not _group_valid("water"):
		if _staged:
			restore()
		return false
	if not disable_dynamic_water():
		restore()
		return false
	var wanted := {"terrain": terrain, "water": water}
	for group in ["terrain", "water"]:
		if wanted[group] and not _selected[group]:
			var values: Array[bool] = []
			for node in _legacy[group]:
				values.append(node.visible)
			_snapshot[group] = values
	for group in ["terrain", "water"]:
		if wanted[group] == _selected[group]:
			continue
		if wanted[group]:
			for node in _legacy[group]:
				node.visible = false
			for node in _candidate[group]:
				node.visible = true
		else:
			for node in _candidate[group]:
				node.visible = false
			for i in range(_legacy[group].size()):
				_legacy[group][i].visible = _snapshot[group][i]
			_snapshot.erase(group)
		_selected[group] = wanted[group]
	return true

# WORLD/M3.7 supply a single frozen or advancing frame sample. No autonomous clock.
# Invalid/revoked approval fails back to the original static candidate materials.
func set_water_frame(time_s: float, wind: float, heading: float, foam: float, native_verified: bool) -> bool:
	if _staged and (not _group_valid("terrain") or not _group_valid("water")):
		restore()
		return false
	if not native_verified or not _selected["water"] or not is_instance_valid(_bank) or not _bank.frame_values_valid(time_s, wind, heading, foam) or (not _dynamic_active and not _bank.interface_valid()):
		disable_dynamic_water()
		return false
	var shared := _bank.dynamic_water()
	if shared == null:
		disable_dynamic_water()
		return false
	# Validate every node before publishing a frame; no partially updated set.
	for node in _candidate["water"]:
		var original: Variant = _static_water.get(node.get_instance_id())
		if not original is StandardMaterial3D or node.material_override != (shared if _dynamic_active else original):
			disable_dynamic_water()
			return false
	_bank.apply_frame(time_s, wind, heading, foam)
	if not _dynamic_active:
		for node in _candidate["water"]:
			node.material_override = shared
		_dynamic_active = true
	return true

# Restore every surviving water block even after a damaged preview node.
func disable_dynamic_water() -> bool:
	var complete := true
	if is_instance_valid(_bank):
		_bank.disable_dynamic()
	for node in _candidate["water"]:
		if not is_instance_valid(node):
			complete = false
			continue
		var original: Variant = _static_water.get(node.get_instance_id())
		if not original is StandardMaterial3D:
			complete = false
			continue
		if node.material_override != original:
			node.material_override = original
	_dynamic_active = false
	return complete

func get_review_state() -> Dictionary:
	return {"staged": _staged, "root_valid": is_instance_valid(_root), "terrain": _selected["terrain"], "water": _selected["water"], "dynamic_water": _dynamic_active, "terrain_blocks": _candidate["terrain"].size(), "water_blocks": _candidate["water"].size()}

func restore() -> bool:
	if not _staged:
		return true
	var complete := disable_dynamic_water()
	if is_instance_valid(_root):
		_root.visible = false
		if _root.get_parent() != _world or _root.is_queued_for_deletion():
			complete = false
	else:
		complete = false
	# Candidate nodes belong to this controller even if a host moved them.
	# Hide every surviving candidate before restoring original visibility.
	for group in ["terrain", "water"]:
		for candidate in _candidate[group]:
			if not is_instance_valid(candidate):
				complete = false
				continue
			candidate.visible = false
			if not is_instance_valid(_root) or candidate.get_parent() != _root:
				complete = false
				candidate.queue_free()
	for group in ["terrain", "water"]:
		if _selected[group]:
			for i in range(_legacy[group].size()):
				var node: Variant = _legacy[group][i]
				if is_instance_valid(node):
					node.visible = _snapshot[group][i]
					if node.get_parent() != _world or node.is_queued_for_deletion():
						complete = false
				else:
					complete = false
	if is_instance_valid(_root):
		var parent := _root.get_parent()
		if parent != null:
			parent.remove_child(_root)
		_root.queue_free()
	if is_instance_valid(_bank):
		_bank.reset()
	_staged = false
	_world = null
	_root = null
	_bank = null
	_legacy = {"terrain": [], "water": []}
	_candidate = {"terrain": [], "water": []}
	_static_water.clear()
	_dynamic_active = false
	_snapshot.clear()
	_selected = {"terrain": false, "water": false}
	return complete

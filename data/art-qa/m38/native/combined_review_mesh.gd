# ART staging only. Reuse existing water channel mapping. Main-thread host calls.
extends RefCounted

const Water = preload("water_review_mesh.gd")

static func _numbers(values: Variant, count: int) -> bool:
	if not values is Array or values.size() != count:
		return false
	for v in values:
		if (typeof(v) != TYPE_FLOAT and typeof(v) != TYPE_INT) or not is_finite(float(v)) or absf(float(v)) > 3.4028234663852886e38:
			return false
	return true

static func valid_row(row: Dictionary) -> bool:
	var p: Variant = row.get("positions")
	var idx: Variant = row.get("indices")
	if not p is Array or not idx is Array or p.size() < 9 or p.size() % 3 != 0 or idx.size() < 3 or idx.size() % 3 != 0:
		return false
	var count := int(p.size() / 3)
	if count > 100000 or idx.size() > 600000:
		return false
	for key in ["positions", "normals", "colors"]:
		if not _numbers(row.get(key), count * 3):
			return false
	if not _numbers(row.get("uv"), count * 2) or not _numbers(idx, idx.size()):
		return false
	if not _numbers(row.get("min"), 3) or not _numbers(row.get("max"), 3):
		return false
	var kind: Variant = row.get("kind")
	if kind not in ["terrain", "lake", "rivers"]:
		return false
	if kind != "terrain":
		if not _numbers(row.get("depth"), count) or not _numbers(row.get("flow"), count * 2) or not _numbers(row.get("uv2"), count * 2) or not _numbers(row.get("masks"), count * 4):
			return false
		for i in range(count):
			var depth := float(row["depth"][i])
			var flow := Vector2(row["flow"][i*2], row["flow"][i*2+1])
			if not flow.is_finite() or not is_finite(flow.length()) or depth < 0.0 or absf(float(row["uv2"][i*2]) - depth) > 0.00001 or absf(float(row["uv2"][i*2+1]) - flow.length()) > 0.00001:
				return false
	for i in range(count):
		var normal := Vector3(row["normals"][i*3], row["normals"][i*3+1], row["normals"][i*3+2])
		if not normal.is_finite() or absf(normal.length()-1.0) > 0.00002 or normal.y <= 0.0:
			return false
		for k in range(3):
			var color := float(row["colors"][i*3+k])
			if color < 0.0 or color > 1.0:
				return false
	for v in idx:
		if float(v) != floorf(float(v)) or v < 0 or v >= count:
			return false
	for i in range(0, idx.size(), 3):
		var a := int(idx[i]) * 3
		var b := int(idx[i+1]) * 3
		var c := int(idx[i+2]) * 3
		var ux := float(p[b]) - float(p[a])
		var uz := float(p[b+2]) - float(p[a+2])
		var vx := float(p[c]) - float(p[a])
		var vz := float(p[c+2]) - float(p[a+2])
		if uz * vx - ux * vz >= 0.0:
			return false
	return true

static func make_surface(row: Dictionary) -> ArrayMesh:
	if not valid_row(row):
		return null
	var mesh: ArrayMesh
	if row["kind"] != "terrain":
		mesh = Water.make_surface(row)
	else:
		var count := int(row["positions"].size() / 3)
		var positions := PackedVector3Array()
		var normals := PackedVector3Array()
		var colors := PackedColorArray()
		var uv := PackedVector2Array()
		var indices := PackedInt32Array()
		positions.resize(count)
		normals.resize(count)
		colors.resize(count)
		uv.resize(count)
		indices.resize(row["indices"].size())
		for i in range(count):
			positions[i] = Vector3(row["positions"][i*3], row["positions"][i*3+1], row["positions"][i*3+2])
			normals[i] = Vector3(row["normals"][i*3], row["normals"][i*3+1], row["normals"][i*3+2])
			colors[i] = Color(row["colors"][i*3], row["colors"][i*3+1], row["colors"][i*3+2], 1.0)
			uv[i] = Vector2(row["uv"][i*2], row["uv"][i*2+1])
		for i in range(indices.size()):
			indices[i] = int(row["indices"][i])
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = positions
		arrays[Mesh.ARRAY_NORMAL] = normals
		arrays[Mesh.ARRAY_COLOR] = colors
		arrays[Mesh.ARRAY_TEX_UV] = uv
		arrays[Mesh.ARRAY_INDEX] = indices
		mesh = ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	if mesh == null or mesh.get_surface_count() != 1:
		return null
	var lo := Vector3(row["min"][0], row["min"][1], row["min"][2])
	var hi := Vector3(row["max"][0], row["max"][1], row["max"][2])
	var bounds := mesh.get_aabb()
	if not bounds.position.is_equal_approx(lo) or not bounds.end.is_equal_approx(hi):
		return null
	return mesh

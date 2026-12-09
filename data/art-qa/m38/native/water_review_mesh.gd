# Isolated review adapter. No runtime registration or live water authority.
extends RefCounted

static func make_surface(row: Dictionary) -> ArrayMesh:
	var p: Array = row.get("positions", [])
	var n: Array = row.get("normals", [])
	var c: Array = row.get("colors", [])
	var uv: Array = row.get("uv", [])
	var uv2: Array = row.get("uv2", [])
	var mask: Array = row.get("masks", [])
	var idx: Array = row.get("indices", [])
	if p.is_empty() or p.size() % 3 != 0 or idx.is_empty() or idx.size() % 3 != 0:
		return null
	var count: int = p.size() / 3
	if n.size() != p.size() or c.size() != p.size() or uv.size() != count * 2 or uv2.size() != count * 2 or mask.size() != count * 4:
		return null
	var vertices := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var tex := PackedVector2Array()
	var data := PackedVector2Array()
	var custom := PackedByteArray()
	var indices := PackedInt32Array()
	for i in range(count):
		var v := Vector3(p[i*3], p[i*3+1], p[i*3+2])
		var normal := Vector3(n[i*3], n[i*3+1], n[i*3+2])
		var col := Vector3(c[i*3], c[i*3+1], c[i*3+2])
		var t := Vector2(uv[i*2], uv[i*2+1])
		var d := Vector2(uv2[i*2], uv2[i*2+1])
		if not v.is_finite() or not normal.is_finite() or not col.is_finite() or not t.is_finite() or not d.is_finite():
			return null
		if absf(normal.length()-1.0) > 0.00001 or normal.y <= 0.0 or d.x < 0.0 or d.y < 0.0:
			return null
		if col.x < 0.0 or col.y < 0.0 or col.z < 0.0 or col.x > 1.0 or col.y > 1.0 or col.z > 1.0:
			return null
		vertices.append(v)
		normals.append(normal)
		colors.append(Color(col.x,col.y,col.z,1.0))
		tex.append(t)
		data.append(d)
		for k in range(4):
			var value: float = mask[i*4+k]
			if not is_finite(value) or value != floorf(value) or value < 0.0 or value > 255.0 or (k >= 2 and value != 0.0):
				return null
			custom.append(int(value))
	for value in idx:
		var j: float = value
		if not is_finite(j) or j != floorf(j) or j < 0.0 or j >= count:
			return null
		indices.append(int(j))
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_TEX_UV] = tex
	arrays[Mesh.ARRAY_TEX_UV2] = data
	arrays[Mesh.ARRAY_CUSTOM0] = custom
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays, [], {}, Mesh.ARRAY_CUSTOM_RGBA8_UNORM << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	if mesh.get_surface_count() != 1:
		return null
	return mesh

# Host must verify pinned payload and actual rendering backend before enabling.
static func make_material(shader: Shader) -> ShaderMaterial:
	if shader == null:
		return null
	var material := ShaderMaterial.new()
	material.shader = shader
	material.set_shader_parameter("review_enabled", false)
	material.set_shader_parameter("attributes_verified", false)
	return material

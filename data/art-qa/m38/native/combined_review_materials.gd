# Explicit review material bank. No independent lighting or time authority.
extends RefCounted

const Water = preload("water_review_mesh.gd")
var _static: Array[StandardMaterial3D] = []
var _dynamic: ShaderMaterial

func stage(definitions: Array, shader: Shader) -> bool:
	if not _static.is_empty() or definitions.size() != 3 or shader == null:
		return false
	var made: Array[StandardMaterial3D] = []
	var expected_names := ["relief", "lake_static_water_review", "rivers_static_water_review"]
	for i in range(definitions.size()):
		var raw: Variant = definitions[i]
		if not raw is Dictionary:
			return false
		var d: Dictionary = raw
		var p: Variant = d.get("pbrMetallicRoughness")
		if d.get("name") != expected_names[i] or not p is Dictionary:
			return false
		# The known package is opaque, white vertex-colour PBR, no texture bindings.
		if d.get("doubleSided", false) != false or d.get("alphaMode", "OPAQUE") != "OPAQUE" or d.has("extensions") or d.has("normalTexture") or d.has("occlusionTexture") or d.has("emissiveTexture") or p.has("baseColorTexture") or p.has("metallicRoughnessTexture"):
			return false
		var base: Variant = p.get("baseColorFactor")
		if not base is Array or base.size() != 4:
			return false
		for channel in base:
			if channel != 1.0:
				return false
		var rough: Variant = p.get("roughnessFactor")
		if (typeof(rough) != TYPE_FLOAT and typeof(rough) != TYPE_INT) or absf(float(rough) - (0.95 if i == 0 else 0.22)) > 0.000001 or p.get("metallicFactor") != 0.0:
			return false
		var mat := StandardMaterial3D.new()
		mat.resource_name = str(d["name"])
		mat.albedo_color = Color.WHITE
		mat.vertex_color_use_as_albedo = true
		# Input glTF vertex colors are linear. Native color readback/render is a required gate.
		mat.vertex_color_is_srgb = false
		mat.metallic = 0.0
		mat.roughness = float(rough)
		mat.cull_mode = BaseMaterial3D.CULL_BACK
		made.append(mat)
	var dyn := Water.make_material(shader)
	if dyn == null:
		return false
	_static.assign(made)
	_dynamic = dyn
	return true

func static_for(kind: String, material_id: int) -> StandardMaterial3D:
	var expected := ["terrain", "lake", "rivers"].find(kind)
	if expected < 0 or material_id != expected or _static.size() != 3:
		return null
	return _static[expected]

func dynamic_water() -> ShaderMaterial:
	return _dynamic

func reset() -> void:
	if _dynamic != null:
		_dynamic.set_shader_parameter("review_enabled", false)
		_dynamic.set_shader_parameter("attributes_verified", false)
	_static.clear()
	_dynamic = null

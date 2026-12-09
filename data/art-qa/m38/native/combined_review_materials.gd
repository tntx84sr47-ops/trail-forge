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

# Shader interface is checked only after the host reports actual native channel/GPU verification.
func frame_values_valid(time_s: float, wind: float, heading: float, foam: float) -> bool:
	return _dynamic != null and _dynamic.shader != null and is_finite(time_s) and absf(time_s) <= 600.0 and is_finite(wind) and wind >= 0.0 and wind <= 1.0 and is_finite(heading) and absf(heading) <= TAU and is_finite(foam) and foam >= 0.0 and foam <= 1.0

func interface_valid() -> bool:
	if _dynamic == null or _dynamic.shader == null:
		return false
	var required := {"review_enabled": TYPE_BOOL, "attributes_verified": TYPE_BOOL, "review_time_s": TYPE_FLOAT, "wind_strength": TYPE_FLOAT, "wind_heading": TYPE_FLOAT, "foam_strength": TYPE_FLOAT}
	for uniform in _dynamic.shader.get_shader_uniform_list():
		var key: Variant = uniform.get("name")
		if required.has(key) and uniform.get("type") == required[key]:
			required.erase(key)
	return required.is_empty()

# All water blocks share exactly this material. No per-block clock or transform.
func apply_frame(time_s: float, wind: float, heading: float, foam: float) -> void:
	_dynamic.set_shader_parameter("review_time_s", time_s)
	_dynamic.set_shader_parameter("wind_strength", wind)
	_dynamic.set_shader_parameter("wind_heading", heading)
	_dynamic.set_shader_parameter("foam_strength", foam)
	_dynamic.set_shader_parameter("attributes_verified", true)
	_dynamic.set_shader_parameter("review_enabled", true)

func disable_dynamic() -> void:
	if _dynamic != null:
		_dynamic.set_shader_parameter("review_enabled", false)
		_dynamic.set_shader_parameter("attributes_verified", false)
		_dynamic.set_shader_parameter("foam_strength", 0.0)

func reset() -> void:
	disable_dynamic()
	_static.clear()
	_dynamic = null

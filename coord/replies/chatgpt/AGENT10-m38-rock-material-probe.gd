# Review-only material experiment using existing web rockMaterial recipe.
# No production material system and no claim of exact Three/Godot parity.
extends RefCounted
var checks: int = 0
var failures: Array[String] = []

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func changed(a: Image, b: Image) -> int:
	if a.is_empty() or b.is_empty() or a.get_size() != b.get_size():
		return -1
	var x := a.get_data()
	var y := b.get_data()
	var n: int = 0
	for i in range(0,x.size(),3):
		if x[i] != y[i] or x[i+1] != y[i+1] or x[i+2] != y[i+2]:
			n += 1
	return n

func run(layer: Node3D, label: String, baseline: Image, shot: Callable) -> Dictionary:
	var result: Dictionary = {"scope":"one-category software diagnostic of existing web rock recipe; approximate cross-engine material mapping, not art or production acceptance","visualAccepted":false,"deviceAccepted":false}
	var diffuse: Texture2D = load("res://prop-review/rock_diff.jpg")
	var normal: Texture2D = load("res://prop-review/rock_nor.jpg")
	check(diffuse != null and normal != null, "exact existing texture resources")
	var rows: Array[Dictionary] = []
	var variants: Dictionary = {}
	for i in range(228):
		var anchor: Array[Node] = layer.find_children("rock_"+str(i),"Node3D",true,false)
		check(anchor.size()==1,"exact rock anchor "+str(i))
		if anchor.size()!=1:
			continue
		var found: Array[Node] = anchor[0].find_children("*","MeshInstance3D",true,false)
		if anchor[0] is MeshInstance3D:
			found.push_front(anchor[0])
		check(found.size()==1,"one mesh per rock "+str(i))
		if found.size()!=1:
			continue
		var node: MeshInstance3D = found[0] as MeshInstance3D
		var m: Mesh = node.mesh
		check(m!=null and m.get_surface_count()==1,"one rock surface "+str(i))
		if m==null or m.get_surface_count()!=1:
			continue
		var arr: Array = m.surface_get_arrays(0)
		check(arr[Mesh.ARRAY_TEX_UV] is PackedVector2Array and arr[Mesh.ARRAY_TEX_UV].size()==arr[Mesh.ARRAY_VERTEX].size(),"actual imported UV "+str(i))
		check(arr[Mesh.ARRAY_COLOR] is PackedColorArray and arr[Mesh.ARRAY_COLOR].size()==arr[Mesh.ARRAY_VERTEX].size(),"actual imported vertex color "+str(i))
		var active: Material = node.get_active_material(0)
		check(active is StandardMaterial3D,"existing rock material "+str(i))
		if not active is StandardMaterial3D:
			continue
		var base: StandardMaterial3D = active as StandardMaterial3D
		check(base.vertex_color_use_as_albedo,"existing vertex-color use "+str(i))
		var id: int = base.get_instance_id()
		if not variants.has(id):
			var maps: StandardMaterial3D = base.duplicate() as StandardMaterial3D
			maps.albedo_texture = diffuse
			maps.normal_enabled = true
			maps.normal_texture = normal
			maps.texture_repeat = true
			maps.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
			var recipe: StandardMaterial3D = maps.duplicate() as StandardMaterial3D
			# Three Color values are linear; Godot albedo color is authored as sRGB.
			# Conversion is a diagnostic mapping, not a certified engine equivalence.
			recipe.albedo_color = Color(0.78,0.93,1.12,1.0).linear_to_srgb()
			recipe.roughness = 0.95
			recipe.metallic = 0.02
			variants[id] = {"maps":maps,"recipe":recipe}
		rows.append({"node":node,"mesh":m,"transform":node.global_transform,"override":node.get_surface_override_material(0),"active":active,"id":id})
	check(rows.size()==228,"all 228 rock surfaces")
	if not failures.is_empty():
		result.merge({"checks":checks,"failures":failures})
		return result
	for row in rows:
		row.node.set_surface_override_material(0,variants[row.id].maps)
	var maps_frame: Image = await shot.call(label+"-rock-maps")
	for row in rows:
		row.node.set_surface_override_material(0,variants[row.id].recipe)
	var recipe_frame: Image = await shot.call(label+"-rock-recipe")
	for row in rows:
		row.node.set_surface_override_material(0,row.override)
		check(row.node.mesh==row.mesh and row.node.global_transform==row.transform and row.node.get_active_material(0)==row.active,"original geometry, transform and material restored")
	var restored: Image = await shot.call(label+"-rock-material-restored")
	var maps_diff: int = changed(baseline,maps_frame)
	var recipe_diff: int = changed(baseline,recipe_frame)
	var restore_diff: int = changed(baseline,restored)
	check(maps_diff>=0 and recipe_diff>=0,"valid matched frames")
	check(restore_diff==0,"exact material rollback")
	result.merge({"checks":checks,"failures":failures,"rock_count":rows.size(),"material_variants":variants.size(),"maps_changed":maps_diff,"recipe_changed":recipe_diff,"restore_changed":restore_diff})
	return result

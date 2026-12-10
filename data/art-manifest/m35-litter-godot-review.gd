extends SceneTree
# G2 isolated GLTFDocument smoke test. No gameplay scene or renderer capture.
var failures := 0
var results: Array = []

func check(ok: bool, label: String) -> void:
	if not ok:
		failures += 1
		push_error(label)

func inspect_node(node: Node, row: Dictionary) -> void:
	if node is MeshInstance3D:
		var mesh: Mesh = node.mesh
		check(mesh != null, "missing mesh")
		if mesh != null:
			row.meshes += 1
			for i in mesh.get_surface_count():
				row.surfaces += 1
				var arrays: Array = mesh.surface_get_arrays(i)
				var index: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
				var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
				var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
				var uv: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
				var tangent: PackedFloat32Array = arrays[Mesh.ARRAY_TANGENT]
				var count: int = index.size() if not index.is_empty() else verts.size()
				row.triangles += int(count / 3.0)
				check(count % 3 == 0 and verts.size() > 0, "invalid triangle count")
				check(normals.size() == verts.size(), "normal attribute")
				check(uv.size() == verts.size(), "UV attribute")
				check(tangent.size() == 4 * verts.size(), "tangent attribute")
				var mat: Material = mesh.surface_get_material(i)
				check(mat is BaseMaterial3D, "PBR material missing")
				if mat is BaseMaterial3D:
					check(mat.albedo_texture != null, "albedo missing")
					check(mat.normal_enabled and mat.normal_texture != null, "normal texture missing")
					check(mat.roughness_texture != null and mat.metallic_texture != null, "ORM roughness/metallic missing")
					check(mat.ao_enabled and mat.ao_texture != null, "ORM AO missing")
					check(mat.roughness_texture_channel == BaseMaterial3D.TEXTURE_CHANNEL_GREEN, "roughness channel")
					check(mat.metallic_texture_channel == BaseMaterial3D.TEXTURE_CHANNEL_BLUE, "metallic channel")
					check(mat.ao_texture_channel == BaseMaterial3D.TEXTURE_CHANNEL_RED, "AO channel")
					row.pbr_surfaces += 1
	for child in node.get_children():
		inspect_node(child, row)

func _initialize() -> void:
	var expected: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://expected.json"))
	if not expected is Array:
		push_error("expected.json missing")
		quit(1)
		return
	for item in expected:
		var doc := GLTFDocument.new()
		var state := GLTFState.new()
		var err := doc.append_from_file(item.path, state)
		check(err == OK, "glTF load: " + item.path + " " + str(err))
		if err != OK:
			continue
		var scene := doc.generate_scene(state)
		check(scene != null, "scene generation: " + item.path)
		if scene == null:
			continue
		var row := {"path": item.path, "meshes": 0, "surfaces": 0, "triangles": 0, "pbr_surfaces": 0}
		inspect_node(scene, row)
		for key in ["meshes", "surfaces", "triangles"]:
			check(row[key] == item[key], item.path + " " + key + " actual=" + str(row[key]) + " expected=" + str(item[key]))
		results.append(row)
		scene.free()
	print("M35_G2_RESULT " + JSON.stringify({"failures": failures, "results": results}))
	quit(0 if failures == 0 else 1)

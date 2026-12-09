# Native readback preflight for the existing ART material; not a capture or Metal test.
# Run in an isolated WORLD review worktree with this script and adjacent native files.
extends SceneTree

const Adapter = preload("water_review_mesh.gd")
const TIERS := ["mobile", "balanced", "high"]
var checks := 0
var failures: Array[String] = []

func check(condition: bool, message: String) -> void:
	checks += 1
	if not condition:
		failures.append(message)

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1 or not FileAccess.file_exists(args[0]):
		printerr("Usage: --script water_native_preflight.gd -- <verified-payload.json>")
		quit(2)
		return
	var raw: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	if not raw is Dictionary:
		printerr("Invalid payload JSON")
		quit(2)
		return
	var payload: Dictionary = raw
	if payload.get("schema") != 1 or payload.get("reviewOnly") != true or not payload.get("surfaces") is Dictionary or not payload.get("source") is Dictionary:
		printerr("Expected staged payload with source provenance")
		quit(2)
		return
	var surfaces: Dictionary = payload["surfaces"]
	var vertices := 0
	var triangles := 0
	for kind in ["lake", "rivers"]:
		if not surfaces.get(kind) is Dictionary:
			check(false, kind + " missing")
			continue
		var row: Dictionary = surfaces[kind]
		var mesh := Adapter.make_surface(row)
		check(mesh != null, kind + " ArrayMesh creation")
		if mesh == null:
			continue
		var arrays := mesh.surface_get_arrays(0)
		var p: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var n: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
		var uv2: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV2]
		var mask: PackedByteArray = arrays[Mesh.ARRAY_CUSTOM0]
		var idx: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
		var count: int = int(row["positions"].size() / 3)
		var layout_ok := p.size() == count and n.size() == count and uv2.size() == count and mask.size() == count * 4 and idx.size() == row["indices"].size()
		check(layout_ok, kind + " channel lengths")
		if not layout_ok:
			continue
		var format := mesh.surface_get_format(0)
		check(((format >> Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) & Mesh.ARRAY_FORMAT_CUSTOM_MASK) == Mesh.ARRAY_CUSTOM_RGBA8_UNORM, kind + " RGBA8 format")
		for i in range(count):
			var ep := Vector3(row["positions"][i*3], row["positions"][i*3+1], row["positions"][i*3+2])
			var en := Vector3(row["normals"][i*3], row["normals"][i*3+1], row["normals"][i*3+2])
			var ed := Vector2(row["uv2"][i*2], row["uv2"][i*2+1])
			check(p[i].distance_to(ep) <= 0.0001, kind + " position " + str(i))
			# RenderingServer may pack normals; allow small quantization, not a different direction.
			check(n[i].dot(en) >= 0.9999, kind + " normal " + str(i))
			check(uv2[i].distance_to(ed) <= 0.0001, kind + " UV2 " + str(i))
			for k in range(4):
				check(mask[i*4+k] == int(row["masks"][i*4+k]), kind + " mask byte " + str(i*4+k))
		for i in range(idx.size()):
			check(idx[i] == int(row["indices"][i]), kind + " index " + str(i))
		vertices += count
		triangles += int(idx.size() / 3)
		var instance := MeshInstance3D.new()
		instance.mesh = mesh
		var baseline := StandardMaterial3D.new()
		instance.material_override = baseline
		for tier in TIERS:
			var shader := load(get_script().resource_path.get_base_dir().path_join("water_" + tier + ".gdshader")) as Shader
			check(shader != null, tier + " resource load (not GPU compilation)")
			if shader == null:
				continue
			var candidate := Adapter.make_material(shader)
			check(candidate != null, tier + " material")
			if candidate == null:
				continue
			check(candidate.get_shader_parameter("review_enabled") == false, tier + " disabled gate")
			check(candidate.get_shader_parameter("attributes_verified") == false, tier + " disabled attribute gate")
			instance.material_override = candidate
			check(instance.material_override == candidate, tier + " candidate assignment")
			instance.material_override = baseline
			check(instance.material_override == baseline, tier + " baseline restore")
		instance.free()
	# This preflight is deliberately not attached to a render viewport.
	print(JSON.stringify({"status": "PASS" if failures.is_empty() else "FAIL", "scope": "ArrayMesh CPU readback and material assignment only; no GPU compile or native capture", "version": Engine.get_version_info().get("string"), "rendering_method": RenderingServer.get_current_rendering_method(), "checks": checks, "vertices": vertices, "triangles": triangles, "failures": failures}))
	quit(0 if failures.is_empty() else 1)

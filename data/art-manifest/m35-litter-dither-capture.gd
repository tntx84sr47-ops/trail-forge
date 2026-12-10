extends SceneTree
# G3C actual rendered diagnostic; deliberately excludes shadows, gameplay and native Apple acceptance.
var shaders := {}
var failures := 0
var rows: Array = []
var board: Image
const WIDTH := 640
const HEIGHT := 480

func check(ok: bool, label: String) -> void:
	if not ok:
		failures += 1
		push_error(label)

func collect(node: Node, meshes: Dictionary) -> void:
	if node is MeshInstance3D and node.mesh != null:
		meshes[str(node.name)] = node.mesh
	for child in node.get_children():
		collect(child, meshes)

func load_meshes(path: String) -> Dictionary:
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	var meshes := {}
	if doc.append_from_file(path, state) != OK:
		check(false, "load " + path)
		return meshes
	var scene := doc.generate_scene(state)
	if scene == null:
		check(false, "generate " + path)
		return meshes
	collect(scene, meshes)
	scene.free()
	return meshes

func transition_mesh(mesh: Mesh, incoming: bool, stage: Node3D) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.mesh = mesh
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for i in mesh.get_surface_count():
		var base := mesh.surface_get_material(i) as BaseMaterial3D
		if base == null:
			check(false, "non-PBR source material")
			continue
		var shader: Shader = shaders["double" if base.cull_mode == BaseMaterial3D.CULL_DISABLED else "single"]
		var mat := ShaderMaterial.new()
		mat.shader = shader
		mat.set_shader_parameter("base_map", base.albedo_texture)
		mat.set_shader_parameter("normal_map", base.normal_texture)
		mat.set_shader_parameter("orm_map", base.roughness_texture)
		mat.set_shader_parameter("base_tint", base.albedo_color)
		mat.set_shader_parameter("normal_strength", base.normal_scale)
		mat.set_shader_parameter("rough_factor", base.roughness)
		mat.set_shader_parameter("metal_factor", base.metallic)
		mat.set_shader_parameter("incoming", incoming)
		instance.set_surface_override_material(i, mat)
	stage.add_child(instance)
	return instance

func set_progress(instance: MeshInstance3D, t: float) -> void:
	for i in instance.mesh.get_surface_count():
		var mat := instance.get_surface_override_material(i) as ShaderMaterial
		if mat != null:
			mat.set_shader_parameter("progress", t)

func frame() -> Image:
	for i in 2:
		await process_frame
		await RenderingServer.frame_post_draw
	var im := root.get_texture().get_image()
	im.convert(Image.FORMAT_RGBA8)
	return im

func compare(a: Image, b: Image, background: Image) -> Dictionary:
	var x := a.get_data()
	var y := b.get_data()
	var bg := background.get_data()
	var sum := 0.0
	var changed := 0
	var union_pixels := 0
	for i in range(0, x.size(), 4):
		var d: int = absi(int(x[i]) - int(y[i])) + absi(int(x[i+1]) - int(y[i+1])) + absi(int(x[i+2]) - int(y[i+2]))
		var da: int = absi(int(x[i]) - int(bg[i])) + absi(int(x[i+1]) - int(bg[i+1])) + absi(int(x[i+2]) - int(bg[i+2]))
		var db: int = absi(int(y[i]) - int(bg[i])) + absi(int(y[i+1]) - int(bg[i+1])) + absi(int(y[i+2]) - int(bg[i+2]))
		if maxi(da, db) > 12:
			union_pixels += 1
			sum += d / 765.0
			if d > 12:
				changed += 1
	return {"mae": sum / maxf(1.0, union_pixels), "changed": changed, "union": union_pixels, "sum": sum}

func study(spec: Dictionary, row: int, out: String) -> void:
	var meshes := load_meshes(spec.path)
	if not meshes.has(spec.near) or not meshes.has(spec.far):
		check(false, "LOD mesh missing " + str(meshes.keys()))
		return
	var stage := Node3D.new()
	root.add_child(stage)
	var near_mesh: Mesh = meshes[spec.near]
	var far_mesh: Mesh = meshes[spec.far]
	var near_node := transition_mesh(near_mesh, false, stage)
	var far_node := transition_mesh(far_mesh, true, stage)
	var identical := transition_mesh(near_mesh, true, stage)
	identical.hide()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.19, 0.21, 0.23)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.92, 0.95, 1.0)
	env.ambient_light_energy = 0.75
	var we := WorldEnvironment.new()
	we.environment = env
	stage.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -38, 0)
	sun.light_energy = 0.8
	sun.shadow_enabled = false
	stage.add_child(sun)
	var aabb := near_mesh.get_aabb().merge(far_mesh.get_aabb())
	var center := aabb.get_center()
	var size := maxf(aabb.size.length(), 0.01)
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = size * 1.25
	camera.near = 0.001
	camera.far = 100.0
	stage.add_child(camera)
	camera.position = center + Vector3(0.35, 0.8, 1.25).normalized() * maxf(1.0, size * 4.0)
	camera.look_at(center)
	camera.make_current()
	near_node.hide()
	far_node.hide()
	var background := await frame()
	near_node.show()
	set_progress(near_node, 0.0)
	var start := await frame()
	var identical_max := 0.0
	identical.show()
	for t in [0.125, 0.5, 0.875]:
		set_progress(near_node, t)
		set_progress(identical, t)
		var same := await frame()
		var d := compare(start, same, background)
		identical_max = maxf(identical_max, d.mae)
	identical.hide()
	far_node.show()
	var last: Image = start
	var max_step := 0.0
	var max_step_sum := 0.0
	var steps: Array = []
	var end: Image
	for i in 9:
		var t := i / 8.0
		set_progress(near_node, t)
		set_progress(far_node, t)
		var im := await frame()
		if i % 2 == 0:
			board.blit_rect(im, Rect2i(0, 0, WIDTH, HEIGHT), Vector2i((i / 2) * WIDTH, row * HEIGHT))
		if i > 0:
			var d := compare(last, im, background)
			steps.append(d)
			max_step = maxf(max_step, d.mae)
			max_step_sum = maxf(max_step_sum, d.sum)
		if i == 8:
			end = im
		last = im
	var hard := compare(start, end, background)
	check(hard.union > 1000 and hard.sum > 1.0, "nonempty distinct LOD render " + spec.name)
	check(identical_max < 0.002, "complementary same mesh coverage " + spec.name)
	near_node.hide()
	set_progress(far_node, 1.0)
	var solo := await frame()
	var end_error := compare(end, solo, background)
	check(end_error.mae < 0.002, "endpoint equivalence " + spec.name)
	var result := {"name": spec.name, "hard": hard, "max_step": max_step, "max_step_sum": max_step_sum, "identical_mae": identical_max, "end_mae": end_error.mae, "steps": steps}
	rows.append(result)
	print("M35_DITHER_STUDY " + JSON.stringify(result))
	stage.free()
	await process_frame

func _initialize() -> void:
	call_deferred("run_studies")

func run_studies() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1:
		quit(1)
		return
	var out := args[0]
	DirAccess.make_dir_recursive_absolute(out)
	root.size = Vector2i(WIDTH, HEIGHT)
	var source := FileAccess.get_file_as_string("res://lod-dither.gdshader")
	if source.is_empty():
		quit(1)
		return
	var single := Shader.new()
	single.code = source
	var double_sided := Shader.new()
	double_sided.code = source.replace("cull_back", "cull_disabled")
	shaders = {"single": single, "double": double_sided}
	board = Image.create(WIDTH * 5, HEIGHT * 4, false, Image.FORMAT_RGBA8)
	var specs := [
		{"name":"leaf", "path":"res://assets/m35-decayed-leaf-kit/leaves.gltf", "near":"curled-lod0", "far":"curled-lod2"},
		{"name":"stone", "path":"res://assets/m35-sculpted-stone-kit/stones.gltf", "near":"fractured-lod0", "far":"fractured-lod2"},
		{"name":"twig", "path":"res://assets/m35-collared-twig-kit/twigs.gltf", "near":"broken-lod0", "far":"broken-lod2"},
		{"name":"needle", "path":"res://assets/m35-litter-micro-needle-kit/needles.gltf", "near":"dry-lod0", "far":"dry-lod2"}
	]
	for i in specs.size():
		await study(specs[i], i, out)
	check(board.save_png(out.path_join("lod-transition-board.png")) == OK, "save board")
	var report := {"failures": failures, "rows": rows, "renderer": RenderingServer.get_video_adapter_name(), "size": [WIDTH, HEIGHT], "phase_samples": 9, "shadows": false}
	var file := FileAccess.open(out.path_join("lod-transition-metrics.json"), FileAccess.WRITE)
	if file == null:
		quit(1)
		return
	file.store_string(JSON.stringify(report, "  "))
	file.close()
	print("M35_DITHER_RESULT " + JSON.stringify(report))
	quit(0 if failures == 0 and rows.size() == 4 else 1)

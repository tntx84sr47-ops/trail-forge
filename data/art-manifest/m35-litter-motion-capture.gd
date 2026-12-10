extends SceneTree
# G3C actual rendered diagnostic; deliberately excludes shadows, gameplay and native Apple acceptance.
var shaders := {}
var failures := 0
var rows: Array = []
var board: Image
var moving_rows: Array = []
var shadow_rows: Array = []
const WIDTH := 480
const HEIGHT := 360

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

# Track camera motion at a fixed transition phase, with matched endpoint captures.
# Excess temporal error: absolute difference in RGB frame deltas versus a 50:50
# endpoint delta reference. Diagnostic proxy, not optical flow or perception.
func temporal_error(a: Image, b: Image, n0: Image, n1: Image, f0: Image, f1: Image) -> float:
	var aa := a.get_data()
	var bb := b.get_data()
	var nn0 := n0.get_data()
	var nn1 := n1.get_data()
	var ff0 := f0.get_data()
	var ff1 := f1.get_data()
	var sum := 0.0
	for i in range(0, aa.size(), 4):
		for k in 3:
			var j := i + k
			var actual := float(bb[j]) - float(aa[j])
			var target := 0.5 * (float(nn1[j]) - float(nn0[j]) + float(ff1[j]) - float(ff0[j]))
			sum += absf(actual - target) / 765.0
	return sum

func moving_study(spec: Dictionary, row: int) -> void:
	var meshes := load_meshes(spec.path)
	if not meshes.has(spec.near) or not meshes.has(spec.far):
		check(false, "mesh missing")
		return
	var stage := Node3D.new()
	root.add_child(stage)
	var near_mesh: Mesh = meshes[spec.near]
	var far_mesh: Mesh = meshes[spec.far]
	var near_node := transition_mesh(near_mesh, false, stage)
	var far_node := transition_mesh(far_mesh, true, stage)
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
	var bounds := near_mesh.get_aabb().merge(far_mesh.get_aabb())
	var center := bounds.get_center()
	var size := maxf(bounds.size.length(), 0.01)
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = size * 1.6
	camera.near = 0.001
	camera.far = 100.0
	stage.add_child(camera)
	camera.position = center + Vector3(0.35, 0.8, 1.25).normalized() * maxf(1.0, size * 4.0)
	camera.look_at(center)
	camera.make_current()
	var origin := camera.position
	var right := camera.basis.x
	var last: Array = []
	var sum := [0.0, 0.0]
	var peak := [0.0, 0.0]
	var endpoint_error := 0.0
	for i in 13:
		# 0.75-pixel camera displacement per sample, identical in both modes.
		camera.position = origin + right * (float(i) * 0.75 * camera.size / HEIGHT)
		set_progress(near_node, 0.0)
		set_progress(far_node, 0.0)
		var n := await frame()
		set_progress(near_node, 1.0)
		set_progress(far_node, 1.0)
		var f := await frame()
		set_progress(near_node, 0.5)
		set_progress(far_node, 0.5)
		var ims: Array = [n, f]
		for mode in 2:
			for instance in [near_node, far_node]:
				for surf in instance.mesh.get_surface_count():
					var material := instance.get_surface_override_material(surf) as ShaderMaterial
					material.set_shader_parameter("object_locked", mode == 1)
					material.set_shader_parameter("object_frequency", 64.0 / size)
			var im := await frame()
			ims.append(im)
			if i == 6:
				board.blit_rect(im, Rect2i(0, 0, WIDTH, HEIGHT), Vector2i(mode * WIDTH, row * HEIGHT))
			if i > 0:
				var err := temporal_error(last[mode+2], im, last[0], n, last[1], f)
				sum[mode] += err
				peak[mode] = maxf(peak[mode], err)
		last = ims
	# Both modes must have identical fully revealed endpoint at identical camera.
	set_progress(near_node, 0.0)
	set_progress(far_node, 0.0)
	var endpoint := await frame()
	endpoint_error = compare(last[0], endpoint, last[1]).mae
	check(endpoint_error < 0.002, "endpoint coverage")
	check(sum[0] > 0.0 and sum[1] > 0.0, "nonempty moving error")
	var result := {"name":spec.name, "screen_sum":sum[0], "object_sum":sum[1], "screen_peak":peak[0], "object_peak":peak[1], "endpoint_mae":endpoint_error, "steps":12}
	moving_rows.append(result)
	print("M35_MOTION_ROW " + JSON.stringify(result))
	stage.free()
	await process_frame

func shadow_study(spec: Dictionary) -> void:
	var meshes := load_meshes(spec.path)
	if not meshes.has(spec.near) or not meshes.has(spec.far):
		check(false, "shadow mesh missing")
		return
	var stage := Node3D.new()
	root.add_child(stage)
	var mesh: Mesh = meshes[spec.near]
	var far_mesh: Mesh = meshes[spec.far]
	var bounds := mesh.get_aabb().merge(far_mesh.get_aabb())
	var size := maxf(bounds.size.length(), 0.01)
	var center := bounds.get_center()
	var plane := PlaneMesh.new()
	plane.size = Vector2.ONE * size * 4.0
	var ground := MeshInstance3D.new()
	ground.mesh = plane
	ground.position = Vector3(center.x, bounds.position.y - size * 0.03, center.z)
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.65,0.65,0.65)
	gm.roughness = 1.0
	ground.material_override = gm
	stage.add_child(ground)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.15,0.15,0.15)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ambient_light_energy = 0.3
	var we := WorldEnvironment.new()
	we.environment = env
	stage.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-55,-35,0)
	sun.light_energy = 1.0
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = maxf(2.0, size*8.0)
	stage.add_child(sun)
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = size * 2.5
	camera.near = 0.001
	camera.far = 100.0
	stage.add_child(camera)
	camera.position = center + Vector3(0.2,1.0,0.4).normalized()*maxf(0.5,size*4.0)
	camera.look_at(center)
	camera.make_current()
	var near := MeshInstance3D.new()
	near.mesh = mesh
	near.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	stage.add_child(near)
	var far := MeshInstance3D.new()
	far.mesh = far_mesh
	far.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	stage.add_child(far)
	near.hide()
	far.hide()
	var blank := await frame()
	near.show()
	var one := await frame()
	var one_repeat := await frame()
	far.show()
	var both := await frame()
	near.hide()
	var other := await frame()
	var n := compare(blank, one, blank)
	var d := compare(one, both, blank)
	var sw := compare(one, other, blank)
	var steady := compare(one, one_repeat, blank)
	check(n.sum > 1.0, "nonempty cast shadow")
	check(steady.sum < 0.01, "stable shadow owner")
	var result := {"name":spec.name,"near_shadow":n,"dual_delta":d,"owner_swap_delta":sw,"steady_delta":steady}
	shadow_rows.append(result)
	print("M35_SHADOW_ROW " + JSON.stringify(result))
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
	root.size = Vector2i(WIDTH, HEIGHT)
	var source := FileAccess.get_file_as_string("res://lod-motion.gdshader")
	var single := Shader.new()
	single.code = source
	var double_sided := Shader.new()
	double_sided.code = source.replace("cull_back", "cull_disabled")
	shaders = {"single":single,"double":double_sided}
	board = Image.create(WIDTH*2,HEIGHT*4,false,Image.FORMAT_RGBA8)
	var specs := [
		{"name":"leaf","path":"res://assets/m35-decayed-leaf-kit/leaves.gltf","near":"curled-lod0","far":"curled-lod2"},
		{"name":"stone","path":"res://assets/m35-sculpted-stone-kit/stones.gltf","near":"fractured-lod0","far":"fractured-lod2"},
		{"name":"twig","path":"res://assets/m35-collared-twig-kit/twigs.gltf","near":"broken-lod0","far":"broken-lod2"},
		{"name":"needle","path":"res://assets/m35-litter-micro-needle-kit/needles.gltf","near":"dry-lod0","far":"dry-lod2"}
	]
	for i in specs.size():
		await moving_study(specs[i], i)
	await shadow_study(specs[1])
	await shadow_study(specs[2])
	check(board.save_png(out.path_join("lod-motion-board.png")) == OK,"save board")
	var result := {"failures":failures,"motion":moving_rows,"shadow":shadow_rows,"renderer":RenderingServer.get_video_adapter_name()}
	var file := FileAccess.open(out.path_join("lod-motion-metrics.json"),FileAccess.WRITE)
	if file == null:
		quit(1)
		return
	file.store_string(JSON.stringify(result,"  "))
	file.close()
	print("M35_MOTION_RESULT " + JSON.stringify(result))
	quit(0 if failures == 0 and moving_rows.size() == 4 and shadow_rows.size() == 2 else 1)

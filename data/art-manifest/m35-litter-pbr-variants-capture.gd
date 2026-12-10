extends SceneTree
# G3C actual rendered diagnostic; deliberately excludes shadows, gameplay and native Apple acceptance.
var shaders := {}
var failures := 0
var rows: Array = []
var board: Image
var variant := 0
var candidate_sources := []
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
		if variant > 0:
			var source: String = candidate_sources[variant-1]
			if variant == 1 or variant == 3:
				var filters := ["filter_nearest","filter_linear","filter_nearest_mipmap","filter_linear_mipmap","filter_nearest_mipmap_anisotropic","filter_linear_mipmap_anisotropic"]
				source = source.replace("filter_linear_mipmap_anisotropic", filters[int(base.texture_filter)])
			if base.cull_mode == BaseMaterial3D.CULL_DISABLED:
				source = source.replace("cull_back","cull_disabled")
			shader = Shader.new()
			shader.code = source
		var mat := ShaderMaterial.new()
		mat.shader = shader
		mat.set_shader_parameter("base_map", base.albedo_texture)
		mat.set_shader_parameter("normal_map", base.normal_texture)
		mat.set_shader_parameter("orm_map", base.roughness_texture)
		mat.set_shader_parameter("base_tint", base.albedo_color)
		mat.set_shader_parameter("normal_strength", base.normal_scale)
		mat.set_shader_parameter("rough_factor", base.roughness)
		mat.set_shader_parameter("metal_factor", base.metallic)
		if variant >= 2:
			mat.set_shader_parameter("spec_factor",base.metallic_specular)
			mat.set_shader_parameter("ao_light",base.ao_light_affect)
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
	if not meshes.has(spec.near):
		check(false,"missing source mesh")
		return
	var stage := Node3D.new()
	root.add_child(stage)
	var mesh: Mesh = meshes[spec.near]
	var candidates: Array = []
	for v in 4:
		variant = v
		var node := transition_mesh(mesh,false,stage)
		node.hide()
		candidates.append(node)
	var original := MeshInstance3D.new()
	original.mesh = mesh
	original.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	stage.add_child(original)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.19,0.21,0.23)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.92,0.95,1.0)
	env.ambient_light_energy = 0.75
	var we := WorldEnvironment.new()
	we.environment = env
	stage.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48,-38,0)
	sun.light_energy = 0.8
	sun.shadow_enabled = false
	stage.add_child(sun)
	var center := mesh.get_aabb().get_center()
	var size := maxf(mesh.get_aabb().size.length(),0.01)
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = size*1.25
	camera.near = 0.001
	camera.far = 100.0
	stage.add_child(camera)
	camera.position = center + Vector3(0.35,0.8,1.25).normalized()*maxf(1.0,size*4.0)
	camera.look_at(center)
	camera.make_current()
	original.hide()
	var bg := await frame()
	original.show()
	var a := await frame()
	original.hide()
	board.blit_rect(a,Rect2i(0,0,WIDTH,HEIGHT),Vector2i(0,row*HEIGHT))
	var variants: Array = []
	for v in candidates.size():
		var candidate: MeshInstance3D = candidates[v]
		candidate.show()
		set_progress(candidate,0.0)
		var b := await frame()
		var d := compare(a,b,bg)
		check(d.union>500,"nonempty endpoint")
		variants.append(d)
		board.blit_rect(b,Rect2i(0,0,WIDTH,HEIGHT),Vector2i((v+1)*WIDTH,row*HEIGHT))
		candidate.hide()
	var properties: Array = []
	for i in mesh.get_surface_count():
		var m := mesh.surface_get_material(i) as BaseMaterial3D
		properties.append({"filter":int(m.texture_filter),"specular":m.metallic_specular,"ao_light":m.ao_light_affect,"cull":int(m.cull_mode)})
	var result := {"name":spec.name,"variants":variants,"properties":properties}
	rows.append(result)
	print("M35_PBR_ROW "+JSON.stringify(result))
	stage.free()
	await process_frame

func _initialize() -> void:
	call_deferred("run_studies")

func run_studies() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size()!=1:
		quit(1)
		return
	root.size = Vector2i(WIDTH,HEIGHT)
	var source := FileAccess.get_file_as_string("res://lod-dither.gdshader")
	var single := Shader.new()
	single.code = source
	var double_sided := Shader.new()
	double_sided.code = source.replace("cull_back","cull_disabled")
	shaders = {"single":single,"double":double_sided}
	var factors := source.replace("uniform bool incoming = false;", "uniform bool incoming = false;\nuniform float spec_factor = 0.5;\nuniform float ao_light = 0.0;").replace("AO = orm.r;", "AO = orm.r;\n\tAO_LIGHT_AFFECT = ao_light;\n\tSPECULAR = spec_factor;")
	candidate_sources = [source,factors,factors]
	board = Image.create(WIDTH*5,HEIGHT*4,false,Image.FORMAT_RGBA8)
	var specs := [
		{"name":"leaf","path":"res://assets/m35-decayed-leaf-kit/leaves.gltf","near":"curled-lod0"},
		{"name":"stone","path":"res://assets/m35-sculpted-stone-kit/stones.gltf","near":"fractured-lod0"},
		{"name":"twig","path":"res://assets/m35-collared-twig-kit/twigs.gltf","near":"broken-lod0"},
		{"name":"needle","path":"res://assets/m35-litter-micro-needle-kit/needles.gltf","near":"dry-lod0"}
	]
	for i in specs.size():
		await study(specs[i],i,args[0])
	check(board.save_png(args[0].path_join("lod-pbr-variants-board.png"))==OK,"save board")
	var result := {"failures":failures,"rows":rows,"renderer":RenderingServer.get_video_adapter_name(),"note":"variants: baseline, matched sampler, matched specular/AO, both"}
	var file := FileAccess.open(args[0].path_join("lod-pbr-variants-metrics.json"),FileAccess.WRITE)
	if file==null:
		quit(1)
		return
	file.store_string(JSON.stringify(result,"  "))
	file.close()
	print("M35_PBR_VARIANTS "+JSON.stringify(result))
	quit(0 if failures==0 and rows.size()==4 else 1)

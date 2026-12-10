extends SceneTree
# Isolated diagnostic captures using actual Godot Compatibility rendering.
# Run with a display (Xvfb on Linux), not --headless.
func load_review_scene(path: String) -> Node3D:
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	if doc.append_from_file(path, state) != OK:
		return null
	return doc.generate_scene(state) as Node3D

func capture(path: String, out: String, target: Vector3, offset: Vector3, size: float) -> bool:
	var stage := Node3D.new()
	root.add_child(stage)
	var scene := load_review_scene(path)
	if scene == null:
		stage.free()
		return false
	stage.add_child(scene)
	var environment := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.14, 0.16, 0.18)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.85, 0.9, 1.0)
	env.ambient_light_energy = 0.55
	environment.environment = env
	stage.add_child(environment)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -38, 0)
	sun.light_energy = 1.05
	sun.shadow_enabled = true
	stage.add_child(sun)
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = size
	stage.add_child(camera)
	camera.position = target + offset
	camera.look_at(target)
	camera.make_current()
	for i in 4:
		await process_frame
		await RenderingServer.frame_post_draw
	var image := root.get_texture().get_image()
	if image == null or image.is_empty():
		stage.free()
		return false
	var min_luma := 1.0
	var max_luma := 0.0
	for y in range(0, image.get_height(), 8):
		for x in range(0, image.get_width(), 8):
			var c := image.get_pixel(x, y)
			var l := c.get_luminance()
			min_luma = minf(min_luma, l)
			max_luma = maxf(max_luma, l)
	var saved := image.save_png(out) == OK
	print("M35_CAPTURE " + JSON.stringify({"path": out, "width": image.get_width(), "height": image.get_height(), "luma_range": max_luma - min_luma, "saved": saved}))
	stage.free()
	await process_frame
	return saved and max_luma - min_luma > 0.04

func _initialize() -> void:
	call_deferred("run_capture")

func run_capture() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1:
		quit(1)
		return
	var out := args[0]
	DirAccess.make_dir_recursive_absolute(out)
	root.size = Vector2i(1200, 720)
	var density := await capture("res://assets/m35-litter-density-kit/patch.gltf", out.path_join("density.png"), Vector3(0.375, 0.0, 0.0), Vector3(0.0, 1.5, 1.25), 0.95)
	var materials := await capture("res://regional/swatches.gltf", out.path_join("regional.png"), Vector3(1.68, 0.0, 0.56), Vector3(0.0, 4.5, 2.0), 2.85)
	quit(0 if density and materials else 1)

# Native software-render diagnostic only, not GPU/Metal or artistic approval.
# Uses actual compact package, existing swap controller and unchanged ART shaders.
extends SceneTree
const Swap = preload("combined_review_swap.gd")
const DIGEST = "4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5"
var checks: int = 0
var failures: Array[String] = []
var results: Array[Dictionary] = []
var viewport: SubViewport
var world: Node3D
var terrain: Array[MeshInstance3D] = []
var water: Array[MeshInstance3D] = []
var package_dir: String
var source: Dictionary
var output_dir: String

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func _init() -> void:
	call_deferred("run")

func placeholder() -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = BoxMesh.new()
	m.visible = false
	world.add_child(m)
	return m

func frame(label: String) -> Image:
	for i in range(3):
		await process_frame
		await RenderingServer.frame_post_draw
	var im: Image = viewport.get_texture().get_image()
	if im == null or im.is_empty():
		check(false, label + " empty capture")
		return Image.new()
	check(im.get_width() == 640 and im.get_height() == 360, label + " exact capture size")
	im.convert(Image.FORMAT_RGB8)
	check(im.save_png(output_dir.path_join(label + ".png")) == OK, label + " PNG write")
	return im

func changed(a: Image, b: Image) -> int:
	if a.is_empty() or b.is_empty() or a.get_size() != b.get_size():
		return -1
	var x := a.get_data()
	var y := b.get_data()
	if x.size() != y.size():
		return -1
	var count: int = 0
	for i in range(0, x.size(), 3):
		if x[i] != y[i] or x[i+1] != y[i+1] or x[i+2] != y[i+2]:
			count += 1
	return count

func tier(label: String, blank: Image) -> void:
	var shader: Shader = load("res://m38-review/water_" + label + ".gdshader")
	check(shader != null, label + " load exact shader")
	if shader == null:
		return
	var s := Swap.new()
	var ok: bool = s.stage_compact(world, terrain, water, package_dir, source, DIGEST, 42, 2700820, shader, true, false)
	check(ok, label + " canonical stage")
	if not ok:
		return
	check(s.select_static(false, true), label + " static water")
	var static_frame: Image = await frame(label + "-static")
	var shown: int = changed(blank, static_frame)
	check(shown > 100, label + " visible actual water pixels")
	# The channels passed in the previous CI step. True here admits only an isolated
	# software-backend diagnostic, never production/device/visual acceptance.
	var active: bool = s.set_water_frame(0.0, 0.7, 0.7, 0.5, true)
	check(active and s.get_review_state().dynamic_water, label + " actual controller dynamic state")
	var a: Image = await frame(label + "-dynamic-t0")
	check(s.set_water_frame(0.8, 0.7, 0.7, 0.5, true), label + " advance frame")
	var b: Image = await frame(label + "-dynamic-t08")
	var static_diff: int = changed(static_frame, a)
	var motion_diff: int = changed(a, b)
	check(static_diff > 0, label + " material affects rendered pixels")
	check(motion_diff > 0, label + " time affects rendered pixels")
	check(not s.set_water_frame(0.8, 0.7, 0.7, 0.5, false), label + " revoked approval returns false")
	check(not s.get_review_state().dynamic_water, label + " returns to static material")
	var restored: Image = await frame(label + "-revoked")
	var restore_diff: int = changed(static_frame, restored)
	check(restore_diff == 0, label + " static pixels restored")
	check(s.restore(), label + " controller restored")
	var after: Image = await frame(label + "-restored")
	var blank_diff: int = changed(blank, after)
	check(blank_diff == 0, label + " blank baseline restored")
	results.append({"tier": label, "visible_pixels": shown, "static_dynamic_changed": static_diff, "time_changed": motion_diff, "static_restore_changed": restore_diff, "baseline_restore_changed": blank_diff})

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 3:
		quit(2)
		return
	package_dir = args[0]
	output_dir = args[2]
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	if not parsed is Dictionary:
		quit(2)
		return
	source = parsed.source
	var method: String = RenderingServer.get_current_rendering_method()
	var driver: String = RenderingServer.get_current_rendering_driver_name()
	var adapter: String = RenderingServer.get_video_adapter_name()
	print("M38_SOFTWARE_BACKEND " + JSON.stringify({"method": method, "driver": driver, "adapter": adapter}))
	check(method == "gl_compatibility" and driver == "opengl3" and adapter.to_lower().contains("llvmpipe"), "exact software OpenGL backend")
	if not failures.is_empty():
		print("M38_SOFTWARE_RENDER_RESULT " + JSON.stringify({"checks": checks, "failures": failures.size(), "examples": failures, "tiers": results}))
		quit(1)
		return
	viewport = SubViewport.new()
	viewport.size = Vector2i(640, 360)
	viewport.own_world_3d = true
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(viewport)
	world = Node3D.new()
	viewport.add_child(world)
	terrain.append(placeholder())
	water.append(placeholder())
	var we := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.12, 0.08, 0.2)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ambient_light_energy = 0.35
	we.environment = env
	world.add_child(we)
	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-60, -35, 0)
	light.light_energy = 1.2
	world.add_child(light)
	var camera := Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 18.0
	camera.near = 0.1
	camera.far = 120.0
	world.add_child(camera)
	camera.position = Vector3(180, 24, -120)
	camera.look_at(Vector3(180, 4.1, -120), Vector3.FORWARD)
	camera.make_current()
	var blank: Image = await frame("baseline-blank")
	for label in ["mobile", "balanced", "high"]:
		await tier(label, blank)
	print("M38_SOFTWARE_RENDER_RESULT " + JSON.stringify({"checks": checks, "failures": failures.size(), "examples": failures, "tiers": results, "scope": "actual software OpenGL pixels and shader diagnostic only, no GPU/Metal/device/art acceptance"}))
	viewport.free()
	quit(0 if failures.is_empty() and results.size() == 3 else 1)

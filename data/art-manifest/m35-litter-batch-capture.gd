extends SceneTree
# G3 isolated native consumer: replay offline planner output on actual MeshInstance3D nodes.
# No runtime planner port, frame pacing or GPU profiling in this test.
var failures := 0
var checks := 0
var catalog := {}
var triangle_cost := {}
var live := {}
var ghosts := {}
var peak_combined := 0
var peak_ghosts := 0
var total_swaps := 0
var total_spawned := 0
var total_removed := 0
var peak_triangles := 0
var stage: Node3D
var shader_cache := {}
var shadow_nodes := {}
var peak_shadow := 0
var peak_shadow_count := 0
var fade_samples := 0
var restored := 0
var previous_fades := {}
var camera: Camera3D
var batch_rows: Array = []

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures <= 20:
			push_error(label)

func vec(a: Array) -> Vector3:
	return Vector3(float(a[0]), float(a[1]), float(a[2]))

func collect(node: Node, kind: String, names: Dictionary) -> void:
	if node is MeshInstance3D:
		var mesh: Mesh = node.mesh
		var name_key: String = str(node.name)
		check(names.has(name_key), "unexpected node: " + name_key)
		if mesh != null and names.has(name_key):
			var key: String = kind + ":" + str(names[name_key])
			check(not catalog.has(key), "duplicate mesh key " + key)
			catalog[key] = mesh
			var triangles := 0
			for i in mesh.get_surface_count():
				var arrays: Array = mesh.surface_get_arrays(i)
				var index: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
				var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
				triangles += int((index.size() if not index.is_empty() else verts.size()) / 3.0)
			triangle_cost[key] = triangles
	for child in node.get_children():
		collect(child, kind, names)

func load_catalog(spec: Dictionary) -> void:
	for kind in spec:
		var entry: Dictionary = spec[kind]
		var names := {}
		for item in entry.nodes:
			names[item.name] = item.mesh
		var doc := GLTFDocument.new()
		var state := GLTFState.new()
		var err := doc.append_from_file(entry.path, state)
		check(err == OK, "load " + str(entry.path))
		if err != OK:
			continue
		var scene := doc.generate_scene(state)
		check(scene != null, "generate scene")
		if scene != null:
			collect(scene, str(kind), names)
			scene.free()
		for n in entry.names:
			check(catalog.has(str(kind) + ":" + str(n)), "missing catalog mesh")

func apply_frame(frame: Dictionary, anchors: Dictionary) -> void:
	var items: Dictionary = frame.items
	var spawned := 0
	var removed := 0
	var triangles := 0
	for id in live.keys():
		if not items.has(id):
			var old: MeshInstance3D = live[id].node
			old.free()
			live.erase(id)
			removed += 1
	for id in items:
		var lod: int = int(items[id])
		var a: Dictionary = anchors[id]
		var key: String = str(a.kind) + ":" + str(a.meshes[lod])
		if not catalog.has(key):
			check(false, "missing mesh " + key)
			continue
		var basis := Basis(vec(a.basis[0]), vec(a.basis[1]), vec(a.basis[2])).scaled(Vector3.ONE * float(a.scale))
		var pose := Transform3D(basis, vec(a.position))
		var instance: MeshInstance3D
		if not live.has(id):
			instance = MeshInstance3D.new()
			instance.mesh = catalog[key]
			instance.transform = pose
			stage.add_child(instance)
			live[id] = {"node": instance, "lod": lod, "native_id": instance.get_instance_id()}
			spawned += 1
		else:
			instance = live[id].node
			check(instance.get_instance_id() == live[id].native_id, "identity changed")
			check(instance.transform.is_equal_approx(pose), "pose changed")
			if int(live[id].lod) != lod:
				instance.mesh = catalog[key]
				live[id].lod = lod
				total_swaps += 1
		check(instance.mesh == catalog[key], "wrong native mesh")
		check(int(triangle_cost[key]) == int(a.cost[lod]), "mesh triangle mismatch")
		triangles += int(triangle_cost[key])
	check(spawned == int(frame.spawned), "spawn count mismatch")
	check(removed == int(frame.removed), "remove count mismatch")
	check(live.size() == items.size(), "active count mismatch")
	check(triangles == int(frame.triangles) and triangles <= int(frame.cap), "frame triangle budget")
	total_spawned += spawned
	total_removed += removed
	peak_triangles = maxi(peak_triangles, triangles)

func apply_ghosts(frame: Dictionary, anchors: Dictionary) -> void:
	var requested: Dictionary = frame.get("ghosts", {})
	for id in ghosts.keys():
		if not requested.has(id) or ghosts[id].start_ms != requested[id].startMs:
			var old: MeshInstance3D = ghosts[id].node
			old.free()
			ghosts.erase(id)
	var extra := 0
	for id in requested:
		var g: Dictionary = requested[id]
		var a: Dictionary = anchors[id]
		var key: String = str(a.kind) + ":" + str(a.meshes[int(g.from)])
		check(live.has(id) and int(live[id].lod) == int(g.to), "ghost target missing")
		check(float(frame.nowMs) < float(g.endMs), "expired ghost")
		if not catalog.has(key):
			check(false, "ghost mesh missing")
			continue
		if not ghosts.has(id):
			var instance := MeshInstance3D.new()
			instance.mesh = catalog[key]
			var basis := Basis(vec(a.basis[0]), vec(a.basis[1]), vec(a.basis[2])).scaled(Vector3.ONE * float(a.scale))
			instance.transform = Transform3D(basis, vec(a.position))
			stage.add_child(instance)
			ghosts[id] = {"node": instance, "start_ms": g.startMs}
		var instance: MeshInstance3D = ghosts[id].node
		check(instance.mesh == catalog[key], "ghost mesh mismatch")
		if live.has(id):
			check(instance.transform.is_equal_approx(live[id].node.transform), "ghost pose mismatch")
		extra += int(triangle_cost[key])
	check(ghosts.size() == requested.size(), "ghost count")
	check(extra == int(frame.get("extraTriangles", 0)), "ghost triangle count")
	var combined: int = int(frame.triangles) + extra
	check(combined == int(frame.get("totalTriangles", frame.triangles)) and combined <= int(frame.cap), "overlap budget")
	peak_combined = maxi(peak_combined, combined)
	peak_ghosts = maxi(peak_ghosts, ghosts.size())

# Only actively fading instances receive per-surface shader overrides.
func set_fade(node: MeshInstance3D, incoming: bool, progress: float) -> void:
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for i in node.mesh.get_surface_count():
		var base := node.mesh.surface_get_material(i) as BaseMaterial3D
		check(base != null, "fade material")
		if base == null:
			continue
		var shader: Shader = shader_cache["double" if base.cull_mode == BaseMaterial3D.CULL_DISABLED else "single"]
		var mat := node.get_surface_override_material(i) as ShaderMaterial
		if mat == null or mat.get_shader_parameter("base_map") != base.albedo_texture:
			mat = ShaderMaterial.new()
			mat.shader = shader
			mat.set_shader_parameter("base_map", base.albedo_texture)
			mat.set_shader_parameter("normal_map", base.normal_texture)
			mat.set_shader_parameter("orm_map", base.roughness_texture)
			mat.set_shader_parameter("base_tint", base.albedo_color)
			mat.set_shader_parameter("normal_strength", base.normal_scale)
			mat.set_shader_parameter("rough_factor", base.roughness)
			mat.set_shader_parameter("metal_factor", base.metallic)
			node.set_surface_override_material(i, mat)
		mat.set_shader_parameter("incoming", incoming)
		mat.set_shader_parameter("progress", progress)
		check(mat.get_shader_parameter("incoming") == incoming, "fade role")
		check(absf(float(mat.get_shader_parameter("progress")) - progress) < 0.00001, "fade progress")

func apply_fades(frame: Dictionary) -> void:
	var current: Dictionary = frame.ghosts
	for id in live:
		var node: MeshInstance3D = live[id].node
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if current.has(id):
			var g: Dictionary = current[id]
			var p := clampf((float(frame.nowMs)-float(g.startMs))/(float(g.endMs)-float(g.startMs)),0.0,1.0)
			set_fade(node,true,p)
			var old: MeshInstance3D = ghosts[id].node
			set_fade(old,false,p)
			fade_samples += 1
		else:
			for s in node.get_surface_override_material_count():
				node.set_surface_override_material(s,null)
			if previous_fades.has(id):
				restored += 1
			for s in node.mesh.get_surface_count():
				check(node.get_surface_override_material(s)==null,"original PBR not restored")
	previous_fades = current

func apply_shadows(frame: Dictionary, anchors: Dictionary) -> void:
	var owners: Dictionary = frame.shadow.owners
	for id in shadow_nodes.keys():
		if not owners.has(id):
			var old: MeshInstance3D = shadow_nodes[id]
			old.free()
			shadow_nodes.erase(id)
	var tris := 0
	for id in owners:
		var a: Dictionary = anchors[id]
		var lod: int = int(owners[id].lod)
		var key: String = str(a.kind)+":"+str(a.meshes[lod])
		check(live.has(id) and catalog.has(key),"shadow owner missing")
		if not live.has(id) or not catalog.has(key):
			continue
		var node: MeshInstance3D
		if shadow_nodes.has(id):
			node = shadow_nodes[id]
		else:
			node = MeshInstance3D.new()
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
			stage.add_child(node)
			shadow_nodes[id] = node
		node.mesh = catalog[key]
		node.transform = live[id].node.transform
		check(node.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY,"single shadow proxy")
		check(int(owners[id].triangles)==int(triangle_cost[key]),"shadow mesh cost")
		if ghosts.has(id):
			check(lod==int(frame.ghosts[id].from),"shadow owner changed during fade")
		tris += int(triangle_cost[key])
	check(tris==int(frame.shadow.triangles) and tris<=int(frame.shadowCap),"shadow budget")
	check(shadow_nodes.size()==owners.size() and owners.size()<=32,"shadow count")
	peak_shadow = maxi(peak_shadow,tris)
	peak_shadow_count = maxi(peak_shadow_count,owners.size())

func capture_frame() -> Image:
	for i in 2:
		await process_frame
		await RenderingServer.frame_post_draw
	var im := root.get_texture().get_image()
	im.convert(Image.FORMAT_RGBA8)
	return im

func compare_images(a: Image,b: Image) -> Dictionary:
	var x := a.get_data()
	var y := b.get_data()
	var total := 0.0
	var changed := 0
	for i in range(0,x.size(),4):
		var d: int = absi(int(x[i])-int(y[i]))+absi(int(x[i+1])-int(y[i+1]))+absi(int(x[i+2])-int(y[i+2]))
		total += d/765.0
		if d>12:
			changed += 1
	return {"mae":total/(a.get_width()*a.get_height()),"changed":changed}

func batch_stable(frame: Dictionary,anchors: Dictionary) -> Dictionary:
	var groups := {}
	var hidden: Array = []
	var nodes: Array = []
	var expected := 0
	var actual := 0
	for id in live:
		if frame.ghosts.has(id):
			continue
		var a: Dictionary = anchors[id]
		var lod: int = int(live[id].lod)
		var mesh_key: String = str(a.kind)+":"+str(a.meshes[lod])
		var parts: PackedStringArray = str(id).split(":")
		var key: String = parts[0]+":"+parts[1]+":"+parts[2]+"/"+mesh_key
		if not groups.has(key):
			groups[key] = {"mesh_key":mesh_key,"ids":[]}
		groups[key].ids.append(id)
		expected += int(triangle_cost[mesh_key])
	for key in groups:
		var g: Dictionary = groups[key]
		var mesh_key: String = g.mesh_key
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = catalog[mesh_key]
		mm.instance_count = g.ids.size()
		for i in g.ids.size():
			var id: String = g.ids[i]
			var original: MeshInstance3D = live[id].node
			mm.set_instance_transform(i,original.transform)
			check(mm.get_instance_transform(i).is_equal_approx(original.transform),"batch pose")
			original.hide()
			hidden.append(original)
			actual += int(triangle_cost[mesh_key])
		var node := MultiMeshInstance3D.new()
		node.multimesh = mm
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		stage.add_child(node)
		nodes.append(node)
	check(actual==expected,"batch triangle preservation")
	check(hidden.size()+frame.ghosts.size()==live.size(),"batch coverage")
	return {"nodes":nodes,"hidden":hidden,"stable":hidden.size(),"groups":groups.size(),"triangles":actual}

func release_batches(b: Dictionary) -> void:
	for n in b.nodes:
		n.free()
	for n in b.hidden:
		n.show()

func _initialize() -> void:
	call_deferred("run_replay")

func run_replay() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size()!=1:
		quit(1)
		return
	var trace: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://trace.json"))
	if not trace is Dictionary:
		quit(1)
		return
	var source := FileAccess.get_file_as_string("res://lod-dither.gdshader")
	var single := Shader.new()
	single.code = source
	var double_sided := Shader.new()
	double_sided.code = source.replace("cull_back","cull_disabled")
	shader_cache = {"single":single,"double":double_sided}
	stage = Node3D.new()
	root.add_child(stage)
	load_catalog(trace.catalog)
	root.size = Vector2i(640,360)
	var ground := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(3.0,1.8)
	ground.mesh = plane
	ground.position.y = -0.025
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.22,0.18,0.11)
	gm.roughness = 1.0
	ground.material_override = gm
	ground.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	stage.add_child(ground)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.16,0.18,0.19)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ambient_light_energy = 0.55
	var we := WorldEnvironment.new()
	we.environment = env
	stage.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48,-38,0)
	sun.light_energy = 1.0
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 4.0
	stage.add_child(sun)
	camera = Camera3D.new()
	camera.fov = 55.0
	camera.near = 0.005
	camera.far = 10.0
	stage.add_child(camera)
	camera.make_current()
	var board := Image.create(640*2,360*6,false,Image.FORMAT_RGBA8)
	var sample_steps := [0,30,60,120,180,240]
	var captures := 0
	for i in trace.frames.size():
		var f: Dictionary = trace.frames[i]
		# Free prior-frame overrides before assigning a new mesh: no stale
		# material from a previous LOD or previous surface count.
		for id in live:
			var node: MeshInstance3D = live[id].node
			if f.items.has(id) and int(f.items[id])!=int(live[id].lod):
				for s in node.get_surface_override_material_count():
					node.set_surface_override_material(s,null)
		apply_frame(f,trace.anchors)
		apply_ghosts(f,trace.anchors)
		apply_fades(f)
		apply_shadows(f,trace.anchors)
		var c: Dictionary = f.camera
		camera.position = Vector3(c.x,c.y,c.z)
		camera.look_at(Vector3(c.targetX,c.targetY,c.targetZ))
		if i in sample_steps:
			var im := await capture_frame()
			check(not im.is_empty(),"capture")
			var before_draws := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
			var b := batch_stable(f,trace.anchors)
			var after := await capture_frame()
			var after_draws := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
			var diff := compare_images(im,after)
			board.blit_rect(im,Rect2i(0,0,640,360),Vector2i(0,captures*360))
			board.blit_rect(after,Rect2i(0,0,640,360),Vector2i(640,captures*360))
			batch_rows.append({"step":i,"stable":b.stable,"groups":b.groups,"triangles":b.triangles,"draws_before":before_draws,"draws_after":after_draws,"diff":diff})
			release_batches(b)
			captures += 1
	check(total_spawned==int(trace.summary.spawned),"total spawns")
	check(total_removed==int(trace.summary.removed),"total removals")
	check(total_swaps==int(trace.summary.voluntary)+int(trace.summary.forced),"total swaps")
	check(fade_samples>0 and restored>0,"transition lifecycle")
	check(captures==6,"capture count")
	check(board.save_png(args[0].path_join("lod-batching-board.png"))==OK,"save board")
	var report := {"frames":trace.frames.size(),"checks":checks,"failures":failures,"peak_visible":peak_combined,"peak_shadow":peak_shadow,"peak_shadow_count":peak_shadow_count,"fade_samples":fade_samples,"restored":restored,"captures":captures,"renderer":RenderingServer.get_video_adapter_name(),"batch_rows":batch_rows}
	print("M35_BATCH_RESULT "+JSON.stringify(report))
	var file := FileAccess.open(args[0].path_join("lod-batching-metrics.json"),FileAccess.WRITE)
	if file==null:
		quit(1)
		return
	file.store_string(JSON.stringify(report,"  "))
	file.close()
	stage.free()
	quit(0 if failures==0 else 1)

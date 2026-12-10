# Isolated synthetic host fixture; exercises existing M38 swap controller.
# Not actual WORLD terrain, GPU shader, rendering, or production acceptance.
extends SceneTree

const Swap = preload("combined_review_swap.gd")
const DIGEST = "4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5"
var checks: int = 0
var failures: Array[String] = []
var world: Node3D
var terrain: Array[MeshInstance3D] = []
var water: Array[MeshInstance3D] = []
var guard: StaticBody3D
var shape: CollisionShape3D
var original_shape: Shape3D
var unrelated: MeshInstance3D
var source: Dictionary
var package_dir: String
var shader: Shader
var swaps: int = 0

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func _init() -> void:
	call_deferred("run")

func make_legacy(label: String, visible_value: bool) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.name = label
	node.mesh = BoxMesh.new()
	node.visible = visible_value
	world.add_child(node)
	return node

func baseline(label: String) -> void:
	check(terrain[0].visible and not terrain[1].visible and water[0].visible and not water[1].visible, label + " mixed original visibility")
	check(is_instance_valid(guard) and guard.get_parent() == world and shape.get_parent() == guard and shape.shape == original_shape and not shape.disabled, label + " collision untouched")
	check(unrelated.visible and unrelated.get_parent() == world, label + " unrelated mesh untouched")

func stage(s: RefCounted, digest: String = DIGEST, approved: bool = true) -> bool:
	return s.stage_compact(world, terrain, water, package_dir, source, digest, 42, 2700820, shader, approved, true)

func selection(s: RefCounted, t: bool, w: bool, label: String) -> void:
	check(s.select_static(t, w), label + " select")
	var state: Dictionary = s.get_review_state()
	check(state.terrain == t and state.water == w and not state.dynamic_water, label + " controller state")
	check(terrain[0].visible == not t and not terrain[1].visible and water[0].visible == not w and not water[1].visible, label + " legacy visibility")
	var preview: Node = world.get_node_or_null("M38CombinedReview")
	check(preview != null, label + " preview root")
	if preview != null:
		var t_count: int = 0
		var w_count: int = 0
		for child in preview.get_children():
			var node: MeshInstance3D = child
			var is_terrain: bool = node.material_override.resource_name == "relief"
			if is_terrain:
				t_count += 1
				check(node.visible == t, label + " terrain visible")
				check(node.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_ON, label + " terrain shadow")
			else:
				w_count += 1
				check(node.visible == w, label + " water visible")
				check(node.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF, label + " water shadow")
			check(node.material_override is StandardMaterial3D, label + " static material")
		check(t_count == 25 and w_count == 17, label + " exact block counts")
	check(shape.shape == original_shape and not shape.disabled and unrelated.visible, label + " collision and unrelated preserved")

func finish() -> void:
	print("M38_STATIC_LIFECYCLE_RESULT " + JSON.stringify({"checks": checks, "failures": failures.size(), "examples": failures, "staged_cycles": swaps, "scope": "headless synthetic host, static selection and rollback only; no GPU or live WORLD acceptance"}))
	quit(0 if failures.is_empty() and swaps == 4 else 1)

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2:
		check(false, "arguments")
		finish()
		return
	package_dir = args[0]
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	if not parsed is Dictionary:
		check(false, "expanded JSON")
		finish()
		return
	source = parsed.source
	world = Node3D.new()
	root.add_child(world)
	terrain.assign([make_legacy("TerrainVisible", true), make_legacy("TerrainHidden", false)])
	water.assign([make_legacy("WaterVisible", true), make_legacy("WaterHidden", false)])
	unrelated = make_legacy("UnrelatedMesh", true)
	guard = StaticBody3D.new()
	world.add_child(guard)
	shape = CollisionShape3D.new()
	original_shape = BoxShape3D.new()
	shape.shape = original_shape
	guard.add_child(shape)
	# Static staging needs a nonnull Shader but must never activate it in this fixture.
	shader = Shader.new()
	shader.code = "shader_type spatial; void fragment() { ALBEDO = vec3(0.5); }"
	var s := Swap.new()
	check(not stage(s, DIGEST, false), "reject absent provenance")
	check(not stage(s, "0".repeat(64)), "reject wrong digest")
	baseline("rejected stage")
	check(world.get_node_or_null("M38CombinedReview") == null, "no preview after rejection")
	var ok: bool = stage(s)
	check(ok, "canonical compact stage")
	if not ok:
		world.free()
		finish()
		return
	swaps += 1
	check(not stage(s), "reject double stage")
	selection(s, false, false, "initial hidden")
	selection(s, true, false, "terrain only")
	selection(s, false, true, "water only")
	check(not s.set_water_frame(0.0, 0.5, 0.0, 0.5, false), "unverified dynamic rejected")
	selection(s, true, true, "combined static")
	selection(s, true, true, "idempotent combined")
	selection(s, false, false, "deselect all")
	baseline("deselected")
	selection(s, true, true, "reselect")
	check(s.restore(), "first healthy restore")
	check(s.restore(), "repeat healthy restore")
	check(world.get_node_or_null("M38CombinedReview") == null, "healthy root removed")
	baseline("healthy restore")
	# First failure result is latched before repeat restore can return true.
	ok = stage(s)
	check(ok, "restage after healthy restore")
	if ok:
		swaps += 1
		selection(s, true, true, "before misplaced candidate")
		var preview: Node = world.get_node("M38CombinedReview")
		var moved: MeshInstance3D = preview.get_child(0)
		moved.reparent(world)
		check(not s.restore(), "misplaced candidate incomplete restore")
		check(not moved.visible and moved.is_queued_for_deletion(), "misplaced candidate hidden and queued")
		baseline("misplaced candidate recovery")
		check(world.get_node_or_null("M38CombinedReview") == null, "misplaced root removed")
	ok = stage(s)
	check(ok, "restage after misplaced candidate")
	if ok:
		swaps += 1
		selection(s, true, true, "before root loss")
		world.get_node("M38CombinedReview").free()
		check(not s.restore(), "root loss incomplete restore")
		baseline("root loss recovery")
		check(not s.get_review_state().staged, "root loss clears lifecycle")
	ok = stage(s)
	check(ok, "restage after root loss")
	if ok:
		swaps += 1
		selection(s, true, true, "before queued root")
		world.get_node("M38CombinedReview").queue_free()
		check(not s.select_static(false, false), "queued root selection rejected")
		baseline("queued root automatic recovery")
		check(not s.get_review_state().staged, "queued root clears lifecycle")
	world.free()
	finish()

# Native negative-admission fixture. Mutated packages are synthetic test data only.
# No production provenance, shader activation, or live world.
extends SceneTree
const Reader = preload("combined_compact_reader.gd")
const Builder = preload("combined_review_mesh.gd")
const Swap = preload("combined_review_swap.gd")
const DIGEST = "4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5"
var checks: int = 0
var failures: Array[String] = []
var outcomes: Array[Dictionary] = []
var source: Dictionary
var world: Node3D
var terrain: Array[MeshInstance3D] = []
var water: Array[MeshInstance3D] = []
var shader: Shader

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func _init() -> void:
	call_deferred("run")

func make_legacy(visible_value: bool) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = BoxMesh.new()
	node.visible = visible_value
	world.add_child(node)
	return node

func attempt(label: String, dir: String, digest: String, exp_source: Dictionary, nodes: int, bytes: int, expected: String) -> void:
	var reader := Reader.new()
	var opened: bool = reader.open_package(dir, exp_source, digest, nodes, bytes)
	var observed: String = "open_reject"
	var scanned: int = 0
	if opened:
		observed = "accepted"
		for i in range(nodes):
			var row: Dictionary = reader.next_block()
			if row.is_empty():
				observed = "stream_reject"
				break
			scanned += 1
			if Builder.make_surface(row) == null:
				observed = "mesh_reject"
				break
		if observed == "accepted" and not reader.finish():
			observed = "finish_reject"
	else:
		check(reader.next_block().is_empty() and not reader.finish(), label + " no usable stream after rejected open")
	reader.close()
	check(observed == expected, label + " exact rejection stage expected " + expected + " got " + observed)
	var s := Swap.new()
	var staged: bool = s.stage_compact(world, terrain, water, dir, exp_source, digest, nodes, bytes, shader, true, true)
	check(not staged, label + " controller refuses malformed package")
	if staged:
		s.restore()
	check(world.get_node_or_null("M38CombinedReview") == null and not s.get_review_state().staged, label + " no published preview")
	check(terrain[0].visible and not terrain[1].visible and water[0].visible and not water[1].visible, label + " original mixed visibility unchanged")
	outcomes.append({"case":label,"expected":expected,"observed":observed,"scanned_blocks":scanned,"staged":staged})

func run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 3:
		quit(2)
		return
	var expanded: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	var fixtures: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[2]))
	if not expanded is Dictionary or not fixtures is Array:
		quit(2)
		return
	source = expanded.source
	world = Node3D.new()
	root.add_child(world)
	terrain.assign([make_legacy(true), make_legacy(false)])
	water.assign([make_legacy(true), make_legacy(false)])
	shader = Shader.new()
	shader.code = "shader_type spatial; void fragment() { ALBEDO = vec3(0.5); }"
	var wrong_source := source.duplicate(true)
	wrong_source["terrainSpan"] = 101
	attempt("wrong-source", args[0], DIGEST, wrong_source, 42, 2700820, "open_reject")
	attempt("wrong-node-count", args[0], DIGEST, source, 41, 2700820, "open_reject")
	attempt("wrong-byte-count", args[0], DIGEST, source, 42, 2700816, "open_reject")
	attempt("wrong-digest", args[0], "0".repeat(64), source, 42, 2700820, "open_reject")
	for item in fixtures:
		attempt(str(item.label), str(item.dir), str(item.digest), source, 42, 2700820, str(item.expected))
	var good := Swap.new()
	check(good.stage_compact(world, terrain, water, args[0], source, DIGEST, 42, 2700820, shader, true, true), "valid package still admitted after all negative cases")
	check(good.select_static(true, true), "valid package still selectable")
	check(good.restore(), "valid package still restores")
	check(terrain[0].visible and not terrain[1].visible and water[0].visible and not water[1].visible, "valid restore baseline")
	world.free()
	print("M38_NEGATIVE_ADMISSION_RESULT " + JSON.stringify({"checks":checks,"failures":failures.size(),"examples":failures,"cases":outcomes,"scope":"actual native reader and controller; test-only corrupted copies, no production approval"}))
	quit(0 if failures.is_empty() and outcomes.size() == 12 else 1)

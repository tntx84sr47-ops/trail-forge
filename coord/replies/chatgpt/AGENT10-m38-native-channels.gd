# Agent10 diagnostic only: exercise existing M38 compact reader and ArrayMesh builder.
# No live world hooks, shaders, renderer or production provenance decision.
extends SceneTree

const Reader = preload("combined_compact_reader.gd")
const Builder = preload("combined_review_mesh.gd")
const EXPECTED_MANIFEST = "4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5"
var expected_nodes: int = 42
var expected_bytes: int = 2700820
var expected_digest: String = EXPECTED_MANIFEST
var checks: int = 0
var failures: int = 0
var examples: Array[String] = []
var maxima: Dictionary = {"position": 0.0, "normal": 0.0, "color": 0.0, "uv": 0.0, "uv2": 0.0}

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if examples.size() < 30:
			examples.append(label)

func measure(key: String, error: float, tolerance: float, label: String) -> void:
	if is_finite(error):
		maxima[key] = maxf(float(maxima[key]), error)
	check(is_finite(error) and error <= tolerance, label + " " + key + " error=" + str(error))

# Godot JSON numbers are doubles; compact streams are exact binary32 or integers.
# Normalize only the reference representation, never relax a binary32 mismatch.
var stream_failures: Dictionary = {}
var stream_values: int = 0

func compare_stream(actual: Variant, expected: Variant, integer: bool, label: String) -> void:
	var valid: bool = actual is Array and expected is Array
	if not valid:
		check(false, label + " array type")
		return
	if actual.size() != expected.size():
		check(false, label + " array length")
		return
	var wrong: int = 0
	var first: String = ""
	var reference32 := PackedFloat32Array()
	if not integer:
		reference32 = PackedFloat32Array(expected)
	for i in range(actual.size()):
		var av: Variant = actual[i]
		var ev: Variant = expected[i]
		var numeric: bool = (typeof(av) == TYPE_FLOAT or typeof(av) == TYPE_INT) and (typeof(ev) == TYPE_FLOAT or typeof(ev) == TYPE_INT)
		var equal: bool = false
		if numeric and is_finite(float(av)) and is_finite(float(ev)):
			if integer:
				equal = float(av) == floorf(float(av)) and float(ev) == floorf(float(ev)) and av == ev
			else:
				equal = is_finite(reference32[i]) and float(av) == float(reference32[i])
		stream_values += 1
		if not equal:
			wrong += 1
			if first.is_empty():
				first = " index=" + str(i) + " actual=" + str(av) + " reference=" + str(ev)
	if wrong > 0:
		stream_failures[label] = wrong
	check(wrong == 0, label + " mismatches=" + str(wrong) + first)

func test_numeric_contract() -> void:
	var expected := {"terrain": 63792, "lake": 9505, "rivers": 9297}
	check(Reader._same_totals({"terrain": 63792.0, "lake": 9505.0, "rivers": 9297.0}, expected), "totals JSON numeric equivalence")
	check(not Reader._same_totals({"terrain": 63793.0, "lake": 9505.0, "rivers": 9297.0}, expected), "totals wrong count")
	check(not Reader._same_totals({"terrain": 63792.5, "lake": 9505.0, "rivers": 9297.0}, expected), "totals fractional count")
	check(not Reader._same_totals({"terrain": true, "lake": 9505.0, "rivers": 9297.0}, expected), "totals boolean")
	check(not Reader._same_totals({"terrain": "63792", "lake": 9505.0, "rivers": 9297.0}, expected), "totals string")
	check(not Reader._same_totals({"terrain": INF, "lake": 9505.0, "rivers": 9297.0}, expected), "totals infinite")
	check(not Reader._same_totals({"terrain": 63792.0, "lake": 9505.0}, expected), "totals missing key")
	check(not Reader._same_totals({"terrain": 63792.0, "lake": 9505.0, "rivers": 9297.0, "extra": 0}, expected), "totals extra key")

func _init() -> void:
	call_deferred("run")

func report(blocks: int, vertices: int, water_vertices: int, triangles: int) -> void:
	print("M38_NATIVE_CHANNEL_RESULT " + JSON.stringify({"blocks": blocks, "expected_nodes": expected_nodes, "expected_bytes": expected_bytes, "manifest_sha256": expected_digest, "vertices": vertices, "water_vertices": water_vertices, "triangles": triangles, "checks": checks, "failures": failures, "max_error": maxima, "stream_values": stream_values, "stream_failures": stream_failures, "examples": examples, "scope": "headless ArrayMesh CPU readback; not GPU or production admission"}))
	quit(0 if failures == 0 and blocks == expected_nodes and triangles == 82594 else 1)

func run() -> void:
	test_numeric_contract()
	var args := OS.get_cmdline_user_args()
	if args.size() != 2 and args.size() != 5:
		check(false, "expected compact dir and expanded json, optionally exact external nodes bytes digest")
		report(0, 0, 0, 0)
		return
	if args.size() == 5:
		if not args[2].is_valid_int() or not args[3].is_valid_int():
			check(false, "invalid independent expected counts")
			report(0, 0, 0, 0)
			return
		expected_nodes = int(args[2])
		expected_bytes = int(args[3])
		expected_digest = args[4]
		if expected_nodes < 3 or expected_nodes > 200 or expected_bytes <= 0 or expected_bytes > 16000000 or expected_digest.length() != 64 or not expected_digest.is_valid_hex_number(false):
			check(false, "invalid independent package parameters")
			report(0, 0, 0, 0)
			return
	var expanded: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[1]))
	if not expanded is Dictionary or not expanded.get("blocks") is Array or expanded["blocks"].size() != expected_nodes or not expanded.get("source") is Dictionary:
		check(false, "expanded JSON shape or external block count")
		report(0, 0, 0, 0)
		return
	var reader := Reader.new()
	check(not reader.open_package(args[0], expanded.source, "0".repeat(64), expected_nodes, expected_bytes), "reject wrong manifest digest")
	var opened: bool = reader.open_package(args[0], expanded.source, expected_digest, expected_nodes, expected_bytes)
	check(opened, "open reproducible manifest from previous independent CI run")
	if not opened:
		report(0, 0, 0, 0)
		return
	var blocks: int = 0
	var vertices: int = 0
	var water_vertices: int = 0
	var triangles: int = 0
	for i in range(expected_nodes):
		var row: Dictionary = reader.next_block()
		if row.is_empty():
			check(false, "missing block " + str(i))
			break
		var label: String = str(row.name)
		var reference: Dictionary = expanded.blocks[i]
		check(row.name == reference.name and row.kind == reference.kind, label + " identity")
		for key in ["positions", "normals", "colors", "uv", "indices"]:
			compare_stream(row[key], reference[key], key == "indices", label + " compact " + key)
		var mesh: ArrayMesh = Builder.make_surface(row)
		if mesh == null or mesh.get_surface_count() != 1:
			check(false, label + " ArrayMesh creation")
			continue
		var arrays: Array = mesh.surface_get_arrays(0)
		if arrays.size() != Mesh.ARRAY_MAX:
			check(false, label + " ArrayMesh readback shape")
			continue
		var n: int = int(row.positions.size() / 3)
		var water: bool = row.kind != "terrain"
		var format: int = mesh.surface_get_format(0)
		var positions: Variant = arrays[Mesh.ARRAY_VERTEX]
		var normals: Variant = arrays[Mesh.ARRAY_NORMAL]
		var colors: Variant = arrays[Mesh.ARRAY_COLOR]
		var uv: Variant = arrays[Mesh.ARRAY_TEX_UV]
		var indices: Variant = arrays[Mesh.ARRAY_INDEX]
		var uv2: Variant = arrays[Mesh.ARRAY_TEX_UV2]
		var masks: Variant = arrays[Mesh.ARRAY_CUSTOM0]
		var shape_ok: bool = positions is PackedVector3Array and normals is PackedVector3Array and colors is PackedColorArray and uv is PackedVector2Array and indices is PackedInt32Array
		check(shape_ok, label + " base types")
		if not shape_ok:
			continue
		shape_ok = positions.size() == n and normals.size() == n and colors.size() == n and uv.size() == n and indices.size() == row.indices.size()
		check(shape_ok, label + " base lengths")
		if not shape_ok:
			continue
		if water:
			for key in ["depth", "flow", "masks"]:
				compare_stream(row[key], reference[key], key == "masks", label + " compact " + key)
			var channels_ok: bool = uv2 is PackedVector2Array and masks is PackedByteArray
			check(channels_ok, label + " UV2/CUSTOM0 types")
			if not channels_ok:
				continue
			channels_ok = uv2.size() == n and masks.size() == n * 4
			check(channels_ok, label + " UV2/CUSTOM0 lengths")
			if not channels_ok:
				continue
			check((format & Mesh.ARRAY_FORMAT_TEX_UV2) != 0 and (format & Mesh.ARRAY_FORMAT_CUSTOM0) != 0, label + " channel presence flags")
			check(((format >> Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) & 7) == Mesh.ARRAY_CUSTOM_RGBA8_UNORM, label + " RGBA8_UNORM format")
			water_vertices += n
		else:
			check((format & Mesh.ARRAY_FORMAT_TEX_UV2) == 0 and (format & Mesh.ARRAY_FORMAT_CUSTOM0) == 0, label + " no water channels on terrain")
		for j in range(n):
			var p: Vector3 = positions[j]
			var normal: Vector3 = normals[j]
			var color: Color = colors[j]
			var t: Vector2 = uv[j]
			measure("position", p.distance_to(Vector3(row.positions[j*3], row.positions[j*3+1], row.positions[j*3+2])), 0.0001, label)
			measure("normal", normal.distance_to(Vector3(row.normals[j*3], row.normals[j*3+1], row.normals[j*3+2])), 0.002, label)
			var expected_color := Vector3(row.colors[j*3], row.colors[j*3+1], row.colors[j*3+2])
			var color_error: float = maxf(maxf(absf(color.r-expected_color.x), absf(color.g-expected_color.y)), maxf(absf(color.b-expected_color.z), absf(color.a-1.0)))
			measure("color", color_error, 1.0/255.0 + 0.00001, label)
			measure("uv", t.distance_to(Vector2(row.uv[j*2], row.uv[j*2+1])), 0.0001, label)
			if water:
				var d: Vector2 = uv2[j]
				measure("uv2", d.distance_to(Vector2(reference.uv2[j*2], reference.uv2[j*2+1])), 0.0001, label)
				for k in range(4):
					check(masks[j*4+k] == int(reference.masks[j*4+k]), label + " mask byte")
		for j in range(indices.size()):
			check(indices[j] == int(reference.indices[j]), label + " index")
		blocks += 1
		vertices += n
		triangles += int(indices.size() / 3)
	check(reader.finish(), "all compact streams consumed")
	reader.close()
	check(blocks == expected_nodes and triangles == 82594 and water_vertices > 0, "complete expected geometry")
	report(blocks, vertices, water_vertices, triangles)

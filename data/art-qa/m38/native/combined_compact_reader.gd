# ART compact reader. One block expanded at a time; host owns trust.
extends RefCounted

const FORMAT := "M38-COMPACT-NATIVE-LE"
const SPACE := "world XYZ, Y up; identity MeshInstance transform"
const KINDS := ["terrain", "lake", "rivers"]
const MAX_BINARY := 16000000
var descriptor: Dictionary = {}
var _binary := PackedByteArray()
var _next := 0
var _cursor := 0
var _failed := false
var _seen := {}
var _totals := {"terrain": 0, "lake": 0, "rivers": 0}

static func _integer(v: Variant, lo: int, hi: int) -> bool:
	return (typeof(v) == TYPE_INT or typeof(v) == TYPE_FLOAT) and is_finite(float(v)) and float(v) == floorf(float(v)) and v >= lo and v <= hi

static func _read_bounded(path: String, cap: int) -> PackedByteArray:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null or f.get_length() <= 0 or f.get_length() > cap:
		return PackedByteArray()
	var length := f.get_length()
	var b := f.get_buffer(length)
	f.close()
	return b if b.size() == length else PackedByteArray()

static func _sha256(b: PackedByteArray) -> String:
	var ctx := HashingContext.new()
	if ctx.start(HashingContext.HASH_SHA256) != OK or ctx.update(b) != OK:
		return ""
	return ctx.finish().hex_encode()

static func _parse(b: PackedByteArray) -> Dictionary:
	var parsed: Variant = JSON.parse_string(b.get_string_from_utf8())
	return parsed if parsed is Dictionary else {}

# Expected manifest digest must be independently obtained by host.
func open_package(dir: String, expected_source: Dictionary, manifest_sha256: String, expected_nodes: int, expected_bytes: int) -> bool:
	close()
	if manifest_sha256.length() != 64 or expected_source.is_empty() or expected_nodes < 3 or expected_nodes > 200 or expected_bytes <= 0 or expected_bytes > MAX_BINARY:
		return false
	var manifest_bytes := _read_bounded(dir.path_join("manifest.json"), 65536)
	if manifest_bytes.is_empty() or _sha256(manifest_bytes) != manifest_sha256:
		return false
	var m := _parse(manifest_bytes)
	if m.get("schema") != 1 or m.get("format") != FORMAT or m.get("reviewOnly") != true or m.get("nativeAcceptance") != false or m.get("source") != expected_source:
		return false
	var outputs: Variant = m.get("outputs")
	if not outputs is Array or outputs.size() != 2:
		return false
	var content := {}
	for i in range(2):
		var row: Variant = outputs[i]
		var filename: String = ["combined-native.json", "combined-native.bin"][i]
		var cap := 262144 if i == 0 else MAX_BINARY
		if not row is Dictionary or row.get("path") != filename or not _integer(row.get("bytes"), 1, cap) or not row.get("sha256") is String:
			return false
		var b := _read_bounded(dir.path_join(filename), cap)
		if b.size() != int(row["bytes"]) or _sha256(b) != row["sha256"]:
			return false
		content[filename] = b
	var d := _parse(content["combined-native.json"])
	var binary: PackedByteArray = content["combined-native.bin"]
	if d.get("schema") != 1 or d.get("format") != FORMAT or d.get("reviewOnly") != true or d.get("nativeAcceptance") != false or d.get("coordinateSpace") != SPACE or d.get("winding") != "Godot clockwise" or d.get("source") != expected_source:
		return false
	if d.get("bytes") != expected_bytes or binary.size() != expected_bytes or binary.size() % 4 != 0:
		return false
	var rows: Variant = d.get("blocks")
	var materials: Variant = d.get("materials")
	var stats: Variant = d.get("stats")
	if not rows is Array or rows.size() != expected_nodes or not materials is Array or materials.size() != 3 or not stats is Dictionary:
		return false
	if stats != m.get("stats") or stats.get("nodes") != expected_nodes or stats.get("triangles") != 82594 or stats.get("byKind") != {"terrain": 63792, "lake": 9505, "rivers": 9297}:
		return false
	descriptor = d
	_binary = binary
	return true

func _read_stream(a: Variant, format: String, count: int) -> Array:
	if _failed or not a is Dictionary:
		_failed = true
		return []
	var width := 1 if format == "u8" else (2 if format == "u16" else 4)
	var offset := ((_cursor + 3) >> 2) << 2
	var length := count * width
	if a.get("format") != format or a.get("offset") != offset or a.get("length") != length or a.get("count") != count or offset + length > _binary.size():
		_failed = true
		return []
	for i in range(_cursor, offset):
		if _binary[i] != 0:
			_failed = true
			return []
	var out: Array = []
	out.resize(count)
	for i in range(count):
		var o := offset + i * width
		match format:
			"f32":
				var value := _binary.decode_float(o)
				if not is_finite(value):
					_failed = true
					return []
				out[i] = value
			"u16": out[i] = _binary.decode_u16(o)
			"u32": out[i] = _binary.decode_u32(o)
			"u8": out[i] = _binary[o]
			_:
				_failed = true
				return []
	_cursor = offset + length
	return out

func next_block() -> Dictionary:
	if _failed or descriptor.is_empty() or _next >= descriptor["blocks"].size():
		return {}
	var b: Variant = descriptor["blocks"][_next]
	if not b is Dictionary:
		_failed = true
		return {}
	var kind: Variant = b.get("kind")
	var name_value: Variant = b.get("name")
	if kind not in KINDS or not name_value is String or name_value.is_empty() or name_value.length() > 64 or _seen.has(name_value) or b.get("material") != KINDS.find(kind) or not _integer(b.get("vertices"), 3, 100000) or not b.get("attrs") is Dictionary:
		_failed = true
		return {}
	var n := int(b["vertices"])
	var a: Dictionary = b["attrs"]
	var layout := {"positions": 3, "normals": 3, "colors": 3, "uv": 2}
	if kind != "terrain":
		layout.merge({"depth": 1, "flow": 2, "masks": 4})
	if a.size() != layout.size() + 1:
		_failed = true
		return {}
	var out := {"name": name_value, "kind": kind, "material": b["material"], "min": b.get("min"), "max": b.get("max")}
	for key in layout:
		out[key] = _read_stream(a.get(key), "u8" if key == "masks" else "f32", n * int(layout[key]))
	var ix: Variant = a.get("indices")
	if _failed or not ix is Dictionary or not _integer(ix.get("count"), 3, 600000) or int(ix["count"]) % 3 != 0:
		_failed = true
		return {}
	out["indices"] = _read_stream(ix, "u16" if n <= 65536 else "u32", int(ix["count"]))
	if _failed:
		return {}
	if kind != "terrain":
		var uv2: Array = []
		uv2.resize(n * 2)
		for i in range(n):
			var x := float(out["flow"][i*2])
			var z := float(out["flow"][i*2+1])
			uv2[i*2] = out["depth"][i]
			uv2[i*2+1] = sqrt(x*x + z*z)
		out["uv2"] = uv2
	_totals[kind] += int(int(ix["count"]) / 3)
	_seen[name_value] = true
	_next += 1
	return out

func finish() -> bool:
	if _failed or descriptor.is_empty() or _next != descriptor["blocks"].size() or _totals != descriptor["stats"]["byKind"] or (((_cursor + 3) >> 2) << 2) != _binary.size():
		return false
	for i in range(_cursor, _binary.size()):
		if _binary[i] != 0:
			return false
	return true

func close() -> void:
	descriptor = {}
	_binary = PackedByteArray()
	_next = 0
	_cursor = 0
	_failed = false
	_seen.clear()
	_totals = {"terrain": 0, "lake": 0, "rivers": 0}

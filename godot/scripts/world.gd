## WORLD W-B1: builds the world exported from shared/ (scripts/godot-export.mts): terrain heightmap, lake,
## harvest trees + decorative forest, rocks and finished village buildings, each with a Jolt collider where the game
## has one (building footprints = the same circles as shared/world/village-solids.ts).
class_name TfWorld
extends Node3D

const CHUNK := 50 # cells per terrain chunk side
## [sample step, visible from (m), visible to (m, 0 = no limit)] — distances from the camera to the chunk's AABB
const LODS := [[1, 0.0, 160.0], [5, 160.0, 450.0], [25, 450.0, 0.0]]

var meta: Dictionary = {}
var n := 0
var cell := 2.0
var half := 800.0
var heights := PackedFloat32Array()
var water_level := 0.0
## M1d: centre of the exported area (0, 0 for a whole world; the Golden Scene window is off-centre: meta.origin)
var ox := 0.0
var oz := 0.0
## W-B3: distance LOD for terrain chunks (main.gd --nolod turns it off for measurements)
var lod := true


func load_world(base: String) -> bool:
	var f := FileAccess.open(base + ".json", FileAccess.READ)
	if f == null:
		push_error("world: cannot open %s.json" % base)
		return false
	meta = JSON.parse_string(f.get_as_text())
	n = int(meta.n)
	cell = float(meta.cell)
	half = float(meta.half)
	water_level = float(meta.waterLevel)
	if meta.has("origin"):
		ox = float(meta.origin[0])
		oz = float(meta.origin[1])
	var hfile := base.get_base_dir() + "/" + str(meta.heightFile) if meta.has("heightFile") else base.replace("/world-", "/height-")
	var hb := FileAccess.get_file_as_bytes(hfile + ".bin")
	if hb.size() != n * n * 2:
		push_error("world: height file has %d bytes, want %d" % [hb.size(), n * n * 2])
		return false
	heights.resize(n * n)
	var h_min := float(meta.hMin)
	var h_step := float(meta.hStep)
	for i in n * n:
		heights[i] = h_min + float(hb.decode_u16(i * 2)) * h_step
	return true


## Bilinear ground height, the same samples the game exported (≤ quantisation step off the game's heightAt).
func height_at(x: float, z: float) -> float:
	var fx := clampf((x - ox + half) / cell, 0.0, n - 1.001)
	var fz := clampf((z - oz + half) / cell, 0.0, n - 1.001)
	var ix := int(fx)
	var iz := int(fz)
	var tx := fx - ix
	var tz := fz - iz
	var a := heights[iz * n + ix]
	var b := heights[iz * n + ix + 1]
	var c := heights[(iz + 1) * n + ix]
	var d := heights[(iz + 1) * n + ix + 1]
	return lerpf(lerpf(a, b, tx), lerpf(c, d, tx), tz)


func build() -> void:
	_build_environment()
	_build_terrain()
	_build_water()
	_build_trees()
	_build_rocks()
	_build_buildings()


func _build_environment() -> void:
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color(0.36, 0.56, 0.86)
	sm.sky_horizon_color = Color(0.75, 0.84, 0.92)
	sm.ground_horizon_color = Color(0.62, 0.68, 0.6)
	sky.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.45
	env.fog_enabled = true
	env.fog_light_color = Color(0.75, 0.83, 0.9)
	env.fog_density = 0.0016
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 0.8
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, -35, 0)
	sun.light_energy = 1.05
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 90.0
	add_child(sun)


func _ground_color(h: float, slope: float) -> Color:
	if h < water_level - 0.4:
		return Color(0.12, 0.2, 0.2) # lake bed under the water
	if h < water_level + 0.6:
		return Color(0.76, 0.7, 0.5) # shore sand
	if slope > 0.3:
		return Color(0.47, 0.45, 0.42) # rock
	if slope > 0.12:
		return Color(0.45, 0.36, 0.24) # dirt
	var t := clampf((h - water_level) / 30.0, 0.0, 1.0)
	return Color(0.32, 0.52, 0.22).lerp(Color(0.42, 0.55, 0.28), t)


func _build_terrain() -> void:
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.95
	var chunks := int(ceil(float(n - 1) / CHUNK))
	# W-B3: three detail levels per 100 m chunk (every 1st / 5th / 25th sample), swapped by camera distance
	# (visibility_range): far chunks cost 1/25 and 1/625 of the triangles (numbers in README).
	for cz in chunks:
		for cx in chunks:
			var w := mini(CHUNK, n - 1 - cx * CHUNK)
			var d := mini(CHUNK, n - 1 - cz * CHUNK)
			var levels: Array = LODS if lod else [[1, 0.0, 0.0]]
			for li in levels.size():
				var lv: Array = levels[li]
				var mi := MeshInstance3D.new()
				mi.mesh = _chunk_mesh(cx * CHUNK, cz * CHUNK, w, d, int(lv[0]))
				mi.material_override = mat
				mi.visibility_range_begin = float(lv[1])
				mi.visibility_range_end = float(lv[2])
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if li > 0 else GeometryInstance3D.SHADOW_CASTING_SETTING_ON
				add_child(mi)
	# collision: one Jolt heightfield over the whole map (cell-spaced samples, centred on the origin)
	var hs := HeightMapShape3D.new()
	hs.map_width = n
	hs.map_depth = n
	hs.map_data = heights
	var body := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	cs.shape = hs
	body.add_child(cs)
	body.scale = Vector3(cell, 1.0, cell)
	body.position = Vector3(ox, 0.0, oz)
	add_child(body)


func _chunk_mesh(x0: int, z0: int, w: int, d: int, step := 1) -> ArrayMesh:
	var verts := PackedVector3Array()
	var norms := PackedVector3Array()
	var cols := PackedColorArray()
	var idx := PackedInt32Array()
	var wn := w / step
	var dn := d / step
	for j in dn + 1:
		for i in wn + 1:
			var ix := x0 + i * step
			var iz := z0 + j * step
			var h := heights[iz * n + ix]
			var hl := heights[iz * n + maxi(ix - 1, 0)]
			var hr := heights[iz * n + mini(ix + 1, n - 1)]
			var hd := heights[maxi(iz - 1, 0) * n + ix]
			var hu := heights[mini(iz + 1, n - 1) * n + ix]
			var nrm := Vector3(hl - hr, 2.0 * cell, hd - hu).normalized() # (normals from the full-resolution neighbours)
			verts.append(Vector3(ox - half + ix * cell, h, oz - half + iz * cell))
			norms.append(nrm)
			cols.append(_ground_color(h, 1.0 - nrm.y).srgb_to_linear()) # vertex colours are linear in the compatibility renderer
	for j in dn:
		for i in wn:
			var a := j * (wn + 1) + i
			var b := a + 1
			var c := a + (wn + 1)
			var e := c + 1
			idx.append_array([a, b, c, b, e, c])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = norms
	arr[Mesh.ARRAY_COLOR] = cols
	arr[Mesh.ARRAY_INDEX] = idx
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m


func _build_water() -> void:
	_build_rivers()
	var lake: Dictionary = meta.lake
	var wm := CylinderMesh.new()
	wm.top_radius = float(meta.lakeRadius) + 6.0
	wm.bottom_radius = wm.top_radius
	wm.height = 0.05
	wm.radial_segments = 96
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.08, 0.24, 0.36, 0.86)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.roughness = 0.08
	mat.metallic = 0.2
	var mi := MeshInstance3D.new()
	mi.mesh = wm
	mi.material_override = mat
	mi.position = Vector3(float(lake.x), water_level, float(lake.z))
	add_child(mi)


## M1d: river water as flat strips along the exported centre lines (meta.rivers: [x, z, surface] points, width m).
## Drawing only: the river bed is already carved into the exported heights.
func _build_rivers() -> void:
	if not meta.has("rivers"):
		return
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.1, 0.28, 0.36, 0.82)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.roughness = 0.1
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	for r in meta.rivers:
		var pts: Array = r.pts
		var hw := float(r.get("width", 6.0)) * 0.5 + 0.6
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in pts.size() - 1:
			var a := Vector3(float(pts[i][0]), float(pts[i][2]), float(pts[i][1]))
			var b := Vector3(float(pts[i + 1][0]), float(pts[i + 1][2]), float(pts[i + 1][1]))
			var d := (b - a)
			d.y = 0.0
			if d.length() < 0.01:
				continue
			var side := Vector3(-d.z, 0.0, d.x).normalized() * hw
			var a0 := a - side
			var a1 := a + side
			var b0 := b - side
			var b1 := b + side
			st.set_normal(Vector3.UP)
			for v in [a0, b0, a1, a1, b0, b1]:
				st.add_vertex(v)
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)


func _mm(mesh: Mesh, color: Color, xforms: Array) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xforms.size()
	for i in xforms.size():
		mm.set_instance_transform(i, xforms[i])
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.9
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = mat
	add_child(mmi)


func _static_cylinder(x: float, z: float, r: float, h: float, base: float) -> void:
	var body := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var sh := CylinderShape3D.new()
	sh.radius = r
	sh.height = h
	cs.shape = sh
	body.add_child(cs)
	body.position = Vector3(x, base + h * 0.5, z)
	add_child(body)


func _build_trees() -> void:
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.18
	trunk.bottom_radius = 0.3
	trunk.height = 3.2
	trunk.radial_segments = 6
	var crown := CylinderMesh.new()
	crown.top_radius = 0.0
	crown.bottom_radius = 1.8
	crown.height = 3.6
	crown.radial_segments = 7
	var t_x := []
	var c_x := []
	var all: Array = []
	for t in meta.trees:
		all.append([float(t[0]), float(t[1]), 1.0, 0.0])
	for t in meta.deco:
		all.append([float(t[0]), float(t[1]), float(t[2]), float(t[3])])
	for t in all:
		var x: float = t[0]
		var z: float = t[1]
		var s: float = t[2]
		var y := height_at(x, z)
		var basis := Basis(Vector3.UP, t[3]).scaled(Vector3(s, s, s))
		t_x.append(Transform3D(basis, Vector3(x, y + 1.6 * s, z)))
		c_x.append(Transform3D(basis, Vector3(x, y + 3.6 * s, z)))
		c_x.append(Transform3D(basis.scaled(Vector3(0.72, 0.8, 0.72)), Vector3(x, y + 5.4 * s, z)))
		_static_cylinder(x, z, 0.32, 7.0, y - 0.5) # the same trunk the web client sweeps against (shared/physics/sweep.ts)
	_mm(trunk, Color(0.38, 0.26, 0.16), t_x)
	_mm(crown, Color(0.16, 0.36, 0.17), c_x)


func _build_rocks() -> void:
	var rock := SphereMesh.new()
	rock.radius = 0.8
	rock.height = 1.1
	rock.radial_segments = 8
	rock.rings = 4
	var xs := []
	for r in meta.rocks:
		var x := float(r[0])
		var z := float(r[1])
		var y := height_at(x, z)
		xs.append(Transform3D(Basis(Vector3.UP, x * 0.7 + z), Vector3(x, y + 0.2, z)))
		var body := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var sh := SphereShape3D.new()
		sh.radius = 0.75
		cs.shape = sh
		body.add_child(cs)
		body.position = Vector3(x, y, z)
		add_child(body)
	_mm(rock, Color(0.36, 0.35, 0.33), xs)


func _build_buildings() -> void:
	var wall_mat := StandardMaterial3D.new()
	wall_mat.albedo_color = Color(0.62, 0.47, 0.3)
	var roof_mat := StandardMaterial3D.new()
	roof_mat.albedo_color = Color(0.5, 0.22, 0.16)
	for b in meta.buildings:
		var r := float(b.r)
		if r <= 0.0:
			continue
		var x := float(b.x)
		var z := float(b.z)
		var y := height_at(x, z)
		var node := Node3D.new()
		node.position = Vector3(x, y, z)
		node.rotation.y = float(b.rot)
		var side := r * 1.5
		var wall_h := 2.6 if r > 1.5 else 1.2
		var walls := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(side, wall_h + 1.0, side)
		walls.mesh = bm
		walls.material_override = wall_mat
		walls.position.y = (wall_h + 1.0) * 0.5 - 1.0
		node.add_child(walls)
		if r > 1.5:
			var roof := MeshInstance3D.new()
			var pm := PrismMesh.new()
			pm.size = Vector3(side + 0.6, 1.6, side + 0.6)
			roof.mesh = pm
			roof.material_override = roof_mat
			roof.position.y = wall_h + 0.8
			node.add_child(roof)
		add_child(node)
		_static_cylinder(x, z, r, 8.0, y - 1.0) # footprint circle = shared/world/village-solids.ts SOLID_R

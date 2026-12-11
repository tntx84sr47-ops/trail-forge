# Review-only approximate mapping of existing models.ts village material recipe.
# No production shader or world lighting coordinator; UV/class channels from pinned source.
extends RefCounted
var checks: int = 0
var failures: Array[String] = []

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures.append(label)

func run(layer: Node3D, hour: float, folder: String, frames: int, shot: Callable) -> Dictionary:
	var result := {"scope":"existing village material recipe approximate native software mapping; no bump, live wall tint, local lights, or production parity","visualAccepted":false,"deviceAccepted":false}
	var shader := Shader.new()
	shader.code = """
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D wood : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D stone : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D roof : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D thatch : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D metal : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
varying float surface_class;
void vertex() {
	// Restore discrete class at vertices before interpolation, not per fragment.
	surface_class=round(UV2.x);
}
void fragment() {
	float k=surface_class;
	vec3 t;
	if(k<0.5) { t=texture(wood,UV).rgb; }
	else if(k<1.5) { t=texture(stone,UV).rgb; }
	else if(k<2.5) { t=texture(roof,UV).rgb; }
	else if(k<3.5) { t=texture(thatch,UV).rgb; }
	else { t=texture(metal,UV).rgb; }
	float l=dot(t,vec3(0.2126,0.7152,0.0722));
	ALBEDO=COLOR.rgb*mix(vec3(0.76),vec3(1.45),clamp(l*2.5,0.0,1.0));
	ROUGHNESS=0.91;
	METALLIC=0.015;
}
"""
	var main := ShaderMaterial.new()
	main.shader=shader
	for pair in [["wood","wood_planks"],["stone","stone_wall"],["roof","wood_shingles"],["thatch","thatch"],["metal","metal_sheet"]]:
		var tex: Texture2D=load("res://prop-review/"+pair[1]+".jpg")
		check(tex!=null,"existing texture "+pair[1])
		main.set_shader_parameter(pair[0],tex)
	var plaster: Texture2D=load("res://prop-review/plaster.jpg")
	check(plaster!=null,"existing plaster map")
	var t: float=fposmod(hour/24.0,1.0)
	var night: float=1.0-smoothstep(0.18,0.30,minf(t,1.0-t))
	var rows: Array[Dictionary]=[]
	var hist: Dictionary={}
	var uv2_max_error: float=0.0
	var uv2_max_y: float=0.0
	var compressed_main_surfaces: int=0
	var buildings: int=0
	for node in layer.find_children("*","MeshInstance3D",true,false):
		var m: Mesh=node.mesh
		if m==null or m.get_surface_count()!=3:
			continue
		var names: Array[String]=[]
		for i in range(3):
			var mat: Material=node.get_active_material(i)
			names.append(mat.resource_name if mat!=null else "")
		if not ("main" in names and "wall" in names and "glass" in names):
			continue
		buildings+=1
		for i in range(3):
			var role: String=names[i]
			var original: Material=node.get_active_material(i)
			check(original is StandardMaterial3D,"original building surface "+role)
			if not original is StandardMaterial3D:
				continue
			var replacement: Material
			if role=="main":
				var a: Array=m.surface_get_arrays(i)
				check(a[Mesh.ARRAY_TEX_UV] is PackedVector2Array and a[Mesh.ARRAY_TEX_UV2] is PackedVector2Array and a[Mesh.ARRAY_TEX_UV].size()==a[Mesh.ARRAY_VERTEX].size() and a[Mesh.ARRAY_TEX_UV2].size()==a[Mesh.ARRAY_VERTEX].size(),"imported main UV and class channels")
				if (m.surface_get_format(i) & Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)!=0:
					compressed_main_surfaces+=1
				if a[Mesh.ARRAY_TEX_UV2] is PackedVector2Array:
					for uv in a[Mesh.ARRAY_TEX_UV2]:
						var k: int=roundi(uv.x)
						var error: float=absf(uv.x-float(k))
						uv2_max_error=maxf(uv2_max_error,error)
						uv2_max_y=maxf(uv2_max_y,absf(uv.y))
						# Class is categorical at vertices; the shader exactly rounds it
						# before smooth interpolation. Reject even a small ambiguous drift.
						check(is_finite(uv.x) and is_finite(uv.y) and k>=0 and k<=4 and error<=0.001 and absf(uv.y)<=0.001,"bounded source class encoding")
						hist[str(k)]=int(hist.get(str(k),0))+1
				replacement=main
			elif role=="wall":
				var a: Array=m.surface_get_arrays(i)
				check(a[Mesh.ARRAY_TEX_UV] is PackedVector2Array and a[Mesh.ARRAY_TEX_UV].size()==a[Mesh.ARRAY_VERTEX].size(),"wall UV")
				var wall: StandardMaterial3D=original.duplicate() as StandardMaterial3D
				wall.albedo_texture=plaster
				wall.texture_repeat=true
				wall.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
				wall.roughness=0.91
				wall.metallic=0.015
				replacement=wall
			else:
				var glass: StandardMaterial3D=original.duplicate() as StandardMaterial3D
				glass.vertex_color_use_as_albedo=false
				glass.albedo_color=Color(0.035+0.08*night,0.055+0.045*night,0.075+0.015*night).linear_to_srgb()
				glass.emission_enabled=true
				glass.emission=Color("#ffc060")
				glass.emission_energy_multiplier=0.035+0.85*night
				replacement=glass
			rows.append({"node":node,"mesh":m,"pose":node.global_transform,"surface":i,"role":role,"original":original,"override":node.get_surface_override_material(i),"candidate":replacement})
	check(buildings==12 and rows.size()==36,"12 buildings / 36 existing surfaces")
	check(hist=={"0":12612,"1":31662,"2":10548,"3":11952,"4":2334},"exact decoded source class inventory")
	if failures.is_empty():
		for row in rows:
			if row.role!="glass":
				row.node.set_surface_override_material(row.surface,row.candidate)
		check(await shot.call(folder.path_join("village-textures.png"),frames),"texture capture")
		for row in rows:
			if row.role=="glass":
				row.node.set_surface_override_material(row.surface,row.candidate)
		check(await shot.call(folder.path_join("village-windows.png"),frames),"time-dependent window capture")
	for row in rows:
		row.node.set_surface_override_material(row.surface,row.override)
		check(row.node.mesh==row.mesh and row.node.global_transform==row.pose and row.node.get_active_material(row.surface)==row.original,"original material and geometry restored")
	check(await shot.call(folder.path_join("village-material-restored.png"),frames),"material rollback capture")
	var hashes: Dictionary={}
	for file in ["village-textures.png","village-windows.png","village-material-restored.png"]:
		var h: String=FileAccess.get_sha256(folder.path_join(file))
		check(h.length()==64,"image digest "+file)
		hashes[file]=h
	result.merge({"checks":checks,"failures":failures.slice(0,40),"failure_count":failures.size(),"buildings":buildings,"surfaces":rows.size(),"class_histogram":hist,"uv2_max_class_error":uv2_max_error,"uv2_max_unused_y":uv2_max_y,"compressed_main_surfaces":compressed_main_surfaces,"night_factor":night,"hashes":hashes})
	return result

# Review-only native grid/SDF material input readback and actual matched capture.
# The exact current controller keeps ownership of geometry, collision and water.
extends RefCounted
var checks: int=0
var failures: Array[String]=[]
var max_input_error: float=0.0
func check(ok: bool,label: String) -> void:
	checks+=1
	if not ok:
		failures.append(label)
func digest(b: PackedByteArray) -> String:
	var h:=HashingContext.new()
	if h.start(HashingContext.HASH_SHA256)!=OK or h.update(b)!=OK:
		return ""
	return h.finish().hex_encode()
func texture_readback(im: Image,label: String) -> ImageTexture:
	if im==null or im.is_empty():
		check(false,label+" image")
		return null
	var t:=ImageTexture.create_from_image(im)
	var got: Image=t.get_image()
	if got==null or got.is_empty():
		check(false,label+" no readback")
		return null
	got.convert(im.get_format())
	check(got.get_size()==im.get_size() and got.get_data()==im.get_data(),label+" exact readback bytes")
	return t
func grid_value(splat: PackedByteArray,tint: PackedByteArray,ix: int,iz: int,k: int) -> float:
	var i: int=(iz*251+ix)*3
	return float(splat[i+k])/255.0 if k<3 else tint.decode_float((i+k-3)*4)
func run(world: TfWorld,swap: RefCounted,dir: String,folder: String,frames: int,shot: Callable) -> Dictionary:
	var result: Dictionary={"scope":"review-only source-derived world XZ material textures, per-fragment interpolation; no exact web shader, production, visual or device acceptance","visualAccepted":false,"deviceAccepted":false}
	var raw: Variant=JSON.parse_string(FileAccess.get_file_as_string(dir.path_join("native-material-inputs-manifest.json")))
	var side: PackedByteArray=FileAccess.get_file_as_bytes(dir.path_join("native-material-inputs-f32.bin"))
	var splat: PackedByteArray=FileAccess.get_file_as_bytes(dir.path_join("grid-splat.bin"))
	var tint: PackedByteArray=FileAccess.get_file_as_bytes(dir.path_join("grid-tint-f32.bin"))
	var sdf: PackedByteArray=FileAccess.get_file_as_bytes(dir.path_join("ground-rgba.bin"))
	check(raw is Dictionary and raw.get("blocks") is Array,"sidecar manifest")
	check(side.size()==826104 and digest(side)=="c0533b1e4b8c4612877fb2c01a29ebb0dc185276c62fa91946c57555d32727d1","exact source sidecar bytes")
	check(splat.size()==189003 and digest(splat)=="fc8b6cfb9f2771ce29bed5ab3fe31be331ea109d19dafbc6ea345fd04dafabb7","exact source splat bytes")
	check(tint.size()==756012 and digest(tint)=="a906df1f34827954e701d6edda59045db565080ef4bb307db77b7d1a1a946b57","exact source tint bytes")
	check(sdf.size()==4194304 and digest(sdf)=="50cc36a2462641d694186cf4f98f8b8120682e5945c334df4b1d3ad328bbb176","exact authored road/river SDF")
	var root: Node=world.get_node_or_null("M38CombinedReview")
	var state: Dictionary=swap.get_review_state()
	check(root!=null and state.get("terrain_blocks")==25 and state.get("water_blocks")==17 and state.get("terrain")==true and state.get("dynamic_water")==true,"existing selected M38 candidate")
	if not failures.is_empty():
		result.merge({"checks":checks,"failure_count":failures.size(),"failures":failures})
		return result
	check(raw.blocks.size()==25 and raw.total_vertices==34421 and raw.sha256==digest(side),"manifest inventory")
	var snapshots: Array[Dictionary]=[]
	var used: Dictionary={}
	var vertices: int=0
	var on_grid: int=0
	var off_grid: int=0
	var cursor: int=0
	for row in raw.blocks:
		var node: MeshInstance3D=root.get_node_or_null("M38_"+str(row.name)) as MeshInstance3D
		check(node!=null and not used.has(row.name),"exact candidate node "+str(row.name))
		if node==null or used.has(row.name):
			continue
		used[row.name]=true
		var m: Mesh=node.mesh
		check(m!=null and m.get_surface_count()==1 and node.visible,"existing selected mesh")
		if m==null or m.get_surface_count()!=1:
			continue
		var a: Array=m.surface_get_arrays(0)
		var p: PackedVector3Array=a[Mesh.ARRAY_VERTEX]
		var uv: PackedVector2Array=a[Mesh.ARRAY_TEX_UV]
		var off: int=int(row.offset)
		var size: int=int(row.bytes)
		check(p.size()==int(row.vertexCount) and uv.size()==p.size() and off==cursor and size==p.size()*24 and off+size<=side.size(),"exact sidecar block length")
		if p.size()!=int(row.vertexCount) or uv.size()!=p.size() or off!=cursor or size!=p.size()*24 or off+size>side.size():
			continue
		check(digest(side.slice(off,off+size))==row.sha256,"block digest")
		check(digest(p.to_byte_array())==row.positions_f32_sha256,"actual native f32 position digest")
		for i in range(p.size()):
			var v: Vector3=p[i]
			check(absf(uv[i].x-v.x)<0.001 and absf(uv[i].y+v.z)<0.001,"original terrain UV")
			var x: float=(v.x+82.0)/2.0
			var z: float=(v.z+302.0)/2.0
			check(x>=0.0 and x<=250.0 and z>=0.0 and z<=250.0,"material grid bounds")
			if x<0.0 or x>250.0 or z<0.0 or z>250.0:
				continue
			var ix: int=mini(floori(x),249)
			var iz: int=mini(floori(z),249)
			var fx: float=x-ix
			var fz: float=z-iz
			if x==floorf(x) and z==floorf(z):
				on_grid+=1
			else:
				off_grid+=1
			for k in range(6):
				var wanted: float=lerpf(lerpf(grid_value(splat,tint,ix,iz,k),grid_value(splat,tint,ix+1,iz,k),fx),lerpf(grid_value(splat,tint,ix,iz+1,k),grid_value(splat,tint,ix+1,iz+1,k),fx),fz)
				var stored: float=side.decode_float(off+i*24+k*4)
				var error: float=absf(wanted-stored)
				max_input_error=maxf(max_input_error,error)
				check(is_finite(stored) and error<=0.000002,"source texture vs native sidecar value")
		vertices+=p.size()
		cursor+=size
		snapshots.append({"node":node,"mesh":m,"material":node.material_override,"pose":node.global_transform})
	check(vertices==34421 and on_grid==33805 and off_grid==616 and cursor==side.size() and snapshots.size()==25,"all actual native input channels")
	# Snapshot every water node, exact material reference and transform. No water mutation.
	var water: Array[Dictionary]=[]
	for node in root.get_children():
		if node is MeshInstance3D and not used.has(str(node.name).trim_prefix("M38_")):
			water.append({"node":node,"mesh":node.mesh,"material":node.material_override,"pose":node.global_transform,"visible":node.visible})
	check(water.size()==17,"all 17 water blocks")
	var sim:=Image.create_from_data(251,251,false,Image.FORMAT_RGB8,splat)
	var tim:=Image.create_from_data(251,251,false,Image.FORMAT_RGBF,tint)
	var dim:=Image.create_from_data(1024,1024,false,Image.FORMAT_RGBA8,sdf)
	var s_tex:=texture_readback(sim,"splat")
	var t_tex:=texture_readback(tim,"tint")
	var d_tex:=texture_readback(dim,"authored SDF")
	var material:=ShaderMaterial.new()
	material.shader=load("res://m38-review/ground_material_probe.gdshader")
	check(material.shader!=null,"review shader")
	material.set_shader_parameter("splat_grid",s_tex)
	material.set_shader_parameter("tint_grid",t_tex)
	material.set_shader_parameter("ground_sdf",d_tex)
	for pair in [["grass_tex","grass_meadow"],["dirt_tex","dirt_diff"],["rock_tex","rock_diff"],["sand_tex","sand_diff"],["grass_nor","grass_meadow_nor"],["dirt_nor","dirt_nor"]]:
		var tex: Texture2D=load("res://prop-review/"+pair[1]+".jpg")
		check(tex!=null,"existing texture "+pair[1])
		material.set_shader_parameter(pair[0],tex)
	check(absf(world.meta.waterLevel-4.109794130613858)<0.000001,"same water level")
	material.set_shader_parameter("water_y",float(world.meta.waterLevel))
	if failures.is_empty():
		for row in snapshots:
			row.node.material_override=material
		check(await shot.call(folder.path_join("ground-material.png"),frames),"actual ground material capture")
		material.set_shader_parameter("mode",1)
		check(await shot.call(folder.path_join("ground-source-mask.png"),frames),"actual source mask capture")
		for row in snapshots:
			row.node.material_override=row.material
	for row in snapshots:
		check(row.node.mesh==row.mesh and row.node.global_transform==row.pose and row.node.material_override==row.material,"original terrain preserved")
	for row in water:
		check(row.node.mesh==row.mesh and row.node.global_transform==row.pose and row.node.material_override==row.material and row.node.visible==row.visible,"water unchanged")
	check(swap.get_review_state()==state,"same controller state")
	check(await shot.call(folder.path_join("ground-material-restored.png"),frames),"ground rollback capture")
	var hashes: Dictionary={}
	for file in ["ground-material.png","ground-source-mask.png","ground-material-restored.png"]:
		var h: String=FileAccess.get_sha256(folder.path_join(file))
		check(h.length()==64,"image hash "+file)
		hashes[file]=h
	result.merge({"checks":checks,"failure_count":failures.size(),"failures":failures.slice(0,40),"vertices":vertices,"on_grid":on_grid,"off_grid":off_grid,"max_input_error":max_input_error,"terrain_blocks":snapshots.size(),"water_blocks":water.size(),"hashes":hashes})
	return result

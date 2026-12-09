# Godot 4 review helper; copy into the review project, do not enable globally.
# Load explicit mip payload, not the base PNG. No scene or shared material mutation.
extends RefCounted

static func load_chain(path: String, size: int) -> ImageTexture:
	if size != 256 and size != 512:
		push_error("M34: invalid padding atlas dimensions")
		return null
	var data := FileAccess.get_file_as_bytes(path)
	var expected := 0
	var n := size
	while n >= 1:
		expected += n * n * 4
		n = n >> 1
	if data.size() != expected:
		push_error("M34: incomplete explicit RGBA8 mip chain")
		return null
	var img := Image.create_from_data(size, size, true, Image.FORMAT_RGBA8, data)
	if img == null or img.is_empty() or not img.has_mipmaps():
		push_error("M34: engine rejected explicit mip chain")
		return null
	# Deliberately do not call generate_mipmaps() or compress().
	return ImageTexture.create_from_image(img)

static func load_pair(folder: String, size: int) -> Dictionary:
	var normal := load_chain(folder.path_join("normal.rgba8"), size)
	var orm := load_chain(folder.path_join("orm.rgba8"), size)
	if normal == null or orm == null:
		return {}
	return {"normal": normal, "orm": orm}

## WORLD W-B2: the Godot client in a live room — the room protocol of docs/WIRE.md (wire v2), nothing else.
## hello → (createRoom | joinRoom) → room + snap → frames (diff paths) and poses (10 Hz). The server is authoritative:
## this client sends commands (move / look / jump) and draws what comes back. Same coordinates as the web client.
class_name TfNet
extends Node

signal welcomed(player_id: String)
signal room_joined(room: Dictionary)
signal snapshot(state: Dictionary)
signal error(kind: String)

const PROTOCOL := 2

var ws := WebSocketPeer.new()
var url := ""
var name_ := "Godot"
var join_code := ""
var create := false
var player_id := ""
var token := ""
var room: Dictionary = {}
var state: Dictionary = {}
## Latest pose per player id: {x, y, z, yaw, anim, mounted, t}.
var poses: Dictionary = {}
var frames := 0
var seq := 0
var acks := 0
var connected := false
var _opened := false
var _last_move := Vector2(INF, INF)
var _last_look := 0.0
var _looked := false
var _send_t := 0.0


func start(server_url: String, code: String, make_room: bool, player_name := "Godot") -> void:
	url = server_url
	join_code = code
	create = make_room
	name_ = player_name
	# a v1 snapshot is a few hundred KB: the default 64 KB inbound buffer would drop it
	ws.inbound_buffer_size = 16 * 1024 * 1024
	ws.max_queued_packets = 4096
	var err := ws.connect_to_url(url)
	if err != OK:
		error.emit("connect_%d" % err)


func send(msg: Dictionary) -> void:
	if ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		ws.send_text(JSON.stringify(msg))


var log_cmds := false


func command(c: Dictionary) -> void:
	seq += 1
	send({"t": "cmd", "seq": seq, "c": c})
	if log_cmds:
		print(JSON.stringify({"sent": seq, "c": c, "ms": Time.get_ticks_msec()}))


## Called every frame with the local stick (x right, y forward, |v| ≤ 1) and the game yaw (forward = (sin, cos)).
func drive(dt: float, wish: Vector2, game_yaw: float, pitch: float, jump: bool) -> void:
	if room.is_empty():
		return
	_send_t += dt
	if jump:
		command({"type": "jump"})
	if _send_t < 0.1:
		return
	_send_t = 0.0
	if not _looked or absf(wrapf(game_yaw - _last_look, -PI, PI)) > 0.01:
		_looked = true
		_last_look = game_yaw
		command({"type": "look", "yaw": snappedf(game_yaw, 0.001), "pitch": snappedf(clampf(pitch, -1.2, 1.2), 0.001)})
	if wish.distance_to(_last_move) > 0.02:
		_last_move = wish
		command({"type": "move", "x": snappedf(wish.x, 0.01), "z": snappedf(wish.y, 0.01)})


func _process(_dt: float) -> void:
	ws.poll()
	var st := ws.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN and not _opened:
		_opened = true
		connected = true
		send({"t": "hello", "v": PROTOCOL, "name": name_, "profile": "adult", "char": "hero", "tier": "full", "guest": false})
	elif st == WebSocketPeer.STATE_CLOSED and _opened:
		_opened = false
		connected = false
		error.emit("closed_%d" % ws.get_close_code())
	while ws.get_available_packet_count() > 0:
		var txt := ws.get_packet().get_string_from_utf8()
		var m = JSON.parse_string(txt)
		if typeof(m) == TYPE_DICTIONARY:
			_on_message(m)


func _on_message(m: Dictionary) -> void:
	match str(m.get("t", "")):
		"welcome":
			player_id = str(m.playerId)
			token = str(m.get("token", ""))
			welcomed.emit(player_id)
			if create:
				send({"t": "createRoom", "name": "Godot pilot", "mode": "family", "map": "moontrail", "temp": true, "worldV": 1})
			elif join_code != "":
				send({"t": "joinRoom", "code": join_code})
		"room":
			var first := room.is_empty()
			room = m.room
			if first:
				room_joined.emit(room)
		"snap":
			state = m.state
			snapshot.emit(state)
		"frame":
			_apply_frame(m)
			frames += 1
		"poses":
			var now := Time.get_ticks_msec()
			for p in m.list:
				var d: Dictionary = p
				d["t"] = now
				poses[str(d.i)] = d
		"ack":
			acks += 1
			if log_cmds:
				print(JSON.stringify({"ack": m.get("seq")}))
		"reject":
			if log_cmds:
				print(JSON.stringify({"reject": m.get("seq"), "reason": m.get("reason")}))
		"error":
			error.emit(str(m.get("k", "?")))


## docs/WIRE.md §4: first every `del` path, then every `set`; "" replaces the whole state; array indices are keys.
func _apply_frame(f: Dictionary) -> void:
	for p in f.get("del", []):
		var w := _walk(str(p))
		if w.is_empty():
			continue
		var node = w[0]
		var k: String = w[1]
		if node is Dictionary:
			node.erase(k)
		elif node is Array and int(k) < node.size():
			if int(k) == node.size() - 1:
				node.pop_back()
			else:
				node[int(k)] = null
	for pv in f.get("set", []):
		var path := str(pv[0])
		if path == "":
			state = pv[1]
			continue
		var w := _walk(path)
		if w.is_empty():
			continue
		var node = w[0]
		var k: String = w[1]
		if node is Dictionary:
			node[k] = pv[1]
		elif node is Array:
			var i := int(k)
			while node.size() <= i:
				node.append(null)
			node[i] = pv[1]


func _walk(path: String) -> Array:
	var keys := path.split("/")
	var node = state
	for i in keys.size() - 1:
		var k := keys[i]
		if node is Dictionary and node.has(k):
			node = node[k]
		elif node is Array and int(k) < node.size():
			node = node[int(k)]
		else:
			return []
	return [node, keys[keys.size() - 1]]


func member_name(id: String) -> String:
	for mm in room.get("members", []):
		if str(mm.id) == id:
			return str(mm.name)
	return id

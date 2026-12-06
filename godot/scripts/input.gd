## WORLD W-B1: one input layer for PC (keyboard + mouse), gamepad and touch, feeding TfHero.wish / yaw / pitch.
## - Keyboard: W A S D / arrows move, Shift sprint, Space jump; mouse: click to capture, move to look, Esc releases.
## - Gamepad: left stick move, right stick look, A / Cross jump, L3 or LB sprint.
## - Touch: left half of the screen is a floating stick (push far = sprint), right half drags to look, the round
##   button bottom-right jumps.
class_name TfInput
extends Control

const MOUSE_SENS := 0.0028
const PAD_LOOK := 2.6
const TOUCH_LOOK := 0.006
const STICK_R := 110.0
const DEAD := 0.18

var hero: TfHero
var stick_id := -1
var stick_origin := Vector2.ZERO
var stick_pos := Vector2.ZERO
var look_id := -1
var look_last := Vector2.ZERO
var touch_seen := false
var jump_center := Vector2.ZERO
const JUMP_R := 70.0


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bind("move_forward", [KEY_W, KEY_UP], JOY_AXIS_LEFT_Y, -1.0)
	_bind("move_back", [KEY_S, KEY_DOWN], JOY_AXIS_LEFT_Y, 1.0)
	_bind("move_left", [KEY_A, KEY_LEFT], JOY_AXIS_LEFT_X, -1.0)
	_bind("move_right", [KEY_D, KEY_RIGHT], JOY_AXIS_LEFT_X, 1.0)
	_bind("look_left", [], JOY_AXIS_RIGHT_X, -1.0)
	_bind("look_right", [], JOY_AXIS_RIGHT_X, 1.0)
	_bind("look_up", [], JOY_AXIS_RIGHT_Y, -1.0)
	_bind("look_down", [], JOY_AXIS_RIGHT_Y, 1.0)
	_bind("jump", [KEY_SPACE], -1, 0.0, [JOY_BUTTON_A])
	_bind("sprint", [KEY_SHIFT], -1, 0.0, [JOY_BUTTON_LEFT_STICK, JOY_BUTTON_LEFT_SHOULDER])


func _bind(action: String, keys: Array, axis: int, axis_sign: float, buttons: Array = []) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action, DEAD)
	for k in keys:
		var e := InputEventKey.new()
		e.physical_keycode = k
		InputMap.action_add_event(action, e)
	if axis >= 0:
		var j := InputEventJoypadMotion.new()
		j.axis = axis
		j.axis_value = axis_sign
		InputMap.action_add_event(action, j)
	for b in buttons:
		var jb := InputEventJoypadButton.new()
		jb.button_index = b
		InputMap.action_add_event(action, jb)


func _unhandled_input(ev: InputEvent) -> void:
	if hero == null:
		return
	if ev is InputEventMouseButton and ev.pressed and not touch_seen:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	elif ev is InputEventKey and ev.pressed and ev.physical_keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif ev is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		hero.yaw -= ev.relative.x * MOUSE_SENS
		hero.pitch -= ev.relative.y * MOUSE_SENS
	elif ev is InputEventScreenTouch:
		touch_seen = true
		_touch(ev)
	elif ev is InputEventScreenDrag:
		_drag(ev)


func _touch(ev: InputEventScreenTouch) -> void:
	var w := get_viewport_rect().size.x
	if ev.pressed:
		if ev.position.distance_to(jump_center) < JUMP_R:
			hero.want_jump = true
		elif ev.position.x < w * 0.5 and stick_id < 0:
			stick_id = ev.index
			stick_origin = ev.position
			stick_pos = ev.position
		elif look_id < 0:
			look_id = ev.index
			look_last = ev.position
	else:
		if ev.index == stick_id:
			stick_id = -1
		if ev.index == look_id:
			look_id = -1
	queue_redraw()


func _drag(ev: InputEventScreenDrag) -> void:
	if ev.index == stick_id:
		stick_pos = ev.position
	elif ev.index == look_id:
		var d: Vector2 = ev.position - look_last
		look_last = ev.position
		hero.yaw -= d.x * TOUCH_LOOK
		hero.pitch -= d.y * TOUCH_LOOK
	queue_redraw()


func _process(dt: float) -> void:
	if hero == null:
		return
	var size := get_viewport_rect().size
	jump_center = Vector2(size.x - 120, size.y - 130)
	var mv := Input.get_vector("move_left", "move_right", "move_back", "move_forward")
	var sprint := Input.is_action_pressed("sprint")
	if stick_id >= 0:
		var d := (stick_pos - stick_origin) / STICK_R
		mv = Vector2(d.x, -d.y).limit_length(1.3)
		sprint = mv.length() > 1.1
		mv = mv.limit_length(1.0)
	if not hero.scripted:
		hero.wish = mv
		hero.sprint = sprint
	if Input.is_action_just_pressed("jump"):
		hero.want_jump = true
	var look := Input.get_vector("look_left", "look_right", "look_up", "look_down")
	hero.yaw -= look.x * PAD_LOOK * dt
	hero.pitch -= look.y * PAD_LOOK * dt * 0.7


func _draw() -> void:
	if not touch_seen:
		return
	draw_circle(jump_center, JUMP_R, Color(1, 1, 1, 0.18))
	draw_arc(jump_center, JUMP_R, 0, TAU, 48, Color(1, 1, 1, 0.5), 3.0)
	if stick_id >= 0:
		draw_arc(stick_origin, STICK_R, 0, TAU, 48, Color(1, 1, 1, 0.45), 3.0)
		draw_circle(stick_origin + (stick_pos - stick_origin).limit_length(STICK_R), 34, Color(1, 1, 1, 0.55))

## WORLD W-B1: the hero — a capsule CharacterBody3D on Godot's built-in Jolt (physics/3d/physics_engine = Jolt), with
## the game's movement numbers (shared/create-game.ts: walk 3.8 m/s, sprint 6.4, jump 6.2, gravity 18; capsule
## r 0.35 × 1.8 m like shared/physics/jolt-world.ts) and a third-person camera on a spring arm.
## Godot's Jolt module drives CharacterBody3D with Jolt bodies; it does not expose Jolt's CharacterVirtual class
## itself (the web / server adapter uses that one) — slopes, steps and wall sliding come from move_and_slide.
class_name TfHero
extends CharacterBody3D

const WALK := 3.8
const SPRINT := 6.4
const JUMP := 6.2
const GRAVITY := 18.0

var yaw := 0.0
var pitch := -0.25
## Movement wish in screen space (x = right, y = forward), set by TfInput each frame; |v| ≤ 1.
var wish := Vector2.ZERO
var sprint := false
## True while a script drives `wish` (tests, --walk screenshots): TfInput leaves wish / sprint alone.
var scripted := false
## W-B2: in a live room the server moves the hero; this client only follows its pose (net_target, feet position).
var net_driven := false
var net_target := Vector3.INF
var want_jump := false
var cam: Camera3D
var arm: SpringArm3D


func _ready() -> void:
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.35
	cap.height = 1.8
	cs.shape = cap
	cs.position.y = 0.9
	add_child(cs)
	floor_snap_length = 0.4
	floor_max_angle = deg_to_rad(50)
	_build_body()
	arm = SpringArm3D.new()
	arm.spring_length = 5.5
	arm.position.y = 1.6
	arm.add_excluded_object(get_rid())
	add_child(arm)
	cam = Camera3D.new()
	cam.fov = 62
	cam.far = 900
	arm.add_child(cam)


## A drawn-only figure for another player in the room (same body, a name above it).
static func make_avatar(label: String) -> Node3D:
	var n := Node3D.new()
	var h := TfHero.new()
	h._build_body_into(n, Color(0.75, 0.33, 0.25))
	h.free()
	var l := Label3D.new()
	l.text = label
	l.position.y = 2.25
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = 48
	l.outline_size = 10
	n.add_child(l)
	return n


func _build_body() -> void:
	_build_body_into(self, Color(0.32, 0.47, 0.72))


func _build_body_into(target: Node3D, shirt_color: Color) -> void:
	var skin := StandardMaterial3D.new()
	skin.albedo_color = Color(0.78, 0.6, 0.47)
	var shirt := StandardMaterial3D.new()
	shirt.albedo_color = shirt_color
	var pants := StandardMaterial3D.new()
	pants.albedo_color = Color(0.16, 0.14, 0.18)
	var parts := [
		[CapsuleMesh.new(), shirt, Vector3(0, 1.15, 0), Vector3(0.62, 0.62, 0.5)],
		[SphereMesh.new(), skin, Vector3(0, 1.68, 0), Vector3(0.36, 0.36, 0.36)],
		[CapsuleMesh.new(), pants, Vector3(-0.13, 0.42, 0), Vector3(0.22, 0.48, 0.22)],
		[CapsuleMesh.new(), pants, Vector3(0.13, 0.42, 0), Vector3(0.22, 0.48, 0.22)],
	]
	for p in parts:
		var mi := MeshInstance3D.new()
		mi.mesh = p[0]
		mi.material_override = p[1]
		mi.position = p[2]
		mi.scale = p[3]
		target.add_child(mi)


func _physics_process(dt: float) -> void:
	pitch = clampf(pitch, -1.2, 0.5)
	arm.global_rotation = Vector3(pitch, yaw, 0)
	if net_driven:
		if net_target != Vector3.INF:
			var step := net_target - global_position
			global_position = net_target if step.length() > 6.0 else global_position.lerp(net_target, minf(1.0, dt * 10.0))
			if Vector2(step.x, step.z).length() > 0.03:
				rotation.y = lerp_angle(rotation.y, atan2(step.x, step.z), minf(1.0, dt * 10.0))
		arm.global_rotation = Vector3(pitch, yaw, 0)
		return
	# camera-relative: forward = where the camera looks (flattened), right = the camera's right
	var fwd := -arm.global_basis.z
	fwd.y = 0
	fwd = fwd.normalized()
	var right := arm.global_basis.x
	right.y = 0
	right = right.normalized()
	var w := wish.limit_length(1.0)
	var dir := right * w.x + fwd * w.y
	var speed := SPRINT if sprint else WALK
	velocity.x = dir.x * speed
	velocity.z = dir.z * speed
	if is_on_floor():
		if want_jump:
			velocity.y = JUMP
	else:
		velocity.y -= GRAVITY * dt
	want_jump = false
	move_and_slide()
	if dir.length() > 0.05:
		rotation.y = lerp_angle(rotation.y, atan2(dir.x, dir.z), minf(1.0, dt * 12.0))
	arm.global_rotation = Vector3(pitch, yaw, 0) # the camera follows the input yaw, not the body turn

shader_type spatial;
render_mode cull_back;
// Complementary 4x4 ordered screen-space coverage. No ALPHA output:
// retained samples use the opaque depth path. Not temporal AA.
uniform sampler2D base_map : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D normal_map : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D orm_map : filter_linear_mipmap, repeat_enable;
uniform vec4 base_tint : source_color = vec4(1.0);
uniform float normal_strength : hint_range(0.0, 2.0) = 1.0;
uniform float rough_factor : hint_range(0.0, 1.0) = 1.0;
uniform float metal_factor : hint_range(0.0, 1.0) = 1.0;
uniform bool use_custom = true;
uniform float reference_progress = 1.0;
varying flat float instance_progress;
void vertex() {
	instance_progress = use_custom ? INSTANCE_CUSTOM.r : reference_progress;
}
float threshold_at(vec2 p) {
	ivec2 q = ivec2(mod(floor(p), 4.0));
	int x0 = q.x % 2;
	int y0 = q.y % 2;
	int x1 = q.x / 2;
	int y1 = q.y / 2;
	int low = 2 * x0 + 3 * y0 - 4 * x0 * y0;
	int high = 2 * x1 + 3 * y1 - 4 * x1 * y1;
	return (float(4 * low + high) + 0.5) / 16.0;
}
void fragment() {
	float t = threshold_at(FRAGCOORD.xy);
	if (instance_progress <= t) {
		discard;
	}
	vec4 base = texture(base_map, UV) * base_tint;
	vec3 orm = texture(orm_map, UV).rgb;
	ALBEDO = base.rgb;
	NORMAL_MAP = texture(normal_map, UV).rgb;
	NORMAL_MAP_DEPTH = normal_strength;
	AO = orm.r;
	ROUGHNESS = orm.g * rough_factor;
	METALLIC = orm.b * metal_factor;
}

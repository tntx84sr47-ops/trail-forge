// M3.8 generated opaque review material, 6 wave layers.
shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
uniform bool review_enabled = false;
uniform bool attributes_verified = false;
uniform float review_time_s = 0.0;
uniform float wind_strength : hint_range(0.0,1.0) = 0.6;
uniform float wind_heading = 0.7;
uniform float foam_strength : hint_range(0.0,1.0) = 0.0;
varying vec3 m38_world_position;
varying vec3 m38_world_normal;
varying vec2 m38_water_data;
varying vec2 m38_masks;

void vertex() {
 m38_world_position=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
 m38_world_normal=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 // Explicit host remap required: UV2=(depth metres, flow-vector magnitude).
 // CUSTOM0 RG=normalized mask; do NOT assume arbitrary glTF attributes survive import.
 m38_water_data=UV2;
 m38_masks=CUSTOM0.rg;
}
vec2 m38_slopes(vec2 world_xz,float depth,float footprint) {
 float amp=(0.22+0.78*clamp(wind_strength,0.0,1.0))*smoothstep(0.05,0.4,depth);
 vec2 slopes=vec2(0.0);
  {
  float k=6.283185307179586/1.7;
  float a=0.018*amp*(1.0-smoothstep(0.22,0.55,footprint/1.7));
  float angle=wind_heading+-0.25;
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*review_time_s+0.8;
  slopes+=a*k*cos(phase)*dir;
 }
 {
  float k=6.283185307179586/0.83;
  float a=0.009*amp*(1.0-smoothstep(0.22,0.55,footprint/0.83));
  float angle=wind_heading+0.55;
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*review_time_s+2.1;
  slopes+=a*k*cos(phase)*dir;
 }
 {
  float k=6.283185307179586/0.39;
  float a=0.0035*amp*(1.0-smoothstep(0.22,0.55,footprint/0.39));
  float angle=wind_heading+-0.95;
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*review_time_s+4.2;
  slopes+=a*k*cos(phase)*dir;
 }
 {
  float k=6.283185307179586/0.19;
  float a=0.0016*amp*(1.0-smoothstep(0.22,0.55,footprint/0.19));
  float angle=wind_heading+1.25;
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*review_time_s+1.5;
  slopes+=a*k*cos(phase)*dir;
 }
 {
  float k=6.283185307179586/0.095;
  float a=0.00065*amp*(1.0-smoothstep(0.22,0.55,footprint/0.095));
  float angle=wind_heading+-1.6;
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*review_time_s+5.1;
  slopes+=a*k*cos(phase)*dir;
 }
 {
  float k=6.283185307179586/0.048;
  float a=0.00024*amp*(1.0-smoothstep(0.22,0.55,footprint/0.048));
  float angle=wind_heading+0.9;
  vec2 dir=vec2(cos(angle),sin(angle));
  float phase=k*dot(dir,world_xz)-sqrt(9.81*k)*review_time_s+3.3;
  slopes+=a*k*cos(phase)*dir;
 }
 return slopes;
}
void fragment() {
 ALBEDO=COLOR.rgb;
 METALLIC=0.0;
 ROUGHNESS=0.22;
 SPECULAR=0.5;
 // Derivatives outside the uniform gate; no vertex displacement or transparent pass.
 float footprint=max(length(dFdx(m38_world_position.xz)),length(dFdy(m38_world_position.xz)));
 if (review_enabled && attributes_verified) {
  float depth=max(0.0,m38_water_data.x);
  vec3 n=normalize(m38_world_normal);
  vec2 slopes=m38_slopes(m38_world_position.xz,depth,footprint);
  vec2 xz=n.xz/max(n.y,0.0001)-slopes;
  NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(xz.x,1.0,xz.y)),0.0)).xyz);
  ROUGHNESS=clamp(m38_masks.g,0.04,1.0);
  float shore=1.0-smoothstep(0.05,0.35,depth);
  float band_a=(1.0-smoothstep(0.22,0.55,footprint/0.65))*sin(6.283185307179586*dot(vec2(0.8,0.6),m38_world_position.xz)/0.65-review_time_s*1.7+0.3);
  float band_b=(1.0-smoothstep(0.22,0.55,footprint/0.24))*sin(6.283185307179586*dot(vec2(-0.6,0.8),m38_world_position.xz)/0.24-review_time_s*2.3+1.2);
  float texture_mask=0.5+0.28*band_a+0.16*band_b;
  float foam=clamp(min(shore,m38_masks.r)*(0.35+0.65*texture_mask)*foam_strength,0.0,1.0);
  ALBEDO=mix(ALBEDO,vec3(0.68,0.76,0.72),foam);
  ROUGHNESS=mix(ROUGHNESS,0.65,foam);
 }
 // Built-in engine lights/environment only. No extra sky/glint/exposure, no screen/depth reads.
}

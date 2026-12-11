// Review-only adaptation of existing terrain.ts source. No new terrain geometry.
// Use existing source-derived splat/tint and road/river SDF, not relief COLOR_0.
// Diagnostic uses source grid sampled per fragment (not exact web vertex interpolation).
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D splat_grid : repeat_disable, filter_linear;
uniform sampler2D tint_grid : repeat_disable, filter_linear;
uniform sampler2D ground_sdf : repeat_disable, filter_linear;
uniform sampler2D grass_tex : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D dirt_tex : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D rock_tex : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D sand_tex : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D grass_nor : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D dirt_nor : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform float water_y = 4.109794130613858;
uniform int mode = 0;
varying vec3 world_pos;
varying vec3 world_normal;
void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX,1.0)).xyz;
	world_normal = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}
float hash2(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453); }
float noise2(vec2 p) {
	vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);
	return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);
}
float lum(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
vec3 antitile(sampler2D tex,vec2 p,float meters,float far_k) {
	vec2 uv=p/meters;
	vec3 a=texture(tex,uv).rgb;
	vec2 b=vec2(uv.x*.8-uv.y*.6,uv.x*.6+uv.y*.8)*.31+vec2(.37,.11);
	float m=smoothstep(.3,.7,noise2(p*.045+3.1));
	return mix(a,texture(tex,b).rgb,m*(1.0-far_k*.5));
}
void fragment() {
	vec2 wp=world_pos.xz;
	vec2 grid_uv=((wp+vec2(82.0,302.0))/2.0+vec2(.5))/251.0;
	vec3 splat=texture(splat_grid,grid_uv).rgb;
	vec3 tint=texture(tint_grid,grid_uv).rgb;
	vec4 gt=texture(ground_sdf,(wp+1100.0)/2200.0);
	vec3 nn=normalize(world_normal);
	float far_k=smoothstep(90.0,300.0,length(world_pos-CAMERA_POSITION_WORLD));
	float nlow=noise2(wp*.021),nmid=noise2(wp*.11+7.3),fleck=noise2(wp*.9);
	float steep=smoothstep(.2,.38,1.0-nn.y+(nmid-.5)*.09);
	float gw=splat.r*(1.0-steep),dw=splat.g*(1.0-steep),rw=max(splat.b,steep),sw=clamp(1.0-dot(splat,vec3(1)),0.0,1.0)*(1.0-steep);
	float road_e=(gt.r*255.0-128.0)/12.0+(noise2(wp*.7)-.5)*.45+(nmid-.5)*.25;
	float sid=floor(gt.g*255.0/20.0+.5),river_e=(gt.b*255.0-128.0)/12.0;
	float road_k=(1.0-smoothstep(-.2,.35,road_e))*(1.0-steep*.5);
	float shoulder=smoothstep(-.2,.4,road_e)*(1.0-smoothstep(.4,1.6,road_e));
	vec3 meadow=mix(vec3(.78,1.08,.72),vec3(1.18,1.04,.62),smoothstep(.25,.8,nlow*.65+noise2(wp*.07)*.35))*(.9+.22*fleck);
	vec3 grass=antitile(grass_tex,wp,7.0,far_k)*tint*1.12*meadow*vec3(.98,1.0,.95)*vec3(.888,1.0,.745);
	vec3 dirt=antitile(dirt_tex,wp,6.0,far_k)*vec3(1.05,.98,.9);
	vec3 tw=pow(abs(nn),vec3(4));tw/=max(tw.x+tw.y+tw.z,.0001);
	vec3 rock=texture(rock_tex,world_pos.zy/9.0).rgb*tw.x+texture(rock_tex,wp/9.0+vec2(.3,.7)).rgb*tw.y+texture(rock_tex,world_pos.xy/9.0).rgb*tw.z;
	vec3 sand=antitile(sand_tex,wp,7.0,far_k);
	vec4 w=vec4(gw,dw,rw,sw),h=vec4(lum(grass)*.8+.1,1.0-lum(dirt)*.9,lum(rock)*.9+.15,.55+.3*lum(sand));
	vec4 a=w*1.15+h*.5*step(vec4(.001),w);
	float amax=max(max(a.x,a.y),max(a.z,a.w))-.3;
	vec4 b=max(a-amax,vec4(0))*step(vec4(.001),w);b/=max(dot(b,vec4(1)),.001);
	vec3 col=(grass*b.x+dirt*b.y+rock*b.z+sand*b.w)*mix(vec3(.96,1,.94),vec3(1.05,1.01,.93),nlow);
	vec3 dr=antitile(dirt_tex,wp,5.0,far_k)*vec3(1.05,.96,.86);
	vec3 rr=texture(rock_tex,wp/4.5).rgb, sr=antitile(sand_tex,wp,6.0,far_k),rc=dr;
	if(sid>.5 && sid<1.5) rc=mix(rr*vec3(1.12,1.1,1.05),vec3(.62,.6,.56),.35)*(.85+.3*fleck);
	else if(sid>1.5 && sid<3.5) rc=rr*vec3(.95,.95,.98)*(sid>2.5?.85+.25*step(.5,fract(dot(wp,vec2(.7071))*.9)):1.0);
	else if(sid>3.5 && sid<4.5) rc=dr*vec3(.78,.68,.58);
	else if(sid>4.5 && sid<5.5) rc=mix(grass,dr,.55);
	else if((sid>5.5&&sid<6.5)||(sid>7.5&&sid<8.5)) rc=vec3(.5,.36,.22)*(.8+.35*step(.18,fract(wp.x*1.6+wp.y*1.6)));
	else if(sid>8.5&&sid<9.5) rc=mix(rr,vec3(.86,.84,.78),.5);
	else if(sid>9.5) rc=sr*vec3(1.02,.98,.9);
	col=mix(col,col*vec3(.86,.9,.8),shoulder*.5);
	col=mix(col,rc,road_k);
	float bank=1.0-smoothstep(0.0,2.6,river_e),bed=1.0-smoothstep(-.4,.2,river_e);
	col=mix(col,col*vec3(.62,.6,.52),bank*.6*(1.0-road_k));
	col=mix(col,mix(rr,dr,.5)*.55,bed*(1.0-road_k));
	float wet=clamp((1.0-smoothstep(water_y+.05,water_y+.9+nmid*.35,world_pos.y))*(1.0-steep)*(.4+.6*b.w+.3*b.y),0.0,1.0);
	col*=1.0-.55*wet;
	ALBEDO=col;
	ROUGHNESS=mix(.86,.42,wet);
	METALLIC=.02;
	// Medium-tier source uses grass and dirt normal maps. No unsupported height-as-normal.
	vec3 ng=texture(grass_nor,wp/7.0).xyz*2.0-1.0,nd=texture(dirt_nor,wp/6.0).xyz*2.0-1.0;
	NORMAL_MAP=normalize(ng*(b.x+b.z+b.w)+nd*b.y)*.5+.5;
	if(mode==1) {
		// Debug ONLY: visible material weights and authored road/river masks.
		ALBEDO=vec3(splat.r,splat.g,splat.b);
		EMISSION=mix(vec3(splat.r,splat.g,splat.b)*.3,vec3(.7,.2,.05),road_k);
		EMISSION=mix(EMISSION,vec3(.05,.2,.7),bed);
		NORMAL_MAP=vec3(.5,.5,1.0);
	}
}

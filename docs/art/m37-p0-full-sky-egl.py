import ctypes as C, math, json, os
os.environ['EGL_PLATFORM']='surfaceless'; os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
E=C.CDLL('libEGL.so.1'); G=C.CDLL('libGL.so.1')
I=C.c_int; U=C.c_uint; P=C.c_void_p; F=C.c_float; B=C.c_ubyte; S=C.c_char_p

def bind(lib,n,r,*a):
 f=getattr(lib,n);f.restype=r;f.argtypes=list(a);return f
ed=bind(E,'eglGetDisplay',P,P); ei=bind(E,'eglInitialize',U,P,C.POINTER(I),C.POINTER(I)); ec=bind(E,'eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I)); eb=bind(E,'eglBindAPI',U,U); es=bind(E,'eglCreatePbufferSurface',P,P,P,C.POINTER(I)); ectx=bind(E,'eglCreateContext',P,P,P,P,C.POINTER(I)); em=bind(E,'eglMakeCurrent',U,P,P,P,P); et=bind(E,'eglTerminate',U,P)
d=ed(None);egl_display=d;maj=I();mi=I();assert ei(d,C.byref(maj),C.byref(mi)); assert eb(0x30A2)
attrs=(I*15)(0x3033,1,0x3040,8,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,0,0x3038)
conf=P();count=I();assert ec(d,attrs,C.byref(conf),1,C.byref(count)) and count.value==1
surf=es(d,conf,(I*5)(0x3057,72,0x3056,19,0x3038));ctx=ectx(d,conf,None,(I*1)(0x3038));assert surf and ctx and em(d,surf,surf,ctx)
getstr=bind(G,'glGetString',S,U); err=bind(G,'glGetError',U)
cs=bind(G,'glCreateShader',U,U); ss=bind(G,'glShaderSource',None,U,I,C.POINTER(S),C.POINTER(I)); comp=bind(G,'glCompileShader',None,U); gs=bind(G,'glGetShaderiv',None,U,U,C.POINTER(I)); sl=bind(G,'glGetShaderInfoLog',None,U,I,C.POINTER(I),P)
cp=bind(G,'glCreateProgram',U); attach=bind(G,'glAttachShader',None,U,U); link=bind(G,'glLinkProgram',None,U); gp=bind(G,'glGetProgramiv',None,U,U,C.POINTER(I)); pl=bind(G,'glGetProgramInfoLog',None,U,I,C.POINTER(I),P); use=bind(G,'glUseProgram',None,U); loc=bind(G,'glGetUniformLocation',I,U,S); un3=bind(G,'glUniform3f',None,I,F,F,F); unmat=bind(G,'glUniformMatrix4fv',None,I,I,B,C.POINTER(F)); draw=bind(G,'glDrawArrays',None,U,I,I); read=bind(G,'glReadPixels',None,I,I,I,I,U,U,P); viewport=bind(G,'glViewport',None,I,I,I,I); disable=bind(G,'glDisable',None,U); clearcol=bind(G,'glClearColor',None,F,F,F,F); clear=bind(G,'glClear',None,U)

def shader(kind,src):
 sh=cs(kind);raw=S(src.encode());ss(sh,1,C.byref(raw),None);comp(sh);ok=I();gs(sh,0x8B81,C.byref(ok));buf=C.create_string_buffer(8192);sl(sh,8192,None,buf);assert ok.value,buf.value;return sh
import hashlib
from pathlib import Path
W,H=72,19
sky='''
  uniform vec3 topColor;
  uniform vec3 midColor;
  uniform vec3 bottomColor;
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform float offset;
  uniform float exponent;
  uniform float glow;
  uniform float panoOn;
  uniform float wNight, wDawn, wDay, wSunset, wStorm;
  uniform float offDawn, offSunset, offOther;
  uniform sampler2D texNight, texDawn, texDay, texSunset, texStorm;
  vec3 tfSkyColor(vec3 n) {
    float h = n.y;
    float t = max(pow(max(h + offset, 0.0), exponent), 0.0);
    vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.35, h));
    col = mix(col, topColor, t);
    float sunGlow = pow(max(dot(n, normalize(sunDir)), 0.0), 24.0);
    col += sunColor * sunGlow * 0.55;
    vec2 hflat = normalize(n.xz + 1e-5);
    vec2 sflat = normalize(sunDir.xz + 1e-5);
    float side = pow(max(dot(hflat, sflat), 0.0), 2.5);
    float band = exp(-abs(h - 0.04) * 7.0);
    col += sunColor * band * side * 0.42 * glow;
    col = mix(col, col * vec3(1.04, 1.0, 0.94), glow * 0.5);
    if (panoOn > 0.5 && h > -0.02) {
      float u = atan(n.z, n.x) * 0.15915494 + 0.5;
      float v = clamp(asin(clamp(h, 0.0, 1.0)) * 0.63661977, 0.002, 0.998);
      vec3 pano = vec3(0.0);
      if (wNight > 0.002) pano += texture2D(texNight, vec2(u + offOther, v)).rgb * wNight;
      if (wDawn > 0.002) pano += texture2D(texDawn, vec2(u + offDawn, v)).rgb * wDawn;
      if (wDay > 0.002) pano += texture2D(texDay, vec2(u + offOther * 0.5, v)).rgb * wDay;
      if (wSunset > 0.002) pano += texture2D(texSunset, vec2(u + offSunset, v)).rgb * wSunset;
      if (wStorm > 0.002) pano += texture2D(texStorm, vec2(u + offOther, v)).rgb * wStorm;
      float k = smoothstep(-0.02, 0.1, h) * 0.92;
      col = mix(col, pano, k);
    }
    return col;
  }
'''
fnv=2166136261
for ch in sky: fnv=((fnv^ord(ch))*16777619)&0xffffffff
assert len(sky)==1761 and fnv==1971457152
old='vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;'
new='vWorld = (modelMatrix * vec4(position, 0.0)).xyz;'
fragment='#version 120\nvarying vec3 vWorld;\n'+sky+'\nvoid main(){gl_FragColor=vec4(tfSkyColor(normalize(vWorld)),1.0);}'
ps=[]
for expr in [old,new]:
 vertex='#version 120\nuniform mat4 modelMatrix; varying vec3 vWorld; void main(){vec3 position=gl_MultiTexCoord0.xyz; '+expr+' gl_Position=gl_Vertex; gl_PointSize=1.;}'
 p=cp();attach(p,shader(0x8B31,vertex));attach(p,shader(0x8B30,fragment));link(p);ok=I();gp(p,0x8B82,C.byref(ok));buf=C.create_string_buffer(8192);pl(p,8192,None,buf);assert ok.value,buf.value;ps.append(p)
un1=bind(G,'glUniform1f',None,I,F); uni=bind(G,'glUniform1i',None,I,I); gen=bind(G,'glGenTextures',None,I,C.POINTER(U)); active=bind(G,'glActiveTexture',None,U); tex=bind(G,'glBindTexture',None,U,U); param=bind(G,'glTexParameteri',None,U,U,I); image=bind(G,'glTexImage2D',None,U,I,I,I,I,I,U,U,P); begin=bind(G,'glBegin',None,U); end=bind(G,'glEnd',None); coord=bind(G,'glMultiTexCoord3f',None,U,F,F,F); vert=bind(G,'glVertex2f',None,F,F)
textures=(U*5)();gen(5,textures)
for k,t in enumerate(textures):
 active(0x84C0+k);tex(0x0DE1,t)
 for key,val in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x2901),(0x2803,0x812F)]:param(0x0DE1,key,val)
 # Five distinct synthetic RGBA8 maps with angular variation; not game art.
 b=bytes(v for y in range(16) for x in range(32) for v in ((23+7*x+19*k)%256,(31+11*y+21*k)%256,(53+3*x+5*y+33*k)%256,255));arr=(B*len(b)).from_buffer_copy(b);image(0x0DE1,0,0x8058,32,16,0,0x1908,0x1401,arr)
viewport(0,0,W,H);disable(0x0BD0);clearcol(0,0,0,0)
centers=[[8.3205,10.74,-5.547],[242.58,5,-42.0999],[299.6594,5.68,-94.8337]]
states=[('gradient',0,[0,0,1,0,0],(.08,.22,.58),(.3,.52,.78),(.62,.74,.8),(.9,.6,.25),(0.8,0.3,0.1),.5),('day',1,[0,0,1,0,0],(.08,.22,.58),(.3,.52,.78),(.62,.74,.8),(.9,.6,.25),(0.8,0.3,0.1),.5),('twilight',1,[.15,.35,0,.35,.15],(.04,.09,.21),(.32,.13,.1),(.7,.3,.2),(.85,.38,.16),(.8,.05,.1),1),('storm',1,[0,0,.2,0,.8],(.07,.09,.12),(.14,.16,.19),(.3,.32,.34),(.6,.55,.45),(.6,.3,.1),.1)]
rows=[];draws=0;matches=0
for name,pano,weights,top,mid,bot,sun,sd,glow in states:
 pair=[]
 for mode,p in enumerate(ps):
  use(p)
  for key,v in [('topColor',top),('midColor',mid),('bottomColor',bot),('sunColor',sun),('sunDir',sd)]:un3(loc(p,key.encode()),*v)
  for key,v in [('offset',.08),('exponent',.65),('glow',glow),('panoOn',pano),('offDawn',.14),('offSunset',.27),('offOther',.09)]+list(zip(['wNight','wDawn','wDay','wSunset','wStorm'],weights)):un1(loc(p,key.encode()),v)
  for k,key in enumerate(['texNight','texDawn','texDay','texSunset','texStorm']):uni(loc(p,key.encode()),k)
  imgs=[]
  for c in centers:
   unmat(loc(p,b'modelMatrix'),1,0,(F*16)(1,0,0,0,0,1,0,0,0,0,1,0,*c,1));clear(0x4000);begin(0)
   for y in range(H):
    for x in range(W):
     e,a=math.radians(y*5),math.radians(x*5);pos=[900*math.cos(e)*math.cos(a),900*math.sin(e),900*math.cos(e)*math.sin(a)];coord(0x84C0,*pos);vert((x+.5)*2/W-1,(y+.5)*2/H-1)
   end();pix=(B*(W*H*4))();read(0,0,W,H,0x1908,0x1401,pix);assert err()==0 and all(pix[i]==255 for i in range(3,len(pix),4));imgs.append(bytes(pix));draws+=1
  pair.append(imgs)
 for k in [1,2]:
  a,b=pair[0][0],pair[0][k];d=[abs(a[i]-b[i]) for i in range(len(a)) if i%4!=3]; changed=sum(a[i:i+3]!=b[i:i+3] for i in range(0,len(a),4));assert changed>0
  aa,bb=pair[1][0],pair[1][k];assert aa==bb;matches+=W*H
  rows.append(dict(state=name,spot=['camp','river','market'][k],old_changed_pixels=changed,old_mean_abs_rgb=round(sum(d)/len(d),6),old_max_rgb=max(d),corrected_changed_pixels=0,corrected_sha256=hashlib.sha256(bb).hexdigest()))
receipt=dict(status='PASS_LIMITED',renderer=getstr(0x1F01).decode(),gl=getstr(0x1F02).decode(),source_fnv=fnv,source_chars=len(sky),draws=draws,pixels_read=draws*W*H,exact_corrected_pixel_matches=matches,rows=rows,scope='Full shared tfSkyColor with exact vertex expressions, isolated software OpenGL, synthetic textures and uniform fixtures; no Three tone mapping, real sky textures, geometry, water, game or device acceptance')
print(json.dumps(receipt,indent=2));et(egl_display)

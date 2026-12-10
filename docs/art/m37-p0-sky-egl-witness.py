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
surf=es(d,conf,(I*5)(0x3057,1,0x3056,1,0x3038));ctx=ectx(d,conf,None,(I*1)(0x3038));assert surf and ctx and em(d,surf,surf,ctx)
getstr=bind(G,'glGetString',S,U); err=bind(G,'glGetError',U)
cs=bind(G,'glCreateShader',U,U); ss=bind(G,'glShaderSource',None,U,I,C.POINTER(S),C.POINTER(I)); comp=bind(G,'glCompileShader',None,U); gs=bind(G,'glGetShaderiv',None,U,U,C.POINTER(I)); sl=bind(G,'glGetShaderInfoLog',None,U,I,C.POINTER(I),P)
cp=bind(G,'glCreateProgram',U); attach=bind(G,'glAttachShader',None,U,U); link=bind(G,'glLinkProgram',None,U); gp=bind(G,'glGetProgramiv',None,U,U,C.POINTER(I)); pl=bind(G,'glGetProgramInfoLog',None,U,I,C.POINTER(I),P); use=bind(G,'glUseProgram',None,U); loc=bind(G,'glGetUniformLocation',I,U,S); un3=bind(G,'glUniform3f',None,I,F,F,F); unmat=bind(G,'glUniformMatrix4fv',None,I,I,B,C.POINTER(F)); draw=bind(G,'glDrawArrays',None,U,I,I); read=bind(G,'glReadPixels',None,I,I,I,I,U,U,P); viewport=bind(G,'glViewport',None,I,I,I,I); disable=bind(G,'glDisable',None,U); clearcol=bind(G,'glClearColor',None,F,F,F,F); clear=bind(G,'glClear',None,U)

def shader(kind,src):
 sh=cs(kind);raw=S(src.encode());ss(sh,1,C.byref(raw),None);comp(sh);ok=I();gs(sh,0x8B81,C.byref(ok));buf=C.create_string_buffer(8192);sl(sh,8192,None,buf);assert ok.value,buf.value;return sh
old='vec4 w = modelMatrix * vec4(position, 1.0);\n        vWorld = w.xyz;'
new='vWorld = (modelMatrix * vec4(position, 0.0)).xyz;'
fragment='#version 120\nvarying vec3 vWorld; void main(){gl_FragColor=vec4(normalize(vWorld)*.5+.5,1.0);}'
ps=[]
for expr in [old,new]:
 vertex='#version 120\nuniform vec3 position; uniform mat4 modelMatrix; varying vec3 vWorld; void main(){'+expr+' gl_Position=vec4(0.,0.,0.,1.); gl_PointSize=1.;}'
 p=cp();attach(p,shader(0x8B31,vertex));attach(p,shader(0x8B30,fragment));link(p);ok=I();gp(p,0x8B82,C.byref(ok));buf=C.create_string_buffer(8192);pl(p,8192,None,buf);assert ok.value,buf.value;ps.append(p)
viewport(0,0,1,1);disable(0x0BD0);clearcol(0,0,0,0)
def norm(v):
 n=math.hypot(*v);return [x/n for x in v]
def angle(a,b):
 return math.degrees(math.acos(max(-1,min(1,sum(x*y for x,y in zip(a,b))))))
centers=[[8.3205,10.74,-5.547],[242.58,5,-42.0999],[299.6594,5.68,-94.8337]]
rows=[];baseline={};draws=0;maxerr=0;invariance=0
for ci,c in enumerate(centers):
 mx=[0,0];n=0
 for el in range(0,91,15):
  for az in range(0,360,15):
   e,a=math.radians(el),math.radians(az);d=[math.cos(e)*math.cos(a),math.sin(e),math.cos(e)*math.sin(a)];pos=[900*x for x in d]
   for mode,p in enumerate(ps):
    use(p);un3(loc(p,b'position'),*pos);unmat(loc(p,b'modelMatrix'),1,0,(F*16)(1,0,0,0,0,1,0,0,0,0,1,0,*c,1));clear(0x4000);draw(0,0,1);pix=(B*4)();read(0,0,1,1,0x1908,0x1401,pix);assert err()==0 and pix[3]==255
    predicted=norm(pos if mode else [x+y for x,y in zip(pos,c)]);expected=[round((x*.5+.5)*255) for x in predicted];delta=max(abs(pix[k]-expected[k]) for k in range(3));assert delta<=1,(ci,mode,el,az,list(pix),expected);maxerr=max(maxerr,delta);mx[mode]=max(mx[mode],angle(d,norm([x/255*2-1 for x in pix[:3]])));draws+=1
    if mode==1:
     key=(el,az);value=tuple(pix); 
     if ci==0:baseline[key]=value
     else:assert baseline[key]==value,(ci,key,baseline[key],value);invariance+=1
   n+=1
 rows.append(dict(center=c,samples=n,old_max_deg=mx[0],corrected_max_deg=mx[1]))
print(json.dumps(dict(status='PASS_LIMITED',egl=f'{maj.value}.{mi.value}',renderer=getstr(0x1F01).decode(),gl=getstr(0x1F02).decode(),glsl=getstr(0x8B8C).decode(),draws=draws,max_rgb_byte_error=maxerr,exact_cross_center_corrected_matches=invariance,rows=rows,scope='Isolated GLSL direction expression and RGBA8 readback, software renderer; not full sky shader, game, WebGL or device acceptance'),indent=2));et(egl_display)

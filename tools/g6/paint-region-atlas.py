"""Original texture generation. No external assets; deterministic RGBA 1024x1024."""
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,random,math,pathlib
R=random.Random(6301); S=256
out=Image.new('RGBA',(1024,1024))
def new():return Image.new('RGBA',(S,S))
def put(im,n):out.paste(im,((n%4)*S,(n//4)*S))
def patch(n,base,kind):
 im=new();d=ImageDraw.Draw(im)
 for j in range(160):
  a=R.random()*math.tau;r=R.random()**.7*108;x=128+math.cos(a)*r;y=128+math.sin(a)*r*.75;rx=R.uniform(4,23);ry=rx*R.uniform(.3,1);c=tuple(max(0,min(255,int(v+R.gauss(0,13)))) for v in base);d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=c+(R.randint(45,165),))
 for j in range(35):
  x=R.uniform(60,196);y=R.uniform(65,191);L=R.uniform(12,43);a=R.uniform(0,math.tau);pts=[(x,y)]
  for k in range(4):a+=R.uniform(-.6,.6);x+=math.cos(a)*L/4;y+=math.sin(a)*L/4;pts.append((x,y))
  d.line(pts,fill=(44,30,48,170),width=R.choice([1,2,3]));d.line([(a+1,b+1) for a,b in pts],fill=(174,130,148,80),width=1)
 if kind=='roots':
  for j in range(16):
   x=R.randint(64,192);y=R.randint(55,195);pts=[(x,y),(x+R.randint(-22,22),y+R.randint(5,23)),(x+R.randint(-45,45),y+R.randint(20,45))];d.line(pts,fill=(67,40,66,220),width=R.randint(2,6));d.line(pts,fill=(123,88,122,160),width=1)
 put(im,n)
# 0 dead grass soil, 1 rot/root, 2 cracked lilac stone, 3 leaf mold
for n,b,k in [(0,(105,90,71),'soil'),(1,(90,59,91),'roots'),(2,(111,95,123),'stone'),(3,(119,89,79),'roots')]:patch(n,b,k)
def plant(n,petal,mode):
 im=new();d=ImageDraw.Draw(im)
 for j in range(5):
  x=R.randint(65,190);y=R.randint(65,152);bx=128+R.randint(-35,35);by=235
  d.line([(bx,by),((x+bx)//2+R.randint(-8,8),(y+by)//2),(x,y)],fill=(68,92,47,255),width=5)
  d.line([(bx-1,by),((x+bx)//2,(y+by)//2),(x,y)],fill=(151,167,76,220),width=2)
  for k in range(2):
   cy=y+(by-y)*(.35+k*.22);cx=x+(bx-x)*(.35+k*.22);side=(-1)**(k+j);ex=cx+side*R.randint(22,40);ey=cy-R.randint(15,30)
   d.polygon([(cx,cy),(cx+side*14,cy-19),(ex,ey),(ex-side*6,ey+19)],fill=(72+R.randint(0,30),105+R.randint(0,30),48,255));d.line((cx,cy,ex,ey),fill=(175,178,96,200),width=1)
  if mode=='fern':
   for k in range(8):
    cy=y+k*10;cx=x+(bx-x)*k*.055
    for side in [-1,1]:d.polygon([(cx,cy),(cx+side*(12+k*2),cy-13),(cx+side*(23+k),cy-6),(cx+side*12,cy+4)],fill=(95+k*3,137+k*4,66,255))
  elif mode=='wheat':
   for k in range(6):
    cy=y+k*9;side=(-1)**k;d.ellipse((x+side*8-9,cy-14,x+side*8+9,cy+6),fill=petal+(255,),outline=(157,104,46,255),width=1)
  else:
   radius=R.randint(12,18)
   for k in range(6 if mode!='lily' else 8):
    a=k*math.tau/(6 if mode!='lily' else 8);px=x+math.cos(a)*radius;py=y+math.sin(a)*radius*.7;w=radius*.67;h=radius*.82
    d.ellipse((px-w,py-h,px+w,py+h),fill=petal+(255,),outline=tuple(max(0,v-35) for v in petal)+(255,),width=1)
    d.ellipse((px-w*.6,py-h*.7,px+w*.3,py+h*.1),fill=tuple(min(255,v+25) for v in petal)+(225,))
   d.ellipse((x-7,y-6,x+7,y+6),fill=(220,161,49,255));d.ellipse((x-4,y-4,x+2,y+1),fill=(255,222,119,255))
 put(im,n)
for n,c,m in [(4,(239,223,177),'daisy'),(5,(155,126,211),'flower'),(6,(224,169,76),'flower'),(7,(237,167,193),'lily'),(8,(95,144,79),'fern'),(9,(229,185,91),'wheat'),(10,(177,198,232),'flower'),(11,(243,232,189),'lily')]:plant(n,c,m)
# 12 dry thorn plant
im=new();d=ImageDraw.Draw(im)
for j in range(8):
 x=R.randint(50,205);y=R.randint(55,160);p=[(128+R.randint(-32,32),237),((128+x)/2+R.randint(-12,12),178),(x,y)];d.line(p,fill=(65,45,61,255),width=R.randint(4,8));d.line(p,fill=(133,89,120,255),width=2)
 for k in range(2):
  q=p[1];a=(-1)**(k+j);d.polygon([q,(q[0]+a*28,q[1]-30),(q[0]+a*4,q[1]-10)],fill=(110,69,103,255))
put(im,12)
# 13 fog, smooth layered cloud with no square edges
Y,X=np.mgrid[0:S,0:S];x=(X-127.5)/112;y=(Y-127.5)/90;r=x*x+y*y;noise=(np.sin(x*7+y*4)+np.sin(x*13-y*11)*.5+np.cos(y*9+x*3)*.7)*.12
alpha=np.clip((1-r)*(.66+noise),0,1)**1.7;rgba=np.zeros((S,S,4),dtype=np.uint8);rgba[:,:,:3]=[160,132,202];rgba[:,:,3]=(alpha*170).astype('uint8');put(Image.fromarray(rgba),13)
# 14 butterfly: asymmetric shaped wings, veins and eyespots
im=new();d=ImageDraw.Draw(im)
for sign in [-1,1]:
 for pts,col in [([(128,123),(128+sign*18,52),(128+sign*62,36),(128+sign*98,67),(128+sign*90,107),(128+sign*45,136)],(207,139,56,255)), ([(128,129),(128+sign*58,120),(128+sign*80,155),(128+sign*45,188),(128+sign*16,168)],(246,184,77,255))]:
  d.polygon(pts,fill=col,outline=(88,62,48,255),width=4)
  for p in pts[1:-1]:d.line((128,129,*p),fill=(128,77,49,210),width=2)
 d.ellipse((128+sign*60-8,76,128+sign*60+8,92),fill=(56,42,57,255));d.ellipse((128+sign*60-3,80,128+sign*60+3,86),fill=(248,232,183,255))
d.ellipse((122,105,134,167),fill=(60,49,43,255));d.line((125,110,112,89),fill=(60,49,43,255),width=2);d.line((131,110,144,89),fill=(60,49,43,255),width=2);put(im,14)
# 0 bird in flight, cream underside and charcoal wing tips (generic visual only)
im=new();d=ImageDraw.Draw(im)
for sign in [-1,1]:
 pts=[(128,125),(128+sign*32,88),(128+sign*71,67),(128+sign*111,95),(128+sign*80,102),(128+sign*58,119),(128+sign*34,150),(128+sign*15,151)]
 d.polygon(pts,fill=(203,198,180,255),outline=(71,77,91,255),width=3)
 d.polygon(pts[2:5]+[(128+sign*60,97)],fill=(100,106,119,255))
 for j in range(4):d.line((128+sign*(37+j*12),94+j*2,128+sign*(32+j*13),129-j*5),fill=(135,136,137,230),width=2)
d.ellipse((116,107,140,164),fill=(234,226,204,255),outline=(109,111,116,255),width=2);d.ellipse((117,98,139,119),fill=(244,236,217,255));d.polygon([(128,96),(136,106),(128,112)],fill=(208,152,65,255));d.ellipse((133,103,136,107),fill=(48,44,42,255));d.polygon([(119,155),(128,179),(137,155)],fill=(112,118,130,255));put(im,0)
# 15 light ribbon / spark, subtle radial feather
alpha=np.exp(-((X-128)**2+(Y-128)**2)/(2*30**2))*np.clip(1-r,0,1);rgba[:,:,:3]=[255,225,153];rgba[:,:,3]=(alpha*235).astype('uint8');put(Image.fromarray(rgba),15)
root=pathlib.Path(__file__).resolve().parents[1];out.save(root/'client/public/assets/painted/g6/region-atlas.png',optimize=True)

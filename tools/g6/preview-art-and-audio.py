from PIL import Image,ImageDraw,ImageFont,ImageOps,ImageEnhance,ImageFilter
from pathlib import Path
import numpy as np,random,math,wave
root=Path('/mnt/data/g6s1');out=root/'previews';atlas=Image.open(root/'client/public/assets/painted/g6/region-atlas.png').convert('RGBA');S=256
profiles=[('crossroads','Перекрёсток','golden_valley_village_market.png','#8c7b9e',[4,5,6],1),('lake','Озёрный','golden_sunset_survival_lake.png','#827baf',[7,6,5],2),('forest','Лесной','golden_dawn_forest_camp.png','#6e608e',[8,4,6],1),('meadow','Луговой','empty_fantasy_village_marketplace_at_sunset.png','#9680aa',[4,5,9],3),('ridge','Горный','painterly_forest_path_to_misty_mountains.png','#777b99',[10,5,8],2),('lighthouse','Маяк Прибоя','sunset_mangrove_lagoon_dock.png','#8889b2',[7,11,9],2),('heart','Лунное сердце / Провал','painterly_forest_path_to_misty_mountains.png','#7967a7',[8,10,11],3)]
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';F=lambda n:ImageFont.truetype(font,n);B=lambda n:ImageFont.truetype(bold,n)
def tile(i):return atlas.crop((i%4*S,i//4*S,i%4*S+S,i//4*S+S))
def stamp(im,t,x,y,w,h,alpha=1):
 a=tile(t).resize((w,h),Image.Resampling.LANCZOS);a.putalpha(a.getchannel('A').point(lambda x:int(x*alpha)));im.alpha_composite(a,(int(x-w/2),int(y-h/2)))
def render(p,clear):
 id,ru,file,fog,flowers,dry=p;orig=ImageOps.fit(Image.open('/mnt/data/'+file).convert('RGB'),(956,440));gray=ImageEnhance.Color(orig).enhance(.48);gray=ImageEnhance.Brightness(gray).enhance(.81);dark=Image.blend(gray,Image.new('RGB',orig.size,fog),.30);warm=ImageEnhance.Color(orig).enhance(1.02);im=(warm if clear else dark).convert('RGBA');rng=random.Random(619+len(id));
 if not clear:
  for i in range(11):stamp(im,13,rng.randrange(0,956),rng.randrange(165,405),rng.randrange(210,350),rng.randrange(100,170),.8)
  for i in range(9):stamp(im,dry,rng.randrange(30,926),rng.randrange(320,428),rng.randrange(62,105),rng.randrange(20,38),.8)
 for i in range(18):
  # Foreground reference composition, not a real projection: art assets sampled at their in-game atlas tiles.
  x=rng.randrange(40,916);y=rng.randrange(327,439);w=int((y-285)*.37);stamp(im,rng.choice(flowers) if clear else 12,x,y,w,w*2,.9)
 if clear:
  for i in range(3):stamp(im,14,rng.randrange(90,866),rng.randrange(220,335),24,24,.85)
  for i in range(3):stamp(im,0,rng.randrange(190,800),rng.randrange(62,145),38,24,.8)
 d=ImageDraw.Draw(im);d.rounded_rectangle((13,13,13+max(183,len(ru)*11),44),radius=8,fill=(23,24,35,215));d.text((24,19),ru,font=B(16),fill='#fff2d7');d.rounded_rectangle((13,402,359,432),radius=7,fill=(23,24,35,220));d.text((24,410),'МАКЕТ • НЕ СКРИНШОТ ИГРЫ',font=B(13),fill='#fff2d7');d.rounded_rectangle((788,13,942,44),radius=8,fill=(32,49,41,220) if clear else (53,36,78,220));d.text((800,20),'ОЧИЩЕНО' if clear else 'ХМАРЬ',font=B(15),fill='#fff2d7');return im.convert('RGB')
board=Image.new('RGB',(1020,7*250+96),'#242833');d=ImageDraw.Draw(board);d.text((24,15),'G6 / REGION STATES — визуальный макет',font=B(25),fill='#f7e6c6');d.text((24,52),'Слева: Хмарь  •  Справа: очищено  •  Фон: прежние иллюстрации, не игровой рендер',font=F(14),fill='#cec5ba')
for n,p in enumerate(profiles):
 y=88+n*250;d.text((24,y),p[1],font=B(16),fill='#f0e0c5')
 for i,state in enumerate([False,True]):
  im=render(p,state);im.save(out/f'{p[0]}-{ "clear" if state else "murk"}.jpg',quality=86,optimize=True);board.paste(im.resize((478,220),Image.Resampling.LANCZOS),(24+i*494,y+23))
board.save(out/'region-before-after.jpg',quality=88,optimize=True)
# Texture contact on neutral charcoal (actual texture).
board=Image.new('RGB',(1024,1068),'#32323b');board.paste(atlas,(0,44),atlas);d=ImageDraw.Draw(board);d.text((20,12),'G6  |  Actual RGBA atlas 1024 × 1024  •  16 tiles',font=B(20),fill='#ffefd8');board.save(out/'actual-atlas.jpg',quality=87,optimize=True)
# Audio comparison of unchanged existing A2 preview beds, only applying new gain envelope.
import scipy.signal as sig
base=Path('/tmp/a2wav');rate=24000;seconds=20;n=rate*seconds;t=np.arange(n)/rate
mix=np.zeros(n);wind=None
for key,weight in [('birds',.5),('water',.5),('wind',.25)]:
 p=base/f'loop-{key}__v1.wav'
 with wave.open(str(p),'rb') as w:
  assert w.getsampwidth()==2;src=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768;channels=w.getnchannels();src=src.reshape(-1,channels).mean(axis=1);sr=w.getframerate()
 q=sig.resample_poly(src,rate//math.gcd(rate,sr),sr//math.gcd(rate,sr));q=np.resize(q,n)
 # Example clearing sample at 40% radius: spatial smoothstep near arrival.
 progress=np.clip((t-1)/18,0,1);d=40.;reach=100.;band=11.;front=progress*(reach+2*band)-band;z=np.clip((d-(front-band))/(2*band),0,1);clean=1-(z*z*(3-2*z));clean[progress==0]=0;clean[progress==1]=1;murk=1-clean
 gain=1-.96*murk if key=='birds' else 1-.5*murk if key=='water' else np.ones(n)
 mix+=q*gain*weight
mix*=np.minimum(1,t/.4)*np.minimum(1,(seconds-t)/.4)
peak=np.max(np.abs(mix));outpcm=np.round(np.clip(mix,-.99,.99)*32767).astype('<i2')
with wave.open(str(out/'nature-gain-demo.wav'),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(outpcm.tobytes())
print('WAV seconds',seconds,'rate',rate,'peak dBFS',20*np.log10(max(peak,1e-9)))

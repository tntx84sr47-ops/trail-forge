from pathlib import Path
import numpy as np, scipy.signal as sig, soundfile as sf, subprocess, json
import sys
R=Path(sys.argv[1]); sr=22050; rng=np.random.default_rng(612)
def tt(d):return np.arange(round(sr*d))/sr
def noise(n,lo,hi):
 x=sig.sosfilt(sig.butter(2,[max(20,lo),min(sr*.46,hi)],btype='bandpass',fs=sr,output='sos'),rng.normal(size=n));return x/(np.std(x)+1e-8)
def env(t,a=.015,r=.12):return np.minimum(1,t/a)*np.clip((t[-1]-t)/r,0,1)
def norm(x,p=.24):return (x*p/(np.max(np.abs(x))+1e-9)).astype('float32')
def wav(p,x):p.parent.mkdir(parents=True,exist_ok=True);sf.write(p,x,sr,subtype='PCM_16')
def mp3(p,x,k='32k'):
 p.parent.mkdir(parents=True,exist_ok=True);subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','pipe:0','-codec:a','libmp3lame','-b:a',k,str(p)],input=np.asarray(x,dtype='<f4').tobytes(),check=True)
def modal(t,f,dec=.25):return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t/(dec/(1+j*.4))) for j,(a,m) in enumerate([(1,1),(.48,1.59),(.23,2.37),(.12,3.13)]))
S={2:{'rain-leaves':(2,1500,6500),'rain-roof':(2,300,4200),'rain-water':(2,650,5200),'rain-canvas':(2,160,2400),'wind-gust':(3,40,900),'thunder-natural':(4,25,350),'step-snow':(.36,700,7000)},3:{'village-anvil':(1.1,600,6000),'village-saw':(1.5,250,4000),'village-axe':(.7,140,1400),'village-cart':(2,70,1600),'village-chickens':(1.6,600,4000),'village-horse':(2,90,1500),'village-dock':(2,200,1800),'village-market':(3,160,2200),'village-laugh':(1.4,200,3200),'village-dog':(1.4,100,2500),'village-sack':(.8,400,2800)},4:{'explorer-chime':(1.2,800,4000),'explorer-water':(1.5,400,7000),'explorer-pet':(1,40,250),'explorer-feed':(.65,250,2000)}}
for stage,ids in S.items():
 b=R/f's{stage}';man=[]
 for name,(d,lo,hi) in ids.items():
  t=tt(d);n=len(t)
  for v in range(4):
   x=noise(n,lo,hi)
   if name.startswith('rain-'):
    x*=.07
    for j in range(100):
     i=int(rng.uniform(0,n));m=min(n-i,round(sr*.12));u=np.arange(m)/sr;x[i:i+m]+=rng.uniform(.04,.3)*np.sin(2*np.pi*rng.uniform(lo,hi*.75)*u)*np.exp(-u/(.009+v*.005))
   elif name in ['village-anvil','village-axe','explorer-chime','explorer-feed']:x=.08*x*np.exp(-t/.04)+modal(t,{'village-anvil':650,'village-axe':180,'explorer-chime':880,'explorer-feed':250}[name]*(1+v*.019))
   elif name=='thunder-natural':x*=np.exp(-t/1.2)*(1+.5*np.sin(2*np.pi*8*t)**2)
   elif name=='step-snow':x*=np.exp(-t/.16)*(.4+.6*np.sin(2*np.pi*28*t)**2)
   elif name=='village-market':
    x*=.08
    for j in range(7):x+=.12*noise(n,350+j*140,950+j*180)*np.maximum(0,np.sin(2*np.pi*rng.uniform(.7,2)*t+j))*(.6+.4*np.sin(2*np.pi*rng.uniform(100,230)*t))
   elif name in ['village-chickens','village-horse','village-laugh','village-dog']:
    f={'village-chickens':640,'village-horse':115,'village-laugh':300,'village-dog':140}[name]*(1+v*.04);ph=2*np.pi*f*(t+.012*np.sin(2*np.pi*2*t));x=(.18*x+np.sin(ph)+.35*np.sin(2*ph)+.12*np.sin(5*ph))*np.maximum(0,np.sin(2*np.pi*(3+v*.2)*t))**2
   elif name=='village-saw':x*=.15+.85*np.sin(2*np.pi*1.8*t)**2
   elif name=='explorer-pet':x*=.3+.7*np.sin(2*np.pi*8*t)**2
   else:x*=.4+.6*np.sin(2*np.pi*.7*t)**2
   x=norm(x*env(t),.15 if name.startswith('explorer') else .24);mp3(b/'client/public/assets/g6/sfx'/f'{name}-{v+1}.mp3',x,'48k')
   if v==0:wav(b/'previews'/f'{name}.wav',x)
  man.append({'id':name,'variants':4,'seconds':d,'path':f'g6/sfx/{name}-{{1..4}}.mp3'})
 (b/'docs/g6/audio-manifest.json').write_text(json.dumps(man,indent=2));print('sfx',stage,len(ids)*4,flush=True)
P={'moontrail':('violin','guitar','flute',0),'florida':('harmonica','banjo','bass',5),'dungeon':('cello','bell','flute',-5),'lakeside':('flute','guitar','cello',0),'forest':('violin','guitar','flute',-2),'meadow':('flute','banjo','violin',2),'ridge':('cello','guitar','bell',-3),'florida-coast':('harmonica','slide','bass',5),'home':('cello','guitar','flute',0)}
roots=[0,5,9,7];motif=[0,2,4,7,4,2,0,9,7,4,2,0,2,4,7,0]
def hz(n):return 220*2**(n/12)
def instrument(k,f,d):
 t=tt(d);n=len(t)
 if k in ['guitar','banjo','slide']:
  delay=max(2,round(sr/f));a=np.zeros(delay+1);a[0]=1;a[-1]=-.996;a[-2]=-.001;exc=np.zeros(n);exc[:min(delay,n)]=rng.normal(size=min(delay,n));x=sig.lfilter([1],a,exc)*np.exp(-t/(.28 if k=='banjo' else .56));
  if k=='slide':x+=.3*np.sin(2*np.pi*f*t+.3*np.sin(2*np.pi*4*t))*np.exp(-t/.4)
  e=env(t,.003,.06)
 elif k=='bell':x=modal(t,f,.55);e=env(t,.003,.08)
 else:
  phase=2*np.pi*f*np.cumsum(1+.006*np.sin(2*np.pi*5.1*t))/sr;amps={'violin':[1,.66,.52,.33,.18,.22,.11],'cello':[1,.65,.34,.27,.2,.09],'bass':[1,.42,.24,.14,.08],'harmonica':[1,.48,.61,.21,.27,.12],'flute':[1,.24,.07]}[k];x=sum(a*np.sin((j+1)*phase+j*.12) for j,a in enumerate(amps))+.09*noise(n,1200,6500);e=env(t,.15,.23)
 return norm(x*e,.6)
def add(o,x,t,a):
 i=round(t*sr);n=min(len(x),len(o)-i)
 if n>0:o[i:i+n]+=a*x[:n]
def score(theme,seconds=16):
 mel,acc,third,key=P[theme];L=[np.zeros(round(sr*seconds)) for i in range(3)]
 for j in range(int(seconds)):
  rt=roots[(j//4)%4]+key
  if j%4!=3 or theme in ['florida','meadow','florida-coast']:add(L[0],instrument(mel,hz(motif[j%16]+key+12),.9),j,.18)
  for i,off in enumerate([0,7,12,4]):add(L[1],instrument(acc,hz(rt+off),.72),j+i*.13,.11 if i==0 else .055)
  if j%2==0:add(L[2],instrument(third,hz(rt-12 if third in ['bass','cello'] else rt+7),1.7),j,.14)
  if theme!='dungeon':t=tt(.12);add(L[2],noise(len(t),1200,7500)*np.exp(-t/.022),j+.5,.012)
 return [norm(x*env(tt(seconds),.025,.05),.2) for x in L]
b=R/'s5';p=b/'client/public/assets/g6/music';allparts={}
for theme in P:
 L=score(theme);allparts[theme]=sum(L)*.55
 for i,x in enumerate(L):mp3(p/f'{theme}-{i}.mp3',x)
 wav(b/'previews'/f'{theme}.wav',(L[0]*.72+L[1]*.55+L[2]*.35)[:sr*5]);print('music',theme,flush=True)
for name,d in [('lantern',24),('journal',4),('heal',6),('calm_victory',10),('festival',128)]:
 x=np.concatenate([allparts[k] for k in ['home','moontrail','forest','meadow','florida','florida-coast','ridge','home']]) if name=='festival' else sum(score('home' if name in ['journal','heal'] else 'moontrail',d))*.55
 if name=='lantern':x*=np.linspace(.25,1,len(x))
 x=norm(x*env(tt(d),.05,.45),.29);mp3(p/f'{name}.mp3',x);wav(b/'previews'/f'{name}.wav',x[:sr*5]);print('cue',name,d,flush=True)
print('music bytes',sum(x.stat().st_size for x in p.glob('*.mp3')))

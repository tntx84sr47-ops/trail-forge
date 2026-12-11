from pathlib import Path
import json,shutil,hashlib
src=Path('/tmp/w203-special-candidate'); dst=Path('/tmp/w203-craft-candidate'); dst.mkdir(exist_ok=True)
for f in src.glob('*.js'):shutil.copyfile(f,dst/f.name)
# Fictional gameplay resource prices and durations; not physical crafting instructions.
rows=[('hist_staff',{'wood':4,'fiber':2},4,'start'),('hist_club',{'wood':5,'scrap':2},5,'start'),('hist_knife',{'ingot':1,'leather':1},6,'furnace'),('hist_gladius',{'ingot':3,'leather':2},10,'furnace'),('hist_hasta',{'ingot':2,'wood':5},8,'furnace')]
recipes=[dict(id='craft_'+i,output=i,qty=1,cost=c,meta=dict(station='workbench',time=t,tier='goods',unlock=u,cat='weapons',mode='hardcore')) for i,c,t,u in rows]
p=dst/'inventory-CVdEcB4f.js';s=p.read_text();a='{"id":"craft_bow","output":"bow"';b=','.join(json.dumps(r,separators=(',',':')) for r in recipes)+','+a
assert s.count(a)==1;n=s.replace(a,b);assert n.replace(b,a)==s;p.write_text(n)
(dst/'recipes-review.json').write_text(json.dumps(recipes,indent=2)+'\n')
print(hashlib.sha256(s.encode()).hexdigest(),hashlib.sha256(n.encode()).hexdigest())

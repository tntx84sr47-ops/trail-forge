from pathlib import Path
import shutil,hashlib,json
src=Path('/tmp/w203-armor-candidate'); dst=Path('/tmp/w203-defense-candidate');dst.mkdir(exist_ok=True)
rows=[('hist_mail',22,-1,100,'Кольчуга','Mail'),('hist_scale',24,-1.5,80,'Чешуйчатый доспех','Scale armor'),('hist_segmented',26,-2,120,'Сегментированный доспех','Segmented armor')]
for f in src.glob('*.js'):shutil.copyfile(f,dst/f.name)
for name,needle,insert in [('items-CqHqUH8P.js','hide_vest:{id:`hide_vest`',','.join(f'{i}:{{id:`{i}`,quality:{{enabled:!0,maxGrade:4,durability:{dur}}},icon:`🛡`,stack:1,gear:`chest`}}' for i,a,m,dur,ru,en in rows)+','),('inventory-CVdEcB4f.js','{id:`hide_vest`,slot:`chest`',','.join(f'{{id:`{i}`,slot:`chest`,tier:2,cost:{{}},armor:{a},mobility:{m},ru:{json.dumps(ru,ensure_ascii=False)},en:{json.dumps(en)}}}' for i,a,m,dur,ru,en in rows)+',')]:
 p=dst/name;s=p.read_text();assert s.count(needle)==1;new=s.replace(needle,insert+needle);assert new.replace(insert+needle,needle)==s;p.write_text(new);print(name,hashlib.sha256(p.read_bytes()).hexdigest())

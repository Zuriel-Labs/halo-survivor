#!/usr/bin/env python3
"""Validate retained native page structure, route/asset coverage and search routes."""
from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlparse,unquote
import subprocess,json,collections,re
base='772dda6e'
sourcepaths=subprocess.check_output(['git','ls-tree','-r','--name-only',base,'wiki'],text=True).splitlines()
pages=[p for p in sourcepaths if p.endswith('/index.html')]
assert len(pages)==88
def parse(t):return BeautifulSoup(t,'html.parser')
def source(p):return parse(subprocess.check_output(['git','show',base+':'+p],text=True))
def read(p):return parse(Path(p).read_text())
def attrs(s,attr):return collections.Counter((e.name,e[attr]) for e in s.select('['+attr+']'))
def numerical(s):return collections.Counter(c.get_text(' ',strip=True) for c in s.select('main td') if re.fullmatch(r'[+−–-]?[0-9,.]+%?',c.get_text(' ',strip=True)))
errors=[];missing_links=[];missing_assets=[];archive=0;table_count=0;rows=0
for p in pages:
 a,b=source(p),read(p)
 for key in ('id','data-tags','data-tab','data-sort'):
  # SVG icon nodes are replaced; IDs are native anchors and sprite symbols.
  if attrs(a,key)!=attrs(b,key):errors.append((p,key))
 for selector in ('main table','main tr','main button','main input','main select'):
  if len(a.select(selector))!=len(b.select(selector)):errors.append((p,selector))
 if numerical(a)!=numerical(b):errors.append((p,'numeric cells'))
 table_count+=len(a.select('main table'));rows+=len(a.select('main tr'))
 if p.startswith('wiki/updates/') and p!='wiki/updates/index.html':
  archive+=1
  # The full original article content is retained, with added archive heading/note.
  for item in a.main.select('p,li,td,h2,h3,h4'):
   src=item.get_text(' ',strip=True)
   if item.get('class')==['meta']:continue
   if src and src not in b.main.get_text(' ',strip=True):
    errors.append((p,'archive text '+src[:80]))
for p in pages+['wiki/types/index.html']:
 b=read(p)
 for el in b.select('a[href]'):
  u=urlparse(el['href'])
  if u.netloc or not u.path.startswith('/wiki/'):continue
  target=Path(u.path.removeprefix('/'))
  if u.path.endswith('/'):target/= 'index.html'
  if not target.exists():missing_links.append((p,el['href']))
 for el in b.select('img[src]'):
  v=urlparse(el['src'])
  if not v.netloc and v.path.startswith('/') and not Path(v.path[1:]).exists():
   missing_assets.append((p,el['src']))
idx=json.loads(Path('wiki/assets/search-index.js').read_text().split('window.WIKI_INDEX=',1)[1].strip().removesuffix(';'))
for row in idx:
 u=urlparse(row[1])
 if u.path.startswith('/wiki/'):
  target=Path(u.path[1:])/'index.html'
  if not target.exists():missing_links.append(('search',row[1]))
print('Original pages',len(pages),'tables',table_count,'rows',rows,'archived articles',archive,'search entries',len(idx))
print('Structure differences',len(errors),errors[:12])
print('Missing internal routes',len(missing_links),missing_links[:12])
print('Missing image files',len(missing_assets),missing_assets[:12])
assert not errors and not missing_links and not missing_assets
# Contextual description audit: same classes as the runtime display taxonomy.
classes=['General-purpose','Plasma','Kinetic','Recon','Arc','Signal','Biohazard','Demolition','Air support','Swarm','Heavy ordnance','Cryogenic','CQB','Stealth','Siege','Support','Armored','Covert']
boosters=read('wiki/items-and-shops/index.html').main
for label in classes:
 assert any(label+' damage and general damage' in r.get_text(' ',strip=True) for r in boosters.select('tr')),label
weapons=read('wiki/moves/index.html').main
assert [b.get_text(' ',strip=True) for b in weapons.select('button')]==['All']+classes
sig=['Overcharge Plasma Barrage','Overcharge Gravity Well','Overcharge Phase Orb','Overcharge Heavy Barrage','Overcharge Ordnance Salvo','Overcharge Signal Pulse','Overcharge Kinetic Orbit','Overcharge Hardlight Barrage','Overcharge Thermal Strike','Overcharge Ambush Strike','Overcharge Support Pulse']
assert [r.find_all('td')[1].get_text(' ',strip=True) for r in read('wiki/mega-forms/index.html').main.select('table')[0].select('tr') if len(r.find_all('td'))==3]==sig
old_class=re.compile(r'\b(?:Normal|Fire|Water|Grass|Electric|Psychic|Poison|Ground|Flying|Bug|Rock|Ice|Fighting|Ghost|Dragon|Fairy|Steel|Dark)\b')
leaks=[]
for p in pages+['wiki/types/index.html']:
 if p.startswith('wiki/updates/'):continue
 doc=read(p)
 for n in doc.main.find_all(string=True):
  if n.parent.name not in ('script','style','svg','code','pre') and old_class.search(str(n).replace('Ground Pound','')):leaks.append((p,str(n)))
 for el in doc.main.select('[title],[aria-label],[alt],[placeholder]'):
  for attr in ('title','aria-label','alt','placeholder'):
   if old_class.search(el.get(attr,'').replace('Ground Pound','')):leaks.append((p,attr,el[attr]))
assert not leaks,leaks[:10]
print('Contextual claims: 18 booster classes, 18 weapon filters, 11 signature aliases, 0 former class names in visible manual descriptions/attributes.')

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

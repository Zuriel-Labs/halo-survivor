#!/usr/bin/env python3
"""Generate the missing static Field Manual combat classification chart from untouched runtime data."""
import json,subprocess,html
from pathlib import Path
from bs4 import BeautifulSoup
data=json.loads(subprocess.check_output(['node','-e',"""
const fs=require('fs'),vm=require('vm'),G={L:x=>x,U:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v))}};
for(const path of ['js/data/types.js','js/systems/weather.js'])vm.runInNewContext(fs.readFileSync(path,'utf8'),{G});
const types=Object.keys(G.Types.CHART),rows=types.map(a=>types.map(d=>G.Types.mult(a,[d])));
let lo=1,hi=1;for(const a of types)for(let i=0;i<types.length;i++)for(let j=i+1;j<types.length;j++){let x=G.Types.mult(a,[types[i],types[j]]);lo=Math.min(lo,x);hi=Math.max(hi,x)}
console.log(JSON.stringify({types,rows,lo,hi,weather:G.Weather.KINDS}));
"""],text=True))
types={'normal':'General-purpose','fire':'Plasma','water':'Kinetic','grass':'Recon','electric':'Arc','psychic':'Signal','poison':'Biohazard','ground':'Demolition','flying':'Air support','bug':'Swarm','rock':'Heavy ordnance','ice':'Cryogenic','fighting':'CQB','ghost':'Stealth','dragon':'Siege','fairy':'Support','steel':'Armored','dark':'Covert'}
weather={'sun':'Sunlight','rain':'Rain','sand':'Sandstorm','snow':'Snowstorm','fog':'Fog'}
def esc(x):return html.escape(str(x))
def val(x):return f'×{x:.2f}'.rstrip('0').rstrip('.')
d=BeautifulSoup(Path('wiki/index.html').read_text(),'html.parser')
d.title.string='Combat classifications and weather · Halo Survivor Field Manual'
d.select_one('meta[name=description]')['content']='Damage multipliers and weather effects from the original engine data.'
d.select_one('link[rel=canonical]')['href']='/wiki/types/'
head='<tr><th scope="col">Attack ↓ / Defense →</th>'+''.join(f'<th scope="col">{esc(types[t])}</th>' for t in data['types'])+'</tr>'
body=''
for a,row in zip(data['types'],data['rows']):
    body+=f'<tr><th scope="row">{esc(types[a])}</th>'+''.join(f'<td class="chart-{"strong" if x>1 else "weak" if x<1 else "neutral"}">{val(x)}</td>' for x in row)+'</tr>'
weather_rows=''
for key,entry in data['weather'].items():
    boost=', '.join(types[k]+' '+val(v) for k,v in entry['mult'].items() if v>1) or '—'
    weaken=', '.join(types[k]+' '+val(v) for k,v in entry['mult'].items() if v<1) or '—'
    safe=', '.join(types[k] for k in entry.get('safe',[])) or '—'
    weather_rows+=f'<tr><th scope="row">{esc(weather[key])}</th><td>{esc(boost)}</td><td>{esc(weaken)}</td><td>{esc(safe)}</td><td>{"Yes" if entry.get("slow") else "No"}</td></tr>'
main=d.main;main.clear()
content=f'''<nav aria-label="Breadcrumb" class="crumbs"><a href="/wiki/">Field Manual</a> › <span>Combat classifications and weather</span></nav><h1>Combat classifications and weather</h1><p class="meta">Original damage rules · themed classification labels</p><p>Values below are calculated directly from the engine’s original attack and defense multipliers. Dual-class defenses multiply the two effects, clamped to the original range ({val(data['lo'])}–{val(data['hi'])}).</p><h2 id="type-chart">Damage multiplier chart</h2><div class="scroll" role="region" aria-label="Combat classification chart" tabindex="0"><table>{head}<tbody>{body}</tbody></table></div><h2 id="weather">Weather effects</h2><p>Weather changes damage and, where noted, health or movement. Listed multipliers are at full weather intensity; gradual transitions are unchanged. Safe classes listed here avoid the associated weather penalty.</p><div class="scroll"><table><thead><tr><th>Weather</th><th>Damage boost</th><th>Damage reduction</th><th>Classes exempt from penalty</th><th>Movement penalty</th></tr></thead><tbody>{weather_rows}</tbody></table></div><p><a href="/wiki/regions/">Mission regions</a> · <a href="/wiki/moves/">Combat abilities</a> · <a href="/wiki/">Field Manual</a></p>'''
main.append(BeautifulSoup(content,'html.parser'))
out=Path('wiki/types/index.html');out.parent.mkdir(exist_ok=True);out.write_text(str(d))
print('Classification chart:',len(data['types']),'classes and',len(data['weather']),'weather kinds from unchanged runtime data')

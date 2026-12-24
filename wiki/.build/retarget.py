#!/usr/bin/env python3
"""Build themed native Field Manual pages from pristine upstream HTML.
Only visible text nodes, semantic attributes, approved asset URLs, and archive attribution
are translated. Route names, anchors, filters, source numeric cells and page structure remain.
Historical release bodies deliberately stay source references, never represented as Halo news.
"""
from collections import Counter
from pathlib import Path
import html,json,re,subprocess
from bs4 import BeautifulSoup, NavigableString, Comment
ROOT=Path.cwd()
BASE='772dda6e'
def source(path):
    return subprocess.check_output(['git','show',f'{BASE}:{path}'],text=True)
def soup(path):
    return BeautifulSoup(source(path),'html.parser')
def add(s, fragment):
    return BeautifulSoup(fragment,'html.parser')
def text(el, content):
    el.clear();el.append(NavigableString(content))

types={'Normal':'General-purpose','Fire':'Plasma','Water':'Kinetic','Grass':'Recon','Electric':'Arc','Psychic':'Signal','Poison':'Biohazard','Ground':'Demolition','Flying':'Air support','Bug':'Swarm','Rock':'Heavy ordnance','Ice':'Cryogenic','Fighting':'CQB','Ghost':'Stealth','Dragon':'Siege','Fairy':'Support','Steel':'Armored','Dark':'Covert'}
regions=dict(zip('Kanto Johto Hoenn Sinnoh Unova Kalos Alola Galar Paldea'.split(),['Forerunner Outpost','Installation 04','Reach','Silent Cartographer','New Mombasa','High Charity','Delta Halo','The Ark','Requiem']))
rarity=dict(zip(['Common','Uncommon','Rare','Epic','Legendary'],['Standard','Field','Specialist','Elite','Prototype']))
styles=['mark-v','mark-vi','mark-vi-h3','mark-vi-h4']; armor=['Mark V','Mark VI','Mark VI','Mark VI MOD']
starters=set(map(int,re.findall(r'\bdex:\s*(\d+)',(ROOT/'js/data/starters.js').read_text().split('G.STARTER_BY')[0])))|{179,228}
def skin(i): return styles[i%4] if i in starters else 'scout'
def designation(i): return ('Spartan '+armor[i%4]) if i in starters else 'Covenant Scout'
species={}
for tr in soup('wiki/creatures/index.html').select('table.filterable tbody tr'):
    cells=tr.find_all('td',recursive=False)
    if len(cells)>1:species[cells[1].get_text(' ',strip=True)]=int(cells[0]['data-sort'])
forms={};concept={}
for p in sorted(Path('wiki/forms').glob('*/index.html')):
    s=soup(p);main=s.main
    image=next((x['src'] for x in main.select('img[src]') if '/f/' in x['src']), '')
    m=re.search(r'/pokemon/(\d+)/f/(\d+)/',image)
    if not m: continue
    id_,form=map(int,m.groups())
    heading=main.h1.get_text(' ',strip=True).removesuffix(' MEGA').removesuffix(' PRIMAL')
    variant=' X' if p.parent.name.endswith('-x') else ' Y' if p.parent.name.endswith('-y') else ' Prime' if p.parent.name.endswith('-primal') else ''
    label=f'MJOLNIR Overcharge{variant} · {designation(id_)}'
    forms[heading]=label
    concept[p.parent.name]=id_
    if heading.startswith('Mega ') and heading[5:] not in species:forms[heading[5:]]=label
    if heading.startswith('Primal ') and heading[7:] not in species:forms[heading[7:]]=label
# Exact authored glossary. Longer documented phrases match before shorter terms;
# source identifiers / attributes / code are not sent through this function.
phrases={
 'PokéTide wiki':'Halo Survivor Field Manual','PokéTide Wiki':'Halo Survivor Field Manual',
 'PokéTide':'Halo Survivor','PokeTide':'Halo Survivor','Pokédex':'Combatant directory','Pokedex':'Combatant directory',
 'Pokémon → Fusions':'Armory → Combined loadouts','Pokémon':'combatants','Pokemon':'combatants',
 'Creature directory':'Combatant directory','Species by rarity':'Combatants by service class','Legendary and mythical species directory':'High-value target directory',
 'Partners and evolution':'Spartans and armor refits','Choosing a partner':'Choosing a Spartan','Starter directory':'Spartan deployment directory','Evolution during a run':'Armor refits during a run',
 'The first-partner offer':'The six-pod cryo selection','first-partner offer':'six-pod cryo selection',
 'Run evolution line':'Field refit line','starter families':'deployment families','starter partners':'available Spartans',
 'starting move':'starting ability','Starting move':'Starting ability','Starting Move':'Starting ability',
 'Default starting move':'Default starting ability','Move evolution':'Ability refit','move evolution':'ability refit',
 'Evolve a move':'Refit an ability','Evolve moves':'Refit abilities','Evolves into':'Refits into','Evolve into':'Refit into',
 'How I evolve during a run':'How I activate Overcharge during a run',
 'Mega form pages':'Overcharge configuration pages','Mega forms':'MJOLNIR Overcharge','Mega form':'Overcharge configuration','Mega collection':'Overcharge collection','Mega mode':'Overcharge mode',
 'Mega Evolve':'Activate Overcharge','Mega Evolution':'MJOLNIR Overcharge','Mega Stone':'Overcharge module','Mega Stones':'Overcharge modules','Mega stone':'Overcharge module','Mega stones':'Overcharge modules',
 'regular Mega':'standard Overcharge','Mega bosses':'Overcharged bosses','Mega boss':'Overcharged boss','short Mega':'temporary Overcharge',
 'lasting Mega':'lasting Overcharge','owned Mega':'owned Overcharge','normal Mega':'standard Overcharge','shiny Mega':'service-variant Overcharge',
 'Mega Pokémon':'Overcharged combatants','Mega portrait':'Overcharge portrait','Primal portrait':'Overcharge portrait','Primal form':'Overcharge configuration','Primal forms':'Overcharge configurations',
 'What a Mega gives me':'What Overcharge gives me','a Mega':'an Overcharge','A Mega':'An Overcharge','Megas':'Overcharge configurations','Mega':'Overcharge','Primal':'Overcharge',
 'Limited banner and stones':'Limited requisitions and modules','Limited banner':'Limited requisition','limited banner':'limited requisition',
 'Recruiting and odds':'Requisition and odds','Recruiting (the Gacha screen)':'Requisition orders','Recruiting':'Requisitions','recruit banners':'requisition offers','recruit banner':'requisition offer',
 'recruitment banner':'requisition offer','recruitment banners':'requisition offers','Gacha screen':'Requisition screen','Gacha':'Requisitions','gacha':'requisitions',
 'PC, copies and stars':'Armory, copies and service stars','The PC':'The armory','the PC':'the armory','PC shows':'armory shows','PC screen':'Armory screen','PC and species':'armory and combatants',
 'trainer card':'service card','Trainer card':'Service card','trainer rank':'service rank','Trainer rank':'Service rank','trainer profile':'service profile',
 'Lab and species upgrades':'Armory lab and combatant upgrades','species upgrades':'combatant upgrades','Species upgrades':'Combatant upgrades',
 'held item':'equipped module','held items':'equipped modules','Held item':'Equipped module','Held items':'Equipped modules','item pick':'equipment pickup',
 'Items and shops':'Equipment and supply stations','items and shops':'equipment and supply stations',
 'stardust':'requisition credits','Stardust':'Requisition credits','gold coins':'field credits',
 'yellow ticket':'single requisition ticket','yellow tickets':'single requisition tickets','purple ticket':'multi-requisition ticket','purple tickets':'multi-requisition tickets',
 'Poké Balls':'requisition crates','Poké balls':'requisition crates','Poké Ball':'requisition crate','Poké ball':'requisition crate','Pokeballs':'requisition crates','Pokeball':'requisition crate',
 'Open a ball':'Open a crate','open a ball':'open a crate','open balls':'open crates','Open balls':'Open crates','Ball rarity':'Crate rarity',
 'Rifts and legendary encounters':'Rifts and high-value encounters','legendary and mythical':'high-value and special','legendary research':'high-value research','Legendary research':'High-value research','rift legendaries':'rift targets','rift legendary':'rift target','Judgment legendary':'Judgment target','Legendary Pokémon':'high-value targets','legendaries':'high-value targets',
 'Shiny species':'Service variants','shiny species':'service variants','Shiny Pokémon':'Service variants','shiny Pokémon':'service variants','shiny copies':'service-variant copies','Shiny copies':'Service-variant copies',
 'shiny form':'service-variant configuration','Shiny form':'Service-variant configuration','shiny entry':'service-variant entry','shiny skin':'service-variant skin','shiny fusion skins':'service-variant combined skins','shiny fusions':'service-variant combined loadouts','shiny-only':'service-variant-only','Shiny-only':'Service-variant-only','Shiny':'Service variant','shiny':'service variant','shinies':'service variants',
 'Normal and shiny':'Standard and service variant','normal and shiny':'standard and service variant','normal form':'standard configuration','Normal form':'Standard configuration','normal entry':'standard entry','normal copy':'standard copy',
 'Evolution families':'Refit families','evolution family':'refit family','evolution families':'refit families','evolution line':'refit line','evolution branch':'refit branch','Evolution branch':'Refit branch',
 'Evolution':'Refit','evolution':'refit','evolves':'refits','Evolves':'Refits','evolved':'refitted','Evolved':'Refitted','evolve':'refit','Evolve':'Refit',
 'Partner stars':'Service stars','partner stars':'service stars','partner experience':'combatant experience','Partners':'Spartans','Partner':'Spartan','partners':'Spartans','partner':'combatant',
 'Species':'Combatant','species':'combatants','creatures':'combatants','creature':'combatant','Creatures':'Combatants','Creature':'Combatant',
 'Eggs':'Recovery pods','Egg':'Recovery pod','eggs':'recovery pods','egg':'recovery pod','Hatching':'Recovery','hatching':'recovery','hatches':'opens','Hatch':'Recover','hatch':'recover','hatched':'recovered',
 'Fusion event':'Combined-loadout event','Fusion skins':'Combined-loadout skins','Fusion skin':'Combined-loadout skin','Fusions':'Combined loadouts','Fusion':'Combined loadout','fusion':'combined loadout',
 'Defeat bosses':'Defeat commanders','Bosses':'Commanders','bosses':'commanders','Boss':'Commander','boss':'commander',
 'From the Halo Survivor Field Manual, written from the game’s own data':'Field Manual • upstream engine reference',
 'Browse the wiki':'Browse the Field Manual','Search the wiki':'Search the Field Manual','All wiki pages':'All Field Manual sections',
 'Welcome to the Halo Survivor Field Manual':'Welcome to the Halo Survivor Field Manual',
 'Live in version':'Upstream source version','Live in':'Upstream reference','Live':'Source reference',
 'Version unknown':'Source version unknown'
}
# Explicit runtime mapping of the full original English move/item catalog. Source locale
# data is read from Git, never current translated keys, so old names are reliably matched.
lang=dict((json.loads('"'+k+'"'),json.loads('"'+v+'"')) for k,v in re.findall(r'"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"',source('js/data/lang-en.js')))
dynamic=Path('js/data/halo-dynamic-theme.js').read_text()
moves=dict(row.split('|') for row in re.search(r'const moves=Object.fromEntries\(`(.+?)`',dynamic,re.S).group(1).splitlines())
items=dict(re.findall(r"(\w+):'([^']+)'",re.search(r'const items=\{(.+?)\};',dynamic,re.S).group(1)))
for id_,key in re.findall(r"id:\s*'([^']+)',\s*name:\s*G\.L\('([^']+)'\)",source('js/data/moves.js')):
    if id_ in moves and key in lang:phrases[lang[key]]=moves[id_]
evo=source('js/data/moves.js').split('const EVO = {',1)[1].split('};',1)[0]
for id_,key in re.findall(r"'([^']+)':\s*\[G\.L\('([^']+)'\)",evo):
    if id_ in moves and key in lang:phrases[lang[key]]=moves[id_]+' · Mk II'
for id_,label in items.items():
    if 'item.'+id_ in lang:phrases[lang['item.'+id_]]=label
# Static tables are authoritative for their stable IDs; some shipped English
# labels were out of sync with older locale keys. Resolve those rows directly.
move_page=soup('wiki/moves/index.html')
for row in move_page.select('tr[id^="move-"]'):
    move_id=row['id'].removeprefix('move-'); cell=row.select_one('td.mv b')
    if cell and move_id in moves:phrases[cell.get_text(' ',strip=True)]=moves[move_id]
for row in move_page.select('tr:not([id])'):
    link=row.select_one('td:first-child a[href^="#move-"]')
    cells=row.find_all('td',recursive=False)
    if link and len(cells)>2 and cells[2].find('b'):
        move_id=link['href'].removeprefix('#move-')
        if move_id in moves:phrases[cells[2].get_text(' ',strip=True)]=moves[move_id]+' · Mk II'
for row in soup('wiki/items-and-shops/index.html').select('tr'):
    cells=row.find_all('td',recursive=False)
    if not cells:continue
    old=cells[0].get_text(' ',strip=True);key=re.sub(r'[^a-z0-9]','',old.lower())
    if key in items:phrases[old]=items[key]
# Explicit class-dependent damage text and combat catalogue presentation.
for old,new in types.items():
    for suffix in (' damage',' move damage','-type',' pool',' moves',' move'):
        phrases[old+suffix]=new+suffix.replace(' move',' weapon').replace('-type','-class')
phrases.update({
 'Move directory':'Weapon directory','Move pools':'Weapon pools','Move catalogue':'Weapon catalogue',
 'move catalogue':'weapon catalogue','move list':'weapon list','move slot':'weapon slot','move slots':'weapon slots',
 'Move':'Weapon','Moves':'Weapons','Signature move':'Signature weapon','Signature moves':'Signature weapons',
 'signature move':'signature weapon','signature moves':'signature weapons',
 'Every move fires':'Every weapon fires','every move a combatant can learn':'every weapon a combatant can acquire',
 'teach a new move':'grant a new weapon','upgrade a move':'upgrade a weapon','A move starts':'A weapon starts',
 'the move’s reach':'the weapon’s reach',"the move's reach":"the weapon’s reach",'A move at its maximum':'A weapon at its maximum',
 'Each type has its own pool of moves':'Each combat class has its own weapon pool',
 'moves of the Normal pool':'weapons of the General-purpose pool','moves of the':'weapons of the',
 'pools of its own types':'pools of its own combat classes','the move my combatant starts':'the weapon my combatant starts',
 'renamed and re-typed to':'renamed and reclassified to','own types':'own combat classes',
 'learn the moves':'acquire the weapons','moves over 18 types':'weapons across 18 combat classes',
 'its own starting move':'its own starting weapon','starting ability':'starting weapon','Starting ability':'Starting weapon',
 'Poison application chance':'Biohazard application chance','Poison spikes that badly poison when they burst.':'Biohazard spikes that apply severe toxin exposure when they burst.',
 'Bug horde':'Swarm deployment','Fire 12 scales; armor cap becomes 16.':'Launch 12 armor shards; armor cap becomes 16.',
 'Blast Burn':'Overcharge Plasma Barrage','Rock Blast':'Overcharge Ordnance Salvo','Psywave':'Overcharge Signal Pulse',
 'Shell Spin':'Overcharge Kinetic Orbit','Crystal Rain':'Overcharge Hardlight Barrage','Mega Fire Fang':'Overcharge Thermal Strike',
 'Mega Psychic':'Overcharge Gravity Well','Mega Shadow Ball':'Overcharge Phase Orb','Mega Rock Slide':'Overcharge Heavy Barrage',
 'Mega Crunch':'Overcharge Ambush Strike','Mega Moonblast':'Overcharge Support Pulse',
 'Switch a move off and on':'Switch a weapon off and on',"the move's icon":"the weapon's icon",'a switched-off move':'a switched-off weapon',
 'A switched-off move':'A switched-off weapon','starting moves':'starting weapons','with the move listed here':'with the weapon listed here',
 'combatant definition or type':'combatant definition or class','a second starting ability':'a second starting weapon',
 'the move catalogue has every move':'the weapon catalogue has every weapon','a combatant can learn':'a combatant can acquire',
 'that move’s ladder':'that weapon’s ladder',"that move's ladder":"that weapon's ladder",'a tap on a move icon':'a tap on a weapon icon',
 'switch a move off and on':'switch a weapon off and on','Extra damage on strong type matchups':'Extra damage on strong combat-class matchups',
 'every move fires':'every weapon fires','A new move':'A new weapon','of a move I already have':'of a weapon I already have',
 'renames and re-types':'renames and reclassifies','Types of the signature':'Combat classes of the signature','normal moves':'standard weapons',
 'its types, rarity':'its combat classes, rarity','Type':'Combat class','Types':'Combat classes',
 'selected type':'selected class','their own types':'their own combat classes','the eighteen type icons':'the eighteen combat-class icons',
 'opponent’s types':'opponent’s combat classes',"opponent's types":"opponent's combat classes","arena's type":"arena's class",
 'type chart':'combat-class chart','Frames, titles, types':'Frames, titles, combat classes',
 'A combatant starts':'A combatant enters','a move I already have':'a weapon I already have',
 'The cards a move evolution asks for':'The cards a weapon upgrade asks for','Move evolution':'Weapon upgrade',
 'move evolution':'weapon upgrade','move evolutions':'weapon upgrades','Ability refit':'Weapon upgrade',
 'A move':'A weapon','New move':'New weapon',

})
# Actual proper-name map from full original roster. No name/identity/ID data is deleted.
proper={name:designation(id_) for name,id_ in species.items()}
proper.update(forms)
proper.update({'Hisuian Zoroark':'Combined loadout','Black Kyurem':'Combined loadout · Black variant','White Kyurem':'Combined loadout · White variant'})
phrases.update({
 'MEGA':'OVERCHARGE','PRIMAL':'OVERCHARGE','Wiki':'Manual','WIKI':'FIELD MANUAL','Updates':'Source archive','All updates':'All source updates',
 'Featured: Mega forms':'Featured: MJOLNIR Overcharge','evolutions':'refits','move evolutions':'ability refits','Evolutionist':'Refit specialist','evolving':'refitting',
 'starter data':'deployment pool','No starter evolution line':'No initial refit line','No starter refit line':'No initial refit line',
 'Trail Starter':'Trail Recruit','Summit Trainer':'Summit Operative',
 "A species’":"A combatant’s","a species’":"a combatant’s","A species'":"A combatant’s","a species'":"a combatant’s","the species'":"the combatant’s","their species definition":"their combatant definition",
 'an owned species':'an owned combatant','a species':'a combatant','each species':'each combatant','every species':'every combatant','one species':'one combatant',
 'the selected species':'the selected combatant','the same species':'the same combatant','of a species':'of a combatant','per species':'per combatant','of the species':'of the combatant',
 'A species rarity':'A combatant’s rarity','this species':'this combatant','which species':'which combatant',
 'The active species':'The active combatant','species definition':'combatant definition',
 'move evolutions':'ability refits','Gacha pulls':'Requisition draws','limited pulls':'limited draws',
 'Every type match-up in one table':'Every combat-class interaction in one table','Type chart and weather':'Combat classifications and weather','Type chart':'Combat classification chart',
 'No starter refit line':'No initial refit line','Notes may change':'Source tuning may change',
})
proper.update(phrases);proper.update(regions)
def regex(d):return re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(k) for k in sorted(d,key=len,reverse=True))+r')(?!\w)')
pattern=regex(proper)
def trans(s):
    s=pattern.sub(lambda m:proper[m.group(0)],s)
    for a,b in [('A combatants','A combatant'),('A combatants’','A combatant’s'),('a ability refit','an ability refit'),('Source version: in version','Source version:'),('every move a combatant can acquire','every weapon a combatant can acquire'),('starting ability','starting weapon'),('Starting ability','Starting weapon'),('a ability refit','a weapon upgrade'),('an ability refit','a weapon upgrade'),("that combatants'","that combatant's")]:s=s.replace(a,b)
    return s
def ttype(s):
    return regex(types).sub(lambda m:types[m.group(0)],s)
def rare(s):return re.sub(r'(?<!\w)(Common|Uncommon|Rare|Epic|Legendary)(?!\w)',lambda m:rarity[m.group(0)],s)
def prefix(s): return s.strip().lower()
icons={'i-paw':'helmet','i-mega':'battery','i-ticket':'capsule','i-bag':'backpack','i-map':'map','i-users':'team','i-scroll':'journal','i-book':'manual','i-star':'medal','i-flask':'upgrade','i-rift':'radar','i-trophy':'medal','i-calendar':'calendar','i-settings':'settings','i-chat':'radio'}
online={'clans-and-chat','co-op','daily-challenge','duel','social-and-profile','fusion-event'}
manual_title='Halo Survivor Field Manual'
changes=Counter()
paths=[str(p) for p in sorted(Path('wiki').glob('**/index.html')) if str(p)!='wiki/types/index.html']
def theme(path):
    s=soup(path); main=s.main
    archive=path.startswith('wiki/updates/')
    index=path=='wiki/updates/index.html'
    archive_detail=archive and not index
    original_title=s.title.get_text(strip=True)
    # Theme text only in native display nodes, except historical source body/metadata.
    for n in list(s.find_all(string=True)):
        if isinstance(n,Comment) or not str(n).strip() or any(p.name in ('script','style','svg','code','pre') for p in n.parents):continue
        inside_main=main in n.parents
        if archive and inside_main:
            continue
        v=str(n);x=trans(v)
        parent=n.parent
        if parent.name in ('td','th','span','button','b','a','small') and not archive:
            # Never change the ordinary words "Fire" / "Ground" in a non-type heading.
            classes=parent.get('class',[])
            inside_table=parent.find_parent('table')
            if (parent.name=='button' and path=='wiki/moves/index.html' and v.strip() in types) or any(c.startswith('t-') for c in classes) or (inside_table and (v.strip() in types or re.fullmatch(r'[A-Z][a-z]+(?:\s*/\s*[A-Z][a-z]+)+',v.strip()) and all(part.strip() in types for part in v.strip().split('/')))):
                x=ttype(v)
            if inside_table and (v.strip() in rarity or any(ch in v for ch in '★')):x=rare(x)
        if x!=v:n.replace_with(NavigableString(x));changes['text nodes']+=1
    for el in s.select('[title],[alt],[aria-label],[placeholder],[data-noun],meta[name="description"]'):
        if archive and main in el.parents:continue
        for k in ('title','alt','aria-label','placeholder','data-noun','content'):
            if el.has_attr(k):
                v=el[k];x=rare(ttype(v)) if v in types or v in rarity else trans(v)
                if x!=v:el[k]=x;changes['attributes']+=1
    # Correct the archive and guide status semantics, never claiming upstream releases as Halo.
    if archive:
        s.title.string=('Upstream engine history' if index else 'Upstream release archive · '+original_title.split(' · ')[0])+' · '+manual_title
        if index:
            text(main.h1,'Upstream engine release archive')
            p=next((x for x in main.find_all('p',recursive=False) if 'Every PokéTide update' in x.get_text()),None)
            if p:text(p,'Original PokéTide release notes, retained as historical engine references. These are not Halo Survivor releases, announcements, or statements about current feature availability.')
        else:
            main.h1.insert_before(add(s,'<p class="archive-label">UPSTREAM ENGINE ARCHIVE · HISTORICAL REFERENCE ONLY</p>'))
        # Only archive shell/meta announcements are altered. Exact historical notes remain.
        if main.select_one('.meta'):
            text(main.select_one('.meta'),'Source: original PokéTide release documentation • historical reference, not a Halo release')
        main.h1.insert_after(add(s,'<div class="mbox mbox-warning archive-notice" role="note"><div>This is preserved upstream history. Dates, version labels, names, online events, and availability statements refer to the original PokéTide project by Mnilax, not this fan project.</div></div>'))
    else:
        s.title.string=trans(original_title)
        if main.select_one('.meta'):
            old=main.select_one('.meta').get_text(' ',strip=True)
            ver=re.search(r'Upstream reference\s+([\w.]+)',old)
            text(main.select_one('.meta'),'Field Manual • original engine mechanics reference'+(' · source '+ver.group(1) if ver else ''))
        if path=='wiki/index.html':
            para=next((p for p in main.find_all('p',recursive=False) if 'I write these guides' in p.get_text()),None)
            if para:text(para,'Explore the retained engine mechanics, combat rules, mission progression and collection systems. This manual uses Halo Survivor presentation and preserves upstream data, with provisional illustrations while unique combatant art is developed.')
            strip=main.select_one('.strip')
            if strip:
                if strip.b:text(strip.b,'Engine reference:')
                if strip.a:text(strip.a,'Historical upstream release archive')
                if strip.select_one('.d'):text(strip.select_one('.d'),'Source notes')
        else:
            # Status cards carry upstream versions as historical evidence; do not say Halo is live.
            for node in list(main.find_all(string=True)):
                if node.parent and not isinstance(node,Comment):
                    value=str(node)
                    new=re.sub(r'(?i)Status:\s*(?:Live|Source reference|Upstream source version|Upstream reference)(?:\s+in(?:\s+version)?)?', 'Source version:',value)
                    if new!=value:node.replace_with(new)
        if Path(path).parts[1] in online:
            main.h1.insert_after(add(s,'<div class="mbox mbox-warning archive-notice" role="note"><div>This guide documents the upstream feature, not a promise that multiplayer, accounts, events or other hosted services are enabled in Halo Survivor. Availability is independently determined by this deployment.</div></div>'))
        elif path=='wiki/index.html':
            main.h1.insert_after(add(s,'<div class="mbox mbox-warning archive-notice" role="note"><div>Gameplay references preserve original mechanics and source-version data. Hosted systems and provisional art may differ in availability; see current Halo Survivor release notes in the game.</div></div>'))
        # Replace misleading guest-save statement with observed instance behavior.
        if path=='wiki/social-and-profile/index.html':
            for n in list(main.find_all(string=True)):
                if 'As a guest my progress is not saved when I leave.' in str(n):
                    n.replace_with(str(n).replace('As a guest my progress is not saved when I leave.','Local play stores progress on the current device; sign-in and cloud behavior use this deployment’s separate account implementation.'))
    # Native same-origin link targets/anchors and filter keys are preserved.
    # Type chart was an unresolved upstream static route: now point at regenerated manual chart.
    for a in s.select('a[href="/types/"]'):a['href']='/wiki/types/'
    ico=s.select_one('link[rel="icon"]')
    if ico:ico['href']='/assets/halo/icons/icon-96.png'
    canonical=s.select_one('link[rel="canonical"]')
    if canonical:canonical['href']='/' + path.removesuffix('index.html')
    # Source attribution is a separate dedicated visible footer, not a fake release.
    s.footer.append(add(s,'<p class="source-credit">Unofficial Halo fan project · Halo © Microsoft Corporation · Mechanics &amp; reference source: <a href="https://github.com/Mnilax/poketide">PokéTide by Mnilax</a>.</p>'))
    # All generated-art substitutions use exact known asset patterns.
    for img in s.select('img[src]'):
        src=img['src']
        if src.startswith('/assets/icons/'):new='/assets/halo/icons/icon-96.png'
        elif (m:=re.fullmatch(r'/assets/pokemon/(\d+)(?:/f/\d+)?(?:/s)?/portrait\.png',src)):
            id_=int(m.group(1));new=f'/assets/halo/sprites/{skin(id_)}/portrait.png'
            if img.get('alt'):img['alt']=designation(id_)+((' · Overcharge configuration') if '/f/' in src else '')
        elif src.startswith('/assets/mega/'):
            new='/assets/halo/ui/battery.png'
            if img.get('alt'):img['alt']='MJOLNIR Overcharge module illustration'
        else:continue
        img['src']=new;changes['images']+=1
    for svg in list(s.select('svg.ic')):
        use=svg.find('use');href=use.get('href','') if use else ''
        if href.startswith('#') and href[1:] in icons:
            img=s.new_tag('img',src=f'/assets/halo/ui/{icons[href[1:]]}.png',alt='',**{'class':'ic wiki-art','aria-hidden':'true'})
            svg.replace_with(img);changes['menu icons']+=1
    # Version metadata and the UI remain original structure. Only copy and visual assets change.
    Path(path).write_text(str(s),encoding='utf-8')
for path in paths:theme(path)
# Adapt the actual static search data (never JS source by broad replacement).
idx=json.loads(source('wiki/assets/search-index.js').split('window.WIKI_INDEX=',1)[1].strip().removesuffix(';'))
for row in idx:
    if row[1].startswith('/wiki/updates/'):
        if row[1]=='/wiki/updates/':row[0]='Upstream engine release archive'
        else:row[0]='Upstream reference: '+row[0]
        row[2]='Source archive'
    else:
        row[0]=trans(row[0]);row[2]=trans(row[2])
        if len(row)>3:row[3]=trans(row[3])
    if row[1]=='/types/':row[1]='/wiki/types/'
# Native chart route is built from untouched combat data, not re-created combat values.
if not any(r[1]=='/wiki/types/' for r in idx):idx.append(['Combat classifications and weather','/wiki/types/','Page','type chart weather damage multipliers'])
Path('wiki/assets/search-index.js').write_text('// Field Manual search index: title, original route, section, keywords.\nwindow.WIKI_INDEX='+json.dumps(idx,ensure_ascii=False,separators=(',',':'))+';\n')
print('Rethemed native source pages',len(paths),'search entries',len(idx),'audited changes',dict(changes))

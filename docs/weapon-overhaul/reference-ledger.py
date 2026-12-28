"""Build the first-pass comparison ledger from the verified 0.3.26 native Atlas inventory.
No unmeasured official numeric stats are inferred. Final candidate evidence is separate."""
import json, pathlib, sys
from collections import Counter
p=pathlib.Path(sys.argv[1]); inv=json.loads((p/'inventory.json').read_text()); coverage=json.loads((p/'coverage-receipt.json').read_text()); gear=json.loads((p/'equipment-inventory.json').read_text())
sources={
'infinite': 'https://support.halowaypoint.com/hc/en-us/articles/6882880281364-Halo-Infinite-Weapon-Equipment-and-Vehicle-Inventory',
'equipment':'https://support.halowaypoint.com/hc/en-us/articles/26608497528596-Equipment-in-Halo-Infinite',
'variants':'https://support.halowaypoint.com/hc/en-us/articles/15218713612564-Halo-Infinite-Update-May-10-2023',
'summer2025':'https://support.halowaypoint.com/hc/en-us/articles/36998367856916-Halo-Infinite-Summer-Update-2025-Patch-Notes',
'fleetcom':'https://support.halowaypoint.com/hc/en-us/articles/28737969381780-Halo-Infinite-Fleetcom-Operation-Update-Patch-Notes',
'spring2025':'https://support.halowaypoint.com/hc/en-us/articles/34335369079700-Halo-Infinite-Spring-Update-2025-Patch-Notes',
'halo3':'http://download.microsoft.com/download/F/9/9/F99AB8F0-5191-4EDD-B312-7A9B9E4784FA/Halo3_MNL_EN-US.pdf',
'reach':'https://www.halopedia.org/File:HR_Manual.pdf',
'reachInterview':'https://www.gameinformer.com/b/features/archive/2010/03/31/exclusive-interview-on-the-halo-reach-sandbox.aspx',
'halo4':'https://halo.bungie.org/misc/ExpertZone_Halo4_Guide.pdf',
'halo4Bulletin':'https://halo.bungie.org/halobulletins/68',
'voridus':'https://www.halowaypoint.com/news/the-nightmare-has-awoken',
'serina':'https://news.xbox.com/en-us/2017/07/26/halo-wars-2-gets-double-dlc-drop-serina-operation-spearbreaker-today/',
'tools':'https://learn.microsoft.com/en-us/halo-master-chief-collection/general/overview-tools'}
groups=[
('Halo Infinite campaign','official-identity',['infinite'],'''water-gun bubble body-slam vine-whip confusion thunder-shock thunderbolt shadow-ball psybeam aura-sphere bubble-beam hex air-slash power-gem sucker-punch knock-off dragon-claw outrage play-rough rolling-kick mirror-shot signal-beam electroweb'''),
('Halo Infinite multiplayer 2025','official-identity',['infinite','spring2025','summer2025'],'''night-slash'''),
('Halo Infinite multiplayer 2025','adaptation',['summer2025'],'''metal-claw'''),
('Halo Infinite campaign','official-identity',['infinite'],'''mud-shot rock-tomb thunder-wave'''),
('Halo Infinite campaign','adaptation',['infinite'],'''spikes flame-wheel'''),
('Halo Infinite campaign/equipment','adaptation',['equipment'],'''quick-attack dynamic-punch agility extrasensory circle-throw aqua-ring night-shade aerial-ace tailwind vacuum-wave whirlwind discharge'''),
('Halo Infinite multiplayer (May 2023 onward)','adaptation',['equipment','variants'],'''phantom-force dark-pulse mist-ball'''),
('Halo 3 campaign (2007)','legacy-identity',['halo3'],'''ember flamethrower poison-sting rock-throw bite hyper-beam dragon-breath'''),
('Halo Reach campaign (2010)','legacy-identity',['reach','reachInterview'],'''dragon-rage shadow-sneak'''),
('Halo 4 campaign (2012)','legacy-identity',['halo4','halo4Bulletin'],'''hydro-pump flash-cannon solar-beam energy-ball'''),
('Halo Reach campaign (2010)','adaptation',['reach','reachInterview'],'''harden fairy-wind u-turn'''),
('Halo 4 campaign (2012)','adaptation',['halo4','halo4Bulletin'],'''substitute dazzing-gleam'''.replace('dazzing','dazzling')),
('Halo Reach campaign (2010)','adaptation',['reach'],'''karate-chop'''),
('Halo Wars 2 Awakening the Nightmare (2017)','adaptation',['voridus'],'''sludge toxic toxic-spikes acid-spray venoshock'''),
('Halo Wars 2 Serina DLC (2017)','adaptation',['serina'],'''ice-beam powder-snow hail ice-shard freeze-dry avalanche'''),
('Halo Wars 2 (2017)','adaptation',['voridus','serina'],'''meteor-mash dragon-dance'''),
('Halo Infinite campaign vehicle families','adaptation',['infinite'],'''gust wing-attack bulldoze rock-slide will-o-wisp rollout'''),
('Halo-inspired Survivor abilities','adaptation',['infinite'],'''tackle swords-dance fire-spin heat-wave razor-leaf leaf-storm giga-drain psychic hyper-voice bug-bite string-shot bug-buzz lick bonemerang psycho-cut rapid-spin flame-charge whirlpool seed-bomb electro-ball sand-tomb magnitude ancient-power ominous-wind draining-kiss disarming-voice gyro-ball metal-burst attack-order charm scale-shot''')]
ref={}
for edition,grade,refs,keys in groups:
 for k in keys.split():
  assert k not in ref,k
  ref[k]=dict(edition=edition,identityGrade=grade,sources=refs)
assert set(ref)=={i['id'] for i in inv['defs']},(set(ref)^{i['id'] for i in inv['defs']})
baseline={x['key']:x for x in inv['entries']}; items={x['id']:x for x in gear}
exceptions={'confusion':'Owner-approved rapid blue electric/purple selection art, 5–8 pulse burst, no homing (official modest aim-dependent tracking differs).','bubble':'Owner-approved thin pink needles, homing and delayed damage; canonical supercombine threshold differs.','flame-wheel':'Owner-approved F4 ground flame carpet; canonical charged plasma pool delivery differs.','water-gun':'Owner-approved yellow-orange ballistic tracer with no visible dissipation across screen.','psycho-cut':'Owner-approved actual rotating hardlight blade shape.','aqua-ring':'Owner-approved green rising/fading plus healing motion, separate from hostile plasma.'}
rows=[]
for c in coverage['entries']:
 k=c['key']; form=c['form']; entry=baseline.get(k)
 if entry:
  b=entry['baseId']; b=next((r['baseMoveId'] for r in inv['signatures'] if r['signatureId']==b),b); src=dict(ref[b]); name=entry['name']; stats={k:v for k,v in entry['move'].items() if k not in ('name','desc','type','id','baseName','t')}
  adapted=exceptions.get(b)
  if form=='refit': src['identityGrade']='variant-or-survivor-refit'; adapted=(adapted+' ' if adapted else '')+'Preserve exact refit binding; canonical variant only if its identity is verified.'
  if form=='overcharge': src['identityGrade']='survivor-signature'; adapted=(adapted+' ' if adapted else '')+'Original Survivor Overcharge with exact committed signature binding; not a canon standalone gun.'
  visual=entry.get('attackVisual'); art=entry.get('asset')
 else:
  itemid=k.split(':')[-1]; eq=items[itemid]; b=itemid; name=eq['name']; stats={'hook':eq['hook'],'stats':eq['stats']}; src=dict(edition='Halo-inspired Survivor equipment effect',identityGrade='adaptation',sources=['equipment']); adapted='Direct damage equipment trigger, not a standalone gun.';visual=None;art='assets/items/'+itemid+'.png'
 rows.append(dict(id=c['id'],key=k,baseId=b,form=form,name=name,reference=src,approvedAdaptation=adapted,baseline=dict(runtimeStats=stats,attackVisual=visual,art=art,nativeCapture=c['assetPath'],nativeCastCount=c['nativeCastCount'],nativeFixtureDamage=c['actualDamage']),officialNumeric=None,officialNumericStatus='Not measured; no supported value entered',candidate=None,variance=None))
assert len(rows)==len({r['key'] for r in rows})==len({r['id'] for r in rows})==262
out={'schema':1,'state':'baseline-and-reference-partition-not-completed-candidate','issue':15,'source':coverage['source'],'tree':coverage['tree'],'guide':'0.3.40','counts':dict(Counter(r['form'] for r in rows)),'sources':sources,'normalization':{'anchor':'water-gun','protocol':'Pin exact named game build and mode; consistent shield/health target and AR anchor; compare relative rhythm and role in fictional game only; no direct conversion of physical units.','cadenceTolerance':0.10,'relativeRangePowerTolerance':0.15,'documentedMeasurementUncertaintyTolerance':0.20,'priorRole10SecondBudgetTolerance':0.20},'entries':rows}
pathlib.Path('docs/weapon-overhaul/reference-ledger.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
print('262 rows:',out['counts'], 'base mapping',len(ref))

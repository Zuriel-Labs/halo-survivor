/* Halo weapon presentation: reviewed per-ID field descriptions. No combat values,
 * selection rules, move IDs or numeric modifiers are changed. English is the
 * deliberate themed fallback for languages lacking authored weapon copy. */
(() => {
  const descriptions = Object.fromEntries(`tackle|Strikes every hostile in an arc ahead of you.
quick-attack|Thruster-charge a hostile, striking everything along your route.
swords-dance|Deals no damage: builds weapon damage while active.
agility|Deals no damage: boosts movement speed while active.
harden|Deals no damage: builds armor protection while active.
ember|Launches a plasma bolt at the nearest hostile.
flamethrower|Projects a short cone of flame that burns hostiles.
fire-spin|Plasma charges orbit your armor, providing constant defense.
heat-wave|Releases a burst of plasma in every direction.
water-gun|Fires a piercing round, reliable at any range.
bubble|Fires a spread of needle rounds that slow targets on contact.
hydro-pump|Fires a slow but devastating concussion beam.
aqua-ring|Deals no damage: builds health regeneration.
vine-whip|Sweeps an energy blade in a wide, long-range arc.
razor-leaf|Fires two returning rounds that strike in both directions.
leaf-storm|A wide orbit of drone projectiles strikes nearby hostiles.
giga-drain|A restraint field damages targets close to your armor.
thunder-shock|A fast arc bolt pierces several hostiles.
discharge|Maintains an EMP damage field around your armor.
thunderbolt|An arc discharge jumps from hostile to hostile.
confusion|Fires a homing signal pulse.
psybeam|Projects a broad, heavy-hitting hardlight beam.
psychic|A radial gravity pulse seeks hostiles.
sludge|Launches corrosive material that poisons on impact.
mud-shot|Releases a spread of concussion projectiles that slow hostiles.
gust|Orbiting repulsor charges escort your armor.
wing-attack|A wide aerial sweep knocks hostiles back.
body-slam|A slow, short-range, powerful armored strike.
hyper-voice|A sonic burst spreads in every direction.
poison-sting|Fires a fast toxin dart.
toxic|Leaves biohazard pools that severely poison hostiles that cross them.
bulldoze|A seismic field damages and slows nearby hostiles.
bug-bite|A fast drone strike hits in a short arc.
string-shot|Deploys restraint mines that trap and greatly slow hostiles.
bug-buzz|A continuous drone pulse damages nearby hostiles.
rock-throw|Fires heavy ordnance that knocks the target back.
rock-slide|Heavy payloads fall onto nearby hostiles.
ice-beam|Projects a cryogenic beam that severely slows hostiles.
powder-snow|A cryogenic field around your armor slows hostiles.
karate-chop|A sharp, powerful close-quarters strike ahead.
aura-sphere|A homing concussion orb tracks its target.
lick|A phase lash briefly paralyzes targets.
shadow-ball|A phase orb pierces multiple hostiles.
dragon-rage|Projects a straight-line siege flame.
dragon-dance|Deals no damage: builds weapon damage faster than Combat Focus.
fairy-wind|Releases a support pulse in every direction.
dazzling-gleam|A light burst damages hostiles around your armor.
metal-claw|An armored strike sweeps through hostiles in an arc.
flash-cannon|Projects a piercing hardlight beam.
bite|A quick close-quarters strike knocks hostiles back.
dark-pulse|A disruption pulse strikes in every direction.
night-shade|A phase field damages targets near your armor.
bonemerang|A returning blade strikes hard on the way out and back.
psycho-cut|Signal blades return to your armor.
spikes|Deploys spike mines that detonate on contact.
toxic-spikes|Deploys mines that severely poison targets on detonation.
hail|Cryogenic payloads fall onto hostiles and slow them.
meteor-mash|Two heavy payloads crush hostiles at their landing points.
will-o-wisp|Deploys a floating ignition turret that fires automatically and burns targets.
substitute|Deploys a holographic decoy that remains behind and fires automatically.
aerial-ace|Thrusts ahead and strikes everything along the route.
flame-wheel|Moves through a thermal field, leaving a damaging flame trail.
bubble-beam|Fires a short fan of carbine bursts that slow targets.
hex|A phase charge jumps between hostiles, dealing much more damage to burned, poisoned or slowed targets.
hyper-beam|After a brief wind-up, a broad Spartan Laser beam cuts through targets in its path.
rapid-spin|Each rotary sweep strikes every target within reach.
flame-charge|Rushes ahead and hits hostiles along the route, inflicting a burn.
whirlpool|A vortex pulls hostiles to its center and damages them in pulses.
seed-bomb|After impact, the charge seeks another hostile. Each target can be hit once.
energy-ball|Hardlight rounds curve toward nearby targets.
solar-beam|After a brief wind-up, a broad solar beam cuts through targets in its path.
thunder-wave|An indicated impact zone erupts after a delay, briefly immobilizing survivors.
electro-ball|After impact, the arc charge seeks another hostile. Each target can be hit once.
extrasensory|A sensor shockwave damages nearby targets and knocks them back.
mist-ball|Obscurant charges curve toward nearby targets and slow them on impact.
acid-spray|Corrosive rounds rebound to a different target after impact. Each target can be hit once and is poisoned on impact.
sand-tomb|An entrapment field draws hostiles to the center and damages them in pulses.
magnitude|Successive seismic pulses travel ahead, damaging hostiles and destructible objects.
whirlwind|A repulsor burst damages nearby hostiles and knocks them back.
air-slash|Aerial blades curve toward nearby targets.
signal-beam|After impact, the signal charge seeks another hostile. Each target can be hit once.
u-turn|Rushes ahead, striking hostiles along the route.
rock-tomb|An indicated ordnance strike erupts after a delay, briefly immobilizing survivors.
ancient-power|Orbiting Forerunner charges strike nearby targets.
power-gem|After impact, the hardlight charge seeks another hostile. Each target can be hit once.
ice-shard|Cryogenic shards curve toward nearby targets.
freeze-dry|An indicated cryogenic strike erupts after a delay, briefly immobilizing survivors.
rolling-kick|Each rotary strike hits every hostile within reach.
vacuum-wave|A vacuum pulse damages nearby hostiles and knocks them back.
dynamic-punch|An indicated impact zone erupts after a delay, briefly immobilizing survivors.
shadow-sneak|Phase charges curve toward nearby targets.
ominous-wind|A disruption field draws hostiles to the center and damages them in pulses.
dragon-breath|Siege rounds spread in a short cone and slow targets on impact.
dragon-claw|A sweeping siege blade strikes hostiles in an arc ahead.
outrage|Each siege sweep strikes every target within reach.
draining-kiss|Homing rounds curve toward nearby targets. A hit restores health.
play-rough|A sweeping breach strike hits hostiles in an arc ahead.
disarming-voice|A disarm pulse damages nearby hostiles and knocks them back.
mirror-shot|After impact, the reflective charge seeks another hostile. Each target can be hit once.
gyro-ball|Each gyro rotation hits every hostile within reach.
sucker-punch|Counterstrike charges curve toward nearby targets.
night-slash|Each covert blade sweep strikes any hostile within reach.`.split('\n').map(s=>s.split('|')));
  const native = {
    'venoshock': ['Detonate accumulated poison on hostiles within {radius}, dealing damage ×(1 + {tickFactor} × ticks left) and removing it. If no poison is present, deal {fallbackPercent}% damage within {fallbackRadius}.','Poison also spreads to hostiles within {spreadRadius}.'],
    'metal-burst': ['Store incoming HP damage for {duration}s, then discharge {dmg} + {counterPercent}% of it within {radius}.','Discharges {rings} rings; each one deals +{bonusPercent}% damage.'],
    'avalanche': ['Deploy {count} cryo barriers along a {arcDegrees}° arc, {radius} away, for {duration}s. Each breaks after {contacts} contacts; commanders pass through after {bossDelay}s.','Deploys {count} barriers; when one breaks, nearby hostiles are slowed {slowPercent}% for {slowDuration}s.'],
    'phantom-force': ['Phase out and become invulnerable for {duration}s, then reappear behind the densest hostile group within {radius} and strike everything within {hitRadius}.','The initial phase shift also strikes within {hitRadius}.'],
    'tailwind': ['Deploy a {length}×{width} acceleration lane for {duration}s. While inside, move {speedPercent}% faster; every {tick}s hostiles in the lane take damage and are pushed back.','The lane doubles in length to {evolvedLength}.'],
    'electroweb': ['Link up to {count} hostiles within {radius} for {duration}s. {sharePercent}% of the damage one actually takes transfers to the others without further chaining.','Links {count} hostiles; {sharePercent}% of actual damage transfers.'],
    'knock-off': ['Strike the hostile with lowest HP percentage within {radius}. It takes ×{executeK} damage below {thresholdPercent}% HP (commanders ×{bossK}). Only a kill lets the strike jump to another target, up to {count} hits.','Every new kill in the chain drops {xpCrystal} bonus XP pickup.'],
    'attack-order': ['Deploy {count} sentinels for {duration}s. They pursue hostiles and strike every {tick}s; no more than {bugCap} at once.','Deploys {count} sentinels; each hit adds {poison} poison stack.'],
    'rollout': ['Launch an ordnance sphere at speed {speed} for {life}s. Each new hostile it hits makes it {sizePercent}% bigger and {damagePercent}% stronger, up to ×{growthCap} each.','Launches {stoneCount} ordnance spheres rolling sideways.'],
    'circle-throw': ['Grab the closest non-commander hostile and throw it toward a group at speed {speed}, for up to {life}s. It damages hostiles along the route and within {hitRadius} of its landing point.','The landing blast radius increases to {hitRadius}.'],
    'charm': ['Convert up to {count} non-commander hostiles within {radius} for {duration}s. They pursue other hostiles, dealing contact damage every {tick}s; their kills count as yours.','Converts {count} hostiles for {duration}s.'],
    'scale-shot': ['Launch {count} armor shards in a spiral. Each hit grants {armorPerHit} armor for {armorDuration}s, up to {armorCap}.','Launches {count} armor shards; armor can reach {armorCap}.']
  };
  const strings = {
    'text.08709d537f':'×1.8 damage, +1 returning projectile and more range',
    'text.1b4d9e12ec':'×1.7 damage, +2 bombardment payloads and more radius',
    'text.d1284cf0d1':'+1 bombardment payload',
    'text.a136ec8c75':'+1 returning projectile',
    'text.b46d49cdeb':'+1 returning projectile and +40% damage',
    'text.d14d01a50d':'+2 bombardment payloads and -20% cooldown',
    'text.9f24b1e281':'×1.8 damage, wider and longer-lasting fields',
    'atlas.kind.aura':'Damage field','life.kind.aura':'Damage field',
    'atlas.kind.boomerang':'Returning projectile','life.kind.boomerang':'Returning projectile',
    'atlas.count.boomerang':'Returning projectiles',
    'atlas.kind.meteor':'Bombardment','life.kind.meteor':'Bombardment',
    'atlas.count.meteor':'Payloads',
    'atlas.kind.zone':'Acceleration lane','life.kind.zone':'Acceleration lane',
    'moves12.critDesc':'+3% crit chance. Unlocks Disarm Strike · Mk II.',
    'moves12.artError':"Couldn't load weapon art. Reload the page to try again."
  };
  for(const [id, pair] of Object.entries(native)) {
    const def=G.Moves.BY_ID[id];
    if(!def)continue;
    strings[def.descKey]=pair[0];strings[def.evoKey]=pair[1];
    if(G.Moves.EVO[id])strings['moves12.'+id+'.evolutionName']=G.Moves.EVO[id][0];
    strings['moves12.'+id+'.name']=G.HaloDynamic.moves[id];
  }
  // Keep named fields/placeholder values live for all selectable languages.
  const locales=['en','es','pt-BR','ru','fr','de','it','ja','tr','vi','zh','zh-Hant'];
  for(const [id, text] of Object.entries(descriptions))strings['halo.weapon.'+id+'.desc']=text;
  for(const lang of locales)G.HaloLocales.extend(lang,strings);
  for(const id of Object.keys(descriptions)){
    if(G.Moves.BY_ID[id])G.Moves.BY_ID[id].desc=G.L('halo.weapon.'+id+'.desc');
  }
  function description(m) {
    if(!m)return m;
    if(native[m.id])m.desc=G.Moves12Text(m.descKey,m);
    else if(descriptions[m.id])m.desc=G.L('halo.weapon.'+m.id+'.desc');
    return m;
  }
  for(const id of Object.keys(native))description(G.Moves.BY_ID[id]);
  const priorInstance=G.Moves.instance,priorUp=G.Moves.levelUp,priorEvolve=G.Moves.evolve,priorInfo=G.Moves.evoInfo;
  G.Moves.instance=function(...args){return description(priorInstance.apply(this,args));};
  G.Moves.levelUp=function(m,...args){const ok=priorUp.call(this,m,...args);if(ok)description(m);return ok;};
  G.Moves.evolve=function(m,...args){const ok=priorEvolve.call(this,m,...args);if(ok)description(m);return ok;};
  const evoKeys={boomerang:'text.08709d537f',meteor:'text.1b4d9e12ec',trail:'text.9f24b1e281'};
  G.Moves.evoInfo=function(m,...args){const info=priorInfo.call(this,m,...args);if(info){if(native[m.id])info.text=G.Moves12Text(m.evoKey,G.Moves12Data.resolve(m.id,{lvl:m.lvl,evolved:true}));else if(evoKeys[m.kind])info.text=G.L(evoKeys[m.kind]);}return info;};
  // Native ladders cache localized text when loaded. Re-theme only named display phrases.
  for(const d of G.Moves.ALL) {
    if(d.kind==='meteor'&&d.ups[3]){d.ups[0].t=G.L('text.d1284cf0d1');d.ups[3].t=G.L('text.d14d01a50d');}
    if(d.kind==='boomerang'&&d.ups[3]){d.ups[0].t=G.L('text.a136ec8c75');d.ups[3].t=G.L('text.b46d49cdeb');}
  }
  G.HaloWeaponDescriptions=Object.freeze({ ids:Object.freeze([...Object.keys(descriptions),...Object.keys(native)]), locales:Object.freeze(locales) });
})();

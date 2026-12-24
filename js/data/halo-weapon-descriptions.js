/* Halo weapon presentation: reviewed per-ID field descriptions. No combat values,
 * selection rules, move IDs or numeric modifiers are changed. English is the
 * deliberate themed fallback for languages lacking authored weapon copy. */
(() => {
  const descriptions = Object.fromEntries(`tackle|Strikes every hostile in an arc ahead of you.
quick-attack|Thruster-charge a hostile, striking everything along your route.
swords-dance|Deals no damage: builds weapon damage while active.
agility|Deals no damage: builds movement-speed stacks while active; this is a sustained thruster boost, not a directional dash.
harden|Deals no damage: builds temporary armor protection. This sustained armor-lock adaptation does not grant invulnerability.
ember|Launches a plasma bolt at the nearest hostile.
flamethrower|Projects a short cone of flame that burns hostiles.
fire-spin|Plasma charges orbit your armor, providing constant defense.
heat-wave|Releases a burst of plasma in every direction.
water-gun|Fires a piercing assault-rifle round. Best at close-to-medium range; weapon upgrades add damage, rounds and piercing.
bubble|Fires a spread of needles that slow targets on first impact; embedded needles burst after 0.44 s. Damage splits 40% on impact and 60% in the delayed burst.
hydro-pump|Fires a powerful precision beam through hostiles in its path. The beam stops at walls.
aqua-ring|Deals no damage: builds health regeneration.
vine-whip|Sweeps an energy blade in a wide, long-range arc.
razor-leaf|Fires two returning hardlight discs that strike in both directions.
leaf-storm|A wide orbit of drone projectiles strikes nearby hostiles.
giga-drain|A containment field damages hostiles close to your armor. It does not heal.
thunder-shock|A fast arc bolt pierces several hostiles.
discharge|Maintains an EMP damage field around your armor.
thunderbolt|An arc discharge jumps from hostile to hostile.
confusion|Fires a guided plasma pulse that curves toward a hostile.
psybeam|Projects a broad, heavy-hitting hardlight beam.
psychic|Releases a radial energy pulse whose bolts seek nearby hostiles.
sludge|Launches corrosive material that poisons on impact.
mud-shot|Throws sticky plasma grenades that attach to enemies, walls or props. Each detonates after 0.68 s, sharing damage among targets in the blast. Each piercing upgrade adds 40% to the shared splash budget; individual targets cannot exceed direct hit damage. The slow effect is retained.
gust|Orbiting repulsor charges escort your armor.
wing-attack|A wide aerial sweep knocks hostiles back.
body-slam|A slow, short-range, powerful armored strike.
hyper-voice|A sonic burst spreads in every direction.
poison-sting|Fires a fast infusion-coated spike that applies poison on impact. This is a survivor adaptation of the Spiker.
toxic|Leaves biohazard pools that severely poison hostiles that cross them.
bulldoze|A seismic field damages and slows nearby hostiles.
bug-bite|A fast drone strike hits in a short arc.
string-shot|Deploys restraint mines that trap and greatly slow hostiles.
bug-buzz|A continuous drone pulse damages nearby hostiles.
rock-throw|Fires heavy knockback ordnance. The current attack damages targets on contact, not with an additional splash explosion.
rock-slide|Heavy payloads fall onto nearby hostiles.
ice-beam|Projects a cryogenic beam that severely slows hostiles.
powder-snow|A cryogenic field around your armor slows hostiles.
karate-chop|A sharp, powerful close-quarters strike ahead.
aura-sphere|Fires a guided micro-missile that tracks nearby hostiles.
lick|A phase lash briefly paralyzes targets.
shadow-ball|Fires a piercing plasma bolt at ranged hostiles.
dragon-rage|Projects a focused plasma beam through targets in its path. The beam stops at walls.
dragon-dance|Deals no damage: builds weapon-damage stacks more frequently than Damage Boost, with less damage per stack.
fairy-wind|Releases shield-powered offensive bolts in every direction. This adapted attack does not provide a protective barrier.
dazzling-gleam|A light burst damages hostiles around your armor.
metal-claw|An armored strike sweeps through hostiles in an arc.
flash-cannon|Fires a straight piercing railgun blast through targets in its path. The blast stops at walls.
bite|A quick close-quarters strike knocks hostiles back.
dark-pulse|A shroud-themed offensive burst strikes in every direction. It does not conceal the player.
night-shade|A camouflage-themed disruption field damages targets near your armor. It does not grant invisibility.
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
bubble-beam|Fires a close-range fan of shotgun pellets that slow targets on impact.
hex|An arc charge jumps between hostiles and deals extra damage to targets already burned, poisoned or slowed.
hyper-beam|After a brief wind-up, a broad Spartan Laser beam cuts through targets in its path.
rapid-spin|Each rotary sweep strikes every target within reach.
flame-charge|Rushes ahead and hits hostiles along the route, inflicting a burn.
whirlpool|A vortex pulls hostiles to its center and damages them in pulses.
seed-bomb|After impact, the charge seeks another hostile. Each target can be hit once.
energy-ball|Hardlight rounds curve toward nearby targets.
solar-beam|After a brief wind-up, a broad precision hardlight beam cuts through targets in its path.
thunder-wave|A marked electric impact zone erupts once after a brief delay and immobilizes survivors. This is a survivor adaptation of the Dynamo Grenade.
electro-ball|After impact, the arc charge seeks another hostile. Each target can be hit once.
extrasensory|A sensor shockwave damages nearby targets and knocks them back.
mist-ball|A shroud-themed guided disruption charge curves toward hostiles and slows them on impact. It does not obscure vision.
acid-spray|Corrosive rounds rebound to a different target after impact. Each target can be hit once and is poisoned on impact.
sand-tomb|An entrapment field draws hostiles to the center and damages them in pulses.
magnitude|Successive seismic pulses travel ahead, damaging hostiles and destructible objects.
whirlwind|A repulsor burst damages nearby hostiles and knocks them back.
air-slash|Launches guided micro-missiles that curve toward nearby hostiles.
signal-beam|After impact, the signal charge seeks another hostile. Each target can be hit once.
u-turn|Rushes ahead, striking hostiles along the route.
rock-tomb|A marked ordnance strike detonates after a short warning and briefly immobilizes survivors. This is a fixed-impact adaptation of the Frag Grenade.
ancient-power|Orbiting Forerunner charges strike nearby targets.
power-gem|A hardlight charge ricochets to a different hostile after impact. Each target is hit once; the current attack does not add a separate splash explosion.
ice-shard|Cryogenic shards curve toward nearby targets.
freeze-dry|An indicated cryogenic strike erupts after a delay, briefly immobilizing survivors.
rolling-kick|Each rotary strike hits every hostile within reach.
vacuum-wave|A vacuum pulse damages nearby hostiles and knocks them back.
dynamic-punch|An indicated impact zone erupts after a delay, briefly immobilizing survivors.
shadow-sneak|Fires seeking crystalline rounds that curve toward nearby hostiles. This adapted attack does not use the Needler’s delayed burst.
ominous-wind|A disruption field draws hostiles to the center and damages them in pulses.
dragon-breath|Fires a short cone of fuel-rod scatter rounds that slow on impact. This adapted attack does not use the standard launcher’s splash explosion.
dragon-claw|A sweeping siege blade strikes hostiles in an arc ahead.
outrage|Each siege sweep strikes every target within reach.
draining-kiss|Homing rounds curve toward nearby targets. A hit restores health.
play-rough|A sweeping breach strike hits hostiles in an arc ahead.
disarming-voice|A disarm pulse damages nearby hostiles and knocks them back.
mirror-shot|A plasma charge ricochets to a different hostile after impact. Each target can be hit once.
gyro-ball|Each gyro rotation hits every hostile within reach.
sucker-punch|Launches a guided rocket toward a nearby hostile. In this survivor adaptation the current rocket damages on contact, without an additional splash explosion.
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
    'moves12.critDesc':'+3% crit chance. Unlocks Skewer · Refit.',
    'moves12.artError':"Couldn't load weapon art. Reload the page to try again."
  };
  const factionNames={U:'UNSC',C:'Covenant',B:'Banished',F:'Forerunner'};
  function factionCopy(id,text) {
    const tag=G.HaloDynamic.arsenalFaction[id];
    if(!tag)return text;
    return factionNames[tag[0]]+(tag.endsWith('*')?' · Survivor adaptation':'')+' · '+text;
  }
  // Register the actual original name keys as well as data-object aliases.
  const moveSourceKeys={"tackle":"text.60d14b464e","quick-attack":"text.efdb66cbf0","swords-dance":"text.58a4761cc2","agility":"text.0be37caa8f","harden":"text.ef1acb37ad","ember":"text.7bd9c902f5","flamethrower":"text.aa3b3a36cb","fire-spin":"text.953158c565","heat-wave":"text.82809b7f53","water-gun":"text.2f9ea2a5c1","bubble":"text.b41bd1cade","hydro-pump":"text.cfe3545166","aqua-ring":"text.fa91de8199","vine-whip":"text.3642ce530e","razor-leaf":"text.f735a99aa6","leaf-storm":"text.8256113705","giga-drain":"text.c278c4a985","thunder-shock":"text.dae8900a8a","discharge":"text.dd41f7be1f","thunderbolt":"text.08a2ec75f5","confusion":"text.fae92925aa","psybeam":"text.96c017936b","psychic":"text.3c23e2670b","sludge":"text.84377c167d","mud-shot":"text.2da600af78","gust":"text.bea627f8ee","wing-attack":"text.735938c6c2","body-slam":"text.0b3d0e5457","hyper-voice":"text.6269cac8f6","poison-sting":"text.0dd6a0d501","toxic":"text.32b2bbfa1f","bulldoze":"text.792f9da555","bug-bite":"text.c15457f8af","string-shot":"text.c9828d045d","bug-buzz":"text.c386014fcc","rock-throw":"text.4c0aa47fb0","rock-slide":"text.6047ac1d65","ice-beam":"text.580dad2aeb","powder-snow":"text.96f4d6c2ea","karate-chop":"text.fb76824482","aura-sphere":"text.f9c491d915","lick":"text.d4688a974b","shadow-ball":"text.6e4ee04995","dragon-rage":"text.d930050b14","dragon-dance":"text.2be685f10f","fairy-wind":"text.3a456714c6","dazzling-gleam":"text.ce55ce697e","metal-claw":"text.7ef679f67c","flash-cannon":"text.ec47e7a7fe","bite":"text.fc8e368056","dark-pulse":"text.4c2db42950","night-shade":"text.d5fc267347","bonemerang":"text.80e5c0c752","psycho-cut":"text.e25fb7bcd9","spikes":"text.26521fa728","toxic-spikes":"text.fbe545312e","hail":"text.7501dc8896","meteor-mash":"text.f69e5a7e08","will-o-wisp":"text.187415dbc6","substitute":"text.6a295f060b","aerial-ace":"text.116ef2d829","flame-wheel":"text.f06b2eee78","bubble-beam":"text.06bbe5dd0b","hex":"text.06e8f4c078"};
  const evolutionSourceKeys={"tackle":"text.c3449cff70","quick-attack":"text.bc190d4c04","body-slam":"text.48c87babd2","hyper-voice":"text.35112bfd50","ember":"text.734c86c149","flamethrower":"text.97d928ef68","fire-spin":"text.e38be3dae7","heat-wave":"text.17e35e24e6","water-gun":"text.621b472fb6","bubble":"text.3895894ce1","hydro-pump":"text.86a36c7b25","vine-whip":"text.e5f029ae7d","razor-leaf":"text.c5a7c2b6f2","leaf-storm":"text.44dbc9c05a","giga-drain":"text.7b4f5bbdb5","thunder-shock":"text.b483d05993","discharge":"text.6a90eb2f17","thunderbolt":"text.78b4702df6","confusion":"text.47b0c8ac70","psybeam":"text.8b68a5d710","psychic":"text.9d7596c486","sludge":"text.a86693f74a","poison-sting":"text.74a831aa3c","toxic":"text.f581dd367e","mud-shot":"text.8615b2cf06","bulldoze":"text.99a1e913eb","gust":"text.b9a12907bd","wing-attack":"text.33e8eeabaa","bug-bite":"text.2030adcb65","string-shot":"text.aa3c39e0f8","bug-buzz":"text.725282931a","rock-throw":"text.9cea923469","rock-slide":"text.a7532dce5c","ice-beam":"text.54be23c9b8","powder-snow":"text.3c9fdb3211","karate-chop":"text.c5c6cd93fd","aura-sphere":"text.c78d33ebea","lick":"text.56e5abb86a","shadow-ball":"text.22ebd75463","dragon-rage":"text.d894ebd991","fairy-wind":"text.0a1f34049b","dazzling-gleam":"text.22e1d6e45a","metal-claw":"text.bdbc021f58","flash-cannon":"text.a2947a3e9f","bite":"text.7f3cd5466b","dark-pulse":"text.d592d5e734","night-shade":"text.a4e9caee94","bonemerang":"text.af2e069c81","psycho-cut":"text.64db6d7eeb","spikes":"text.b8ba7e825c","toxic-spikes":"text.fed3c7f043","hail":"text.b265075a59","meteor-mash":"text.cc0a54bac5","will-o-wisp":"text.12bcb59b74","substitute":"text.93951b96eb","aerial-ace":"text.7bd0e57d85","flame-wheel":"text.091c31edd0","bubble-beam":"text.a97b8bb610","hex":"text.80eeb71262"};
  for(const [id,key] of Object.entries(moveSourceKeys))strings[key]=G.HaloDynamic.moves[id];
  for(const [id,key] of Object.entries(evolutionSourceKeys))strings[key]=G.HaloDynamic.refitName(id);
  for(const id of Object.keys(G.HaloDynamic.moves)) {
    if(!moveSourceKeys[id] && !native[id]) {
      strings['moves38.'+id+'.name']=G.HaloDynamic.moves[id];
      strings['moves38.'+id+'.desc']=factionCopy(id,descriptions[id]);
      strings['moves38.'+id+'.evo']=G.HaloDynamic.refitName(id);
    }
  }
  const directDescriptionKeys={"ember":"text.609e566cd0","flamethrower":"text.94f1083be7","fire-spin":"text.320802a767","heat-wave":"text.86228dcfd7","water-gun":"text.7a6f708190","bubble":"text.493d5b7a65","hydro-pump":"text.34cd4dec77","vine-whip":"text.0a8f5255b0","razor-leaf":"text.63cef0215d","leaf-storm":"text.9be3043aeb","giga-drain":"text.c1bc41c42c","psybeam":"text.32fd563ac8","psychic":"text.d238c64dfd","sludge":"text.84ffa247e8","mud-shot":"text.0987ec0827","gust":"text.3c9457fab1","wing-attack":"text.2e00ad056c","body-slam":"text.45f0d50d29","poison-sting":"text.63f2c24a61","bug-bite":"text.63a78996c5","string-shot":"text.0630fb7c95","bug-buzz":"text.9ec3842730","rock-throw":"text.e3db7178b0","rock-slide":"text.2798d94196","lick":"text.b924535e7f","shadow-ball":"text.07a9d0f21f","dragon-rage":"text.abec2beceb","dragon-dance":"text.beac34c050","fairy-wind":"text.f1541151d2","metal-claw":"text.af324a2155","flash-cannon":"text.1b4c91331d","bite":"text.420be5bfb3","dark-pulse":"text.92b1cc4f25","night-shade":"text.cededb6488","bonemerang":"text.f462bf4f81","psycho-cut":"text.40af5f0d71","hail":"text.e6d00a4a9c","meteor-mash":"text.2b46b4cf1d","bubble-beam":"text.c3ccbd6dc7","hex":"text.5495fa274c","tackle":"text.d892eb316e","quick-attack":"text.3b4192e413","swords-dance":"text.f42a3e55f7","agility":"text.d674be8216","harden":"text.55f9715971","aqua-ring":"text.3be1327fb3","thunder-shock":"text.35e25ef671","discharge":"text.9ca34e3822","thunderbolt":"text.2fbf828307","confusion":"text.c3921abfe4","hyper-voice":"text.4e5d0016d0","toxic":"text.9e99b07bd2","bulldoze":"text.0006f78f8f","ice-beam":"text.34f784b778","powder-snow":"text.c669aaab04","karate-chop":"text.c087e38b4d","aura-sphere":"text.677a327a3c","dazzling-gleam":"text.51e0a1683e","spikes":"text.72dab39711","toxic-spikes":"text.0b63a7fd62","will-o-wisp":"text.7562c168aa","substitute":"text.08c8a68630","aerial-ace":"text.67c9c43781","flame-wheel":"text.15ace1d5fa"};
  for(const [id,key] of Object.entries(directDescriptionKeys))strings[key]=factionCopy(id,descriptions[id]);
  for(const [id, pair] of Object.entries(native)) {
    const def=G.Moves.BY_ID[id];
    if(!def)continue;
    strings[def.descKey]=factionCopy(id,pair[0]);strings[def.evoKey]=pair[1];
    if(G.Moves.EVO[id])strings['moves12.'+id+'.evolutionName']=G.Moves.EVO[id][0];
    strings['moves12.'+id+'.name']=G.HaloDynamic.moves[id];
  }
  // Keep named fields/placeholder values live for all selectable languages.
  const locales=['en','es','pt-BR','ru','fr','de','it','ja','tr','vi','zh','zh-Hant'];
  for(const [id, text] of Object.entries(descriptions))strings['halo.weapon.'+id+'.desc']=factionCopy(id,text);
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

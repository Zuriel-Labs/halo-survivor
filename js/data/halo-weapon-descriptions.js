/* Halo weapon presentation: reviewed per-ID field descriptions. No combat values,
 * selection rules, move IDs or numeric modifiers are changed. English is the
 * deliberate themed fallback for languages lacking authored weapon copy. */
(() => {
  const descriptions = Object.fromEntries(`tackle|Strikes hostiles and destructible objects in an arc ahead of your armor.
quick-attack|Automatically rush toward the target direction, stopping at obstacles and striking hostiles along the route. Grants 0.3 s of hit protection.
swords-dance|Deals no direct damage. Builds temporary weapon-damage stacks.
agility|Deals no damage: builds movement-speed stacks while active; this is a sustained thruster boost, not a directional dash.
harden|Deals no damage: builds temporary armor protection. This sustained armor-lock adaptation does not grant invulnerability.
ember|Fires rapid plasma bolts toward the nearest hostile; each volley shares its total damage.
flamethrower|Sweeps a continuous white-hot flame across the front arc. The firing-start facing is fixed, upgrades lengthen the alternating sweep and shorten its interval.
fire-spin|Plasma charges orbit your armor and repeatedly damage hostiles they touch. They do not block incoming attacks.
heat-wave|Fires plasma bolts outward in every direction.
water-gun|Fires a rapid sequence of piercing golden tracers. Upgrades increase volleys and piercing; the damage budget is shared across the shots.
bubble|Fires needles radially in every direction; they home toward hostiles and slow on first impact. Each embedded needle bursts after 0.44 s; damage splits 40% on impact and 60% in the delayed burst.
hydro-pump|Fires a powerful precision beam through hostiles in its path. The beam stops at walls.
aqua-ring|Deals no damage: builds health regeneration.
vine-whip|Sweeps an energy blade in a wide, long-range arc.
razor-leaf|Fires returning hardlight discs that strike in both directions.
leaf-storm|A wide orbit of drone projectiles strikes nearby hostiles.
giga-drain|A containment field damages hostiles close to your armor. It does not heal.
thunder-shock|Fires a fast piercing Arc bolt.
discharge|Pulses Arc damage around your armor. It does not disable enemy weapons.
thunderbolt|An Arc discharge chains between nearby hostiles, losing 15% damage at each jump.
confusion|Fires 5–8 rapid, straight electric-blue plasma bolts per burst. Damage is shared across the burst; bolts never track targets.
psybeam|Projects a sustained golden beam in three damage pulses. Solid cover stops the beam.
psychic|Fires radial Signal bolts that seek nearby hostiles.
sludge|Launches corrosive material that poisons on impact.
mud-shot|Throws sticky plasma grenades that attach to enemies, walls or props. Each detonates after 0.68 s, sharing damage among targets in the blast. Each piercing upgrade adds 40% to the shared splash budget; individual targets cannot exceed direct hit damage. The slow effect is retained.
gust|Orbiting repulsor charges escort your armor.
wing-attack|A wide aerial sweep knocks hostiles back.
body-slam|A slow, short-range, powerful armored strike.
hyper-voice|A sonic burst spreads in every direction.
poison-sting|Fires a fast infusion-coated spike that applies poison on impact. This is a survivor adaptation of the Spiker.
toxic|Leaves biohazard pools that severely poison hostiles that cross them.
bulldoze|A seismic field damages and slows nearby hostiles.
bug-bite|A close-range Sentinel strike hits in an arc ahead of you.
string-shot|Deploys mines that arm after 0.35 s. A triggered mine damages and slows nearby hostiles; it does not imprison them.
bug-buzz|A Sentinel field repeatedly pulses damage around your armor.
rock-throw|Fires heavy knockback ordnance. The current attack damages targets on contact, not with an additional splash explosion.
rock-slide|Heavy payloads fall onto nearby hostiles.
ice-beam|Projects a sustained cryogenic beam in three pulses, slowing hostiles.
powder-snow|A cryogenic field around your armor slows hostiles.
karate-chop|A sharp, powerful close-quarters strike ahead.
aura-sphere|Fires guided micro-missiles that impact and release bounded splash damage.
lick|A stun-baton strike hits in a close arc and slows hostile movement. It does not immobilize targets.
shadow-ball|Fires a piercing plasma bolt at ranged hostiles.
dragon-rage|Projects a sustained focused plasma beam in three damage pulses. Solid cover stops the beam.
dragon-dance|Deals no damage: builds weapon-damage stacks more frequently than Damage Boost, with less damage per stack.
fairy-wind|Releases shield-powered offensive bolts in every direction. This adapted attack does not provide a protective barrier.
dazzling-gleam|A light burst damages hostiles around your armor.
metal-claw|An armored strike sweeps through hostiles in an arc.
flash-cannon|Fires a straight piercing railgun blast through targets in its path. The blast stops at walls.
bite|A quick close-quarters strike knocks hostiles back.
dark-pulse|A shroud-themed offensive burst strikes in every direction. It does not conceal the player.
night-shade|A camouflage-themed disruption field damages targets near your armor. It does not grant invisibility.
bonemerang|A returning ordnance charge hits on the outward and return paths.
psycho-cut|Signal blades return to your armor.
spikes|Deploys spike mines that detonate on contact.
toxic-spikes|Deploys mines that severely poison targets on detonation.
hail|Cryogenic payloads fall onto hostiles and slow them.
meteor-mash|Heavy payloads crush hostiles at their landing points.
will-o-wisp|Deploys a floating ignition turret that fires automatically and burns targets.
substitute|Deploys a holographic decoy that remains behind and fires automatically.
aerial-ace|Thrusts ahead and strikes everything along the route.
flame-wheel|Leaves damaging thermal patches along your movement path; they burn hostiles and linger for a limited time.
bubble-beam|Fires a close-range fan of shotgun pellets that slow targets on impact.
hex|An arc charge jumps between hostiles, releasing part of each hit as a delayed electrical burst. Targets already burned, poisoned or slowed take extra damage.
hyper-beam|After a brief wind-up, a broad Spartan Laser beam cuts through targets in its path.
rapid-spin|Each rotary sweep strikes every target within reach.
flame-charge|Rushes ahead and hits hostiles along the route, inflicting a burn.
whirlpool|A vortex pulls hostiles to its center and damages them in pulses.
seed-bomb|After impact, the charge seeks another hostile. Each target can be hit once.
energy-ball|Hardlight rounds curve toward nearby targets.
solar-beam|After a brief wind-up, a broad precision hardlight beam cuts through targets in its path.
thunder-wave|An incoming dynamo charge emits three brief electric damage pulses. The first impact briefly immobilizes ordinary targets.
electro-ball|After impact, the arc charge seeks another hostile. Each target can be hit once.
extrasensory|A sensor shockwave damages nearby targets and knocks them back.
mist-ball|A shroud-themed guided disruption charge curves toward hostiles and slows them on impact. It does not obscure vision.
acid-spray|Corrosive rounds rebound to a different target after impact. Each target can be hit once and is poisoned on impact.
sand-tomb|An entrapment field draws hostiles to the center and damages them in pulses.
magnitude|Successive seismic pulses travel ahead, damaging hostiles and destructible objects.
whirlwind|A repulsor burst damages nearby hostiles and knocks them back.
air-slash|Launches guided micro-missiles that curve toward hostiles and detonate on contact.
signal-beam|After a surface ricochet or hostile impact, hardlight rounds seek another visible hostile. Each direct target is hit once.
u-turn|Rushes ahead, striking hostiles along the route.
rock-tomb|A marked ordnance strike detonates after a short warning, damaging and briefly immobilizing ordinary targets. This is a fixed-impact survivor adaptation of the Frag Grenade.
ancient-power|Orbiting Forerunner charges strike nearby targets.
power-gem|A hardlight charge ricochets from walls or seeks another hostile after impact, releasing a small bounded splash. Each direct target is hit once.
ice-shard|Cryogenic shards curve toward nearby targets.
freeze-dry|A marked cryogenic impact detonates after a brief delay, damaging and immobilizing ordinary targets briefly.
rolling-kick|Each rotary strike hits every hostile within reach.
vacuum-wave|A vacuum pulse damages nearby hostiles and knocks them back.
dynamic-punch|A marked impact zone detonates after a brief delay, damaging and briefly immobilizing ordinary targets.
shadow-sneak|Fires seeking crystalline rounds that curve toward nearby hostiles. This adapted attack does not use the Needler’s delayed burst.
ominous-wind|A disruption field draws hostiles to the center and damages them in pulses.
dragon-breath|Launches heavy green fuel-rod projectiles that detonate on impact, slowing nearby hostiles. Upgrades increase the ordnance budget and number of rounds.
dragon-claw|A sweeping siege blade strikes hostiles in an arc ahead.
outrage|Each siege sweep strikes every target within reach.
draining-kiss|Homing rounds curve toward nearby targets. A hit restores health.
play-rough|A sweeping breach strike hits hostiles in an arc ahead.
disarming-voice|A repulsion pulse damages nearby hostiles and knocks them back. It does not disable their weapons.
mirror-shot|A plasma charge ricochets from walls or between hostiles, releasing a brief plasma burst on each direct impact.
gyro-ball|Each gyro rotation hits every hostile within reach.
sucker-punch|Launches a guided rocket toward a nearby hostile, detonating on contact with bounded splash damage.
night-slash|Each covert blade sweep strikes any hostile within reach.`.split('\n').map(s=>s.split('|')));
  const native = {
    'venoshock': ['Detonate accumulated poison on hostiles within {radius}, dealing damage ×(1 + {tickFactor} × ticks left) and removing it. If no poison is present, deal {fallbackPercent}% damage within {fallbackRadius}.','Poison also spreads to hostiles within {spreadRadius}.'],
    'metal-burst': ['Store incoming HP damage for {duration}s, then discharge {dmg} + {counterPercent}% of it within {radius}.','Discharges {rings} rings; each one deals +{bonusPercent}% damage.'],
    'avalanche': ['Deploy up to {count} cryo barriers along a {arcDegrees}° arc at {radius} world units for {duration} s. Each shatters after {contacts} separate contacts, damaging nearby hostiles. Commanders and overcharged foes can pass after {bossDelay} s.','Deploys up to {count} barriers. When one shatters, nearby hostiles are slowed by {slowPercent}% for {slowDuration} s.'],
    'phantom-force': ['Phase out and become invulnerable for {duration} s, then reappear at a free point toward the densest hostile group within {radius} world units and strike hostiles within {hitRadius} world units. If no destination is free, remain at your starting point.','The initial phase shift also strikes within {hitRadius}.'],
    'tailwind': ['Deploy a {evolvedLength}×{width} world-unit acceleration lane for {duration} s. While inside, move {speedPercent}% faster; every {tick} s, hostiles in the lane take damage and are pushed forward along it.','The lane doubles in length to {evolvedLength}.'],
    'electroweb': ['Strike and link up to {count} hostiles within {radius} world units for {duration} s. {sharePercent}% of damage actually taken by one linked target transfers to the others without further chaining.','Links {count} hostiles; {sharePercent}% of actual damage transfers.'],
    'knock-off': ['Launch a heavy straight spike toward the lowest-health visible hostile within {radius} world units. Below {thresholdPercent}% health, a hit deals ×{executeK} damage (×{bossK} against commanders or overcharged foes). A kill permits the spike to continue in the same direction, up to {count} total hits.','Each kill by the spike drops {xpCrystal} extra XP pickup.'],
    'attack-order': ['Deploy up to {count} sentinels for {duration} s. They pursue nearby hostiles and strike every {tick} s while in reach; no more than {bugCap} active sentinels across all players.','Deploys {count} sentinels; each hit adds {poison} poison stack.'],
    'rollout': ['Launch {stoneCount} ordnance sphere(s) at speed {speed} for up to {life} s. Each new hostile hit adds {sizePercent}% of starting size and {damagePercent}% of starting damage, up to ×{growthCap} each. A sphere stops at walls.','Launches {stoneCount} ordnance spheres rolling sideways.'],
    'circle-throw': ['Grab the nearest ordinary hostile (not commanders or overcharged foes) and throw it toward a group at speed {speed}, for up to {life} s. The throw damages hostiles along the route and at the landing point within {hitRadius} world units.','The landing blast radius increases to {hitRadius}.'],
    'charm': ['Temporarily convert up to {count} ordinary hostiles within {radius} world units, excluding commanders and overcharged foes, for {duration} s. They pursue other hostiles and use their own contact damage every {tick} s when in reach. Their kills count as yours; this weapon has no direct base damage.','Converts {count} hostiles for {duration}s.'],
    'scale-shot': ['Launch {count} armor shards in a spiral. Each shard stops on its first damaging contact or a wall. A successful damaging hit grants {armorPerHit} armor for {armorDuration} s, up to {armorCap}.','Launches {count} armor shards; armor can reach {armorCap}.']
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
  // Status values are the actual per-hit definitions. Avoid invented canon
  // effects; the live motion slow, burn and poison adapters are authoritative.
  const pct=n=>Math.round(n*10000)/100;
  function statusCopy(d){
    if(!d)return '';
    const parts=[];
    if(d.burn)parts.push('Applies '+d.burn+' burn stack'+(d.burn===1?'':'s')+' on a damaging attack hit.');
    if(d.poison)parts.push('Applies '+d.poison+' poison stack'+(d.poison===1?'':'s')+' on a damaging attack hit.');
    if(d.slow)parts.push('Applies '+pct(d.slow)+'% movement slow on hit.');
    if(d.drain)parts.push('Restores '+d.drain+' HP per hit, before healing modifiers.');
    return parts.length?' '+parts.join(' '):'';
  }
  for(const [id, text] of Object.entries(descriptions))strings['halo.weapon.'+id+'.desc']=factionCopy(id,text)+statusCopy(G.Moves.BY_ID[id]);
  for(const [id,key] of Object.entries(directDescriptionKeys))strings[key]=strings['halo.weapon.'+id+'.desc'];
  for(const id of Object.keys(descriptions))if(!moveSourceKeys[id])strings['moves38.'+id+'.desc']=strings['halo.weapon.'+id+'.desc'];
  strings["halo.weapon.burstShots"]="Bolts per burst";
  strings["halo.weapon.sweepSamples"]="Damage samples per sweep";
  strings["halo.weapon.sweepDamage"]="Sweep damage budget";
  strings["halo.weapon.burstDamage"]="Burst damage";
  strings["halo.weapon.shotInterval"]="Shot / pulse interval";
  strings["halo.weapon.splashRadius"]="Splash radius";
  strings["halo.weapon.ticks"]="Damage pulses";
  strings["halo.weapon.detonationDelay"]="Detonation delay";
  for(const lang of locales)G.HaloLocales.extend(lang,strings);
  const sweepLocales={"es":["UNSC · Barre el arco frontal con una llama blanca continua. La orientación se fija al comenzar; las mejoras prolongan el barrido alterno y acortan su intervalo. Aplica una acumulación de quemadura por impacto.","Muestras de daño por barrido","Presupuesto de daño por barrido"],"pt-BR":["UNSC · Varre o arco frontal com uma chama branca contínua. A direção inicial fica fixa; melhorias prolongam a varredura alternada e reduzem o intervalo. Aplica uma carga de queimadura por acerto.","Amostras de dano por varredura","Dano total por varredura"],"fr":["UNSC · Balaye un arc frontal avec une flamme blanche continue. La direction initiale reste fixe ; les améliorations prolongent le balayage alterné et réduisent son intervalle. Applique une charge de brûlure par coup.","Impacts de dégâts par balayage","Budget de dégâts par balayage"],"de":["UNSC · Schwenkt eine durchgehende weißglühende Flamme über den Frontbogen. Die Anfangsrichtung bleibt fest; Aufwertungen verlängern den wechselnden Schwenk und verkürzen das Intervall. Jeder Treffer fügt eine Brandladung hinzu.","Schadensimpulse je Schwenk","Schadensbudget je Schwenk"],"it":["UNSC · Spazza l’arco frontale con una fiamma bianca continua. La direzione iniziale resta fissa; gli aggiornamenti prolungano la spazzata alternata e riducono l’intervallo. Applica una carica di bruciatura per colpo.","Campioni di danno per spazzata","Budget danni per spazzata"],"tr":["UNSC · Ön yayı sürekli akkor alevle süpürür. Başlangıç yönü sabit kalır; yükseltmeler gidip gelen süpürmeyi uzatır ve aralığını kısaltır. Her hasarlı vuruşta bir yanma yükü uygular.","Süpürme başına hasar örneği","Süpürme hasar bütçesi"],"vi":["UNSC · Quét cung trước bằng luồng lửa trắng liên tục. Hướng lúc bắt đầu được cố định; nâng cấp kéo dài lượt quét qua lại và rút ngắn khoảng cách giữa lượt. Mỗi đòn trúng gây một cộng dồn bỏng.","Mẫu sát thương mỗi lượt quét","Tổng sát thương mỗi lượt quét"],"ru":["UNSC · Ведёт непрерывную белую струю по передней дуге. Начальное направление фиксируется; улучшения продлевают качание и сокращают интервал. Каждый удар добавляет один эффект горения.","Импульсы урона за проход","Бюджет урона за проход"],"zh":["UNSC · 持续的白热火焰扫过前方弧线。起始朝向固定；升级延长往返横扫并缩短间隔。每次伤害命中施加一层燃烧。","每次横扫的伤害采样","每次横扫的伤害预算"],"zh-Hant":["UNSC · 持續的白熱火焰掃過前方弧線。起始朝向固定；升級延長往返橫掃並縮短間隔。每次傷害命中施加一層燃燒。","每次橫掃的傷害取樣","每次橫掃的傷害預算"],"ja":["UNSC · 白熱の連続炎で前方の弧を掃射する。開始時の向きは固定され、強化で往復時間が延び、間隔が短くなる。ダメージ命中ごとに燃焼を1段階付与する。","スイープごとのダメージ判定","スイープのダメージ総量"]};
  for(const [lang,copy] of Object.entries(sweepLocales)) G.HaloLocales.extend(lang,{'halo.weapon.flamethrower.desc':copy[0],'text.94f1083be7':copy[0],'halo.weapon.sweepSamples':copy[1],'halo.weapon.sweepDamage':copy[2]});
  for(const id of Object.keys(descriptions)){
    if(G.Moves.BY_ID[id])G.Moves.BY_ID[id].desc=G.L('halo.weapon.'+id+'.desc');
  }
  function description(m) {
    if(!m)return m;
    if(native[m.id])m.desc=G.Moves12Text(m.descKey,m)+(m.evolved?' '+G.Moves12Text(m.evoKey,m):'');
    else if(descriptions[m.id])m.desc=G.L('halo.weapon.'+m.id+'.desc');
    return m;
  }
  for(const id of Object.keys(native))description(G.Moves.BY_ID[id]);
  const priorInstance=G.Moves.instance,priorUp=G.Moves.levelUp,priorEvolve=G.Moves.evolve,priorInfo=G.Moves.evoInfo;
  G.Moves.instance=function(...args){return description(priorInstance.apply(this,args));};
  G.Moves.levelUp=function(m,...args){const ok=priorUp.call(this,m,...args);if(ok)description(m);return ok;};
  G.Moves.evolve=function(m,...args){const ok=priorEvolve.call(this,m,...args);if(ok)description(m);return ok;};
  // Derive standard ladder/refit phrases from actual resolved instance values:
  // count modifiers, multiplicative stats, full-circle caps and no-op levels
  // are reported honestly instead of copying historic Pokémon ladder text.
  const label={
    dmg:'base damage',cd:'cooldown',radius:'effect radius',width:'effect width',
    count:'projectiles',pierce:'extra piercing',spread:'shot spread',size:'projectile size',
    speed:'projectile speed',life:'projectile lifetime',dur:'duration',rate:'shot interval',
    amount:'bonus per stack',stacks:'maximum stacks',arc:'sweep angle',bounce:'rebounds',
    pull:'pull strength',knock:'knockback',stun:'immobilization time',charge:'wind-up time'
  };
  const countLabel={orbit:'orbiting charges',boomerang:'returning projectiles',chain:'maximum targets',mine:'mines per deployment',meteor:'bombardment payloads',turret:'maximum active turrets',spin:'sweeps',quake:'seismic pulses'};
  function fieldLabel(m,k){
    if(m.sweep&&k==='count')return 'damage samples per sweep';
    if(m.sweep&&k==='dmg')return 'sweep damage budget';
    if(G.Moves.projectileStream(m)&&k==='count')return 'bolts per burst';
    if(G.Moves.projectileStream(m)&&k==='dmg')return 'burst damage';
    if(k==='count')return countLabel[m.kind]||label.count;
    if(k==='cd'&&m.kind==='orbit')return 'hit interval';
    if(k==='speed'&&m.kind==='orbit')return 'orbital speed';
    if(k==='radius'&&['beam','dash','boomerang','charge'].includes(m.kind))return 'reach';
    if(k==='radius'&&m.kind==='chain')return 'chain jump range';
    return label[k];
  }
  const rounded=n=>Math.round(n*100)/100;
  function deltaText(before,after){
    const parts=[];
    before=G.Moves.attackFacts(before);
    after=G.Moves.attackFacts(after);
    for(const key of Object.keys(label)){
      let a=before[key],b=after[key];if(!Number.isFinite(b))continue;
      if(key==='arc'){a=Math.min(a||0,Math.PI*2);b=Math.min(b,Math.PI*2);}
      if(!Number.isFinite(a))a=0;
      if(Math.abs(b-a)<1e-9)continue;
      const name=fieldLabel(after,key);
      if(key==='arc'&&b>=Math.PI*2-0.001){parts.push('Full-circle attack');continue;}
      if(['count','pierce','stacks','bounce'].includes(key))parts.push((b-a>0?'+':'')+rounded(b-a)+' '+name);
      else if(a>0){const value=rounded((b/a-1)*100);parts.push((value>0?'+':'')+value+'% '+name);}
      else parts.push(name+' set to '+rounded(b));
    }
    return parts.join('; ')||'No numerical effect change at this level.';
  }
  G.Moves.evoInfo=function(m,...args){
    const info=priorInfo.call(this,m,...args);
    if(info){
      if(native[m.id])info.text=G.Moves12Text(m.evoKey,G.Moves12Data.resolve(m.id,{lvl:m.lvl,evolved:true}));
      else {const next={...m};if(priorEvolve.call(this,next))info.text=deltaText(m,next);}
    }return info;
  };
  // Ladders are shared objects. Give each definition its own text-only rows
  // so the same native modifier can say payloads, mines or charge instead of
  // generic projectiles. The numeric modifier maps are kept exactly intact.
  for(const d of G.Moves.ALL){
    d.ups=d.ups.map((up,i)=>{
      const before=priorInstance(d.id,i+1),after=priorInstance(d.id,i+2);
      const t=deltaText(before,after);
      return {...up,t:t==='No numerical effect change at this level.'&&d.id==='charm'?'No direct damage increase: converted hostiles still use their own attack damage.':t};
    });
  }
  G.Moves.NEED_NAME.crit=G.L('moves12.needCrit');
  // Accurate labels for native card facts and Atlas (old Range displayed
  // seconds for projectile lifetime, and Rate was a shot interval).
  const factCopy={'card.range':'Projectile lifetime','card.rate':'Shot interval','card.projSpeed':'Movement / projectile speed','card.pierce':'Extra targets pierced','card.count':'Attack count',
    'atlas.count.execute':'Maximum execution-chain hits','atlas.kind.execute':'Execution chain','life.kind.execute':'Execution chain',
    'atlas.count.charm':'Maximum controlled hostiles','atlas.kind.charm':'Hostile conversion','life.kind.charm':'Hostile conversion',
    'atlas.count.wall':'Cryo barriers','atlas.count.swarm':'Sentinels','atlas.kind.swarm':'Sentinel swarm','life.kind.swarm':'Sentinel swarm',
    'atlas.count.scale':'Armor shards','atlas.kind.scale':'Armor shard volley','life.kind.scale':'Armor shard volley',
    'atlas.count.link':'Linked hostiles','atlas.kind.link':'Arc link','life.kind.link':'Arc link','atlas.kind.throw':'Hostile throw','life.kind.throw':'Hostile throw',
    'atlas.kind.snowball':'Rolling ordnance','life.kind.snowball':'Rolling ordnance','atlas.count.orbit':'Orbiting charges',
    'atlas.count.spin':'Sweeps','atlas.count.quake':'Seismic pulses'};
  for(const lang of locales)G.HaloLocales.extend(lang,factCopy);
  const signatureCopy={
  "6": "Marks up to five nearby hostiles or members of a dense group; delayed plasma eruptions strike the marked ground. Each hostile can take one eruption hit per cast.",
  "142": "Launches seven ordnance projectiles in succession. Each seeks a hostile and may rebound toward other nearby targets.",
  "150": "A large Signal pulse expands around the caster and damages hostiles within the live effect.",
  "80": "An expanding pressure-shell field follows the caster and applies ten successive damage pulses to hostiles in its contact area.",
  "208": "Marks eighteen ground impact points with hardlight shards. Ground contacts pulse damage; overlapping marks share a per-target damage allowance.",
  "229": "Triggers eighteen thermal eruptions in a hostile group. Each eruption shares the damage allowance for that hostile.",
  "65": "Deploys Signal energy zones that aim toward nearby hostiles. Contact with the energy zones inflicts damage; it does not act as a gravity pull.",
  "94": "Sends a phase orb along the nearest target’s path, followed by a flash, lightning, rings and split energy balls. Each hostile takes at most one hit per cast; the attack does not grant invisibility.",
  "115": "Delivers a series of heavy ground impacts around the cast location. The first impact ring touching each hostile delivers its allotted damage.",
  "248": "Targets the nearest hostile with a fixed impact and expanding ring. Nearby hostiles caught by either piece receive their share of the cast damage.",
  "362": "Projects a Cryogenic disc centered on and following the caster. Hostiles contacting its live zone take damage once per cast; no parallel beam is fired.",
  "282": "Charges and launches a group of Signal orbs. The first lands on the nearest hostile; later orbs land on nearby hostiles or ground. Each landing ring can damage hostiles inside it.",
  "227": "Dash toward a hostile group and release a short-lived rotating hardlight attack around the landing area.",
  "302": "Releases seven refractive hardlight beams, each capable of chaining through up to two distinct living hostiles.",
  "382": "Targets up to eight nearby hostiles with staggered Kinetic impact bolts. Ground impacts damage nearby hostiles, with overlapping impacts sharing a per-target damage allowance.",
  "383": "Slams the ground, raising three rows of damaging Forerunner energy spikes toward hostile positions. Overlapping contacts share a per-target damage allowance.",
  "384": "Calls down an orbital strike with a dome impact and three shockwaves. A hostile contacted by the dome or waves is hit only once per cast.",
  "719": "Launches nine enemy-directed hardlight crystals in sequence. Impacts remain fixed at their landing points and damage nearby hostiles.",
  "310": "Targets hostiles with seven staggered Arc impacts. Their damage zones track a target until impact and then remain fixed on the ground.",
  "428": "Performs four consecutive targeted thruster impacts. The landing areas share a damage allowance for each hostile.",
  "448": "Charges and launches a hardlight orb toward the nearest hostile. A landing blast and smaller seeking orbs inflict damage.",
  "475": "Launches two hardlight crescents that strike along their paths. Each contact leaves an energy X at the hit position, which bursts after a delay.",
  "530": "Launches a burrowing armored drill that damages hostiles it contacts, including its damaging ground impacts and debris.",
  "323": "Marks the densest hostile group with a thermal crater. Its fixed ground area erupts twice, a stronger pulse following the first.",
  "254": "Phases through hostiles in a sequence of energy-blade strikes, marking each with an X. The marks then burst together.",
  "491": "Creates a dark containment field that damages, slows and pulls in hostiles. Affected targets temporarily take extra damage from other attacks.",
  "780": "Releases three expanding concussion waves of increasing strength. The final wave briefly immobilizes affected ordinary hostiles.",
  "807": "Zigzags through hostiles with Arc strikes, then detonates the energy trail left along the route.",
  "691": "Creates a corrosive rain field above the caster. It strikes multiple times, applies poison and temporarily increases damage taken by affected hostiles.",
  "978": "Deploys decoys that draw hostile targets together, then strikes the grouped hostiles with a Kinetic/Siege impact.",
  "719.v2": "Hardlight crystals orbit at increasing speed, then launch together at nearby hostiles and shatter into damaging fragments.",
  "701": "Spins toward a dense hostile group, pulling and damaging targets, then leaps into an aerial impact.",
  "319": "Launches five guided Kinetic torpedoes in sequence toward nearby hostile targets.",
  "303": "Deploys two armored impact zones at dense hostile groups. Each zone delivers three damaging snaps at its fixed ground location.",
  "334": "Emits five expanding resonance rings from the original cast location. Each ring hits a hostile once as its front reaches the target.",
  "354": "Targets up to five nearest hostiles with timed shadow strikes. Each ground impact hits hostiles within its marked area; overlapping impacts share a per-target damage allowance.",
  "359": "Launches seven dark hardlight crescents in a fan aimed at a nearby hostile. Each swept crescent can hit a target once; overlapping lanes share a cast damage cap.",
  "380": "Launches three mist orbs that charge and seek nearby hostiles. Each orb bursts into a damaging ground field at its impact location.",
  "381": "Charges and sweeps a hardlight beam out and back toward a live hostile. Each sweep contributes half of the cast damage allowance."
};

  const displayCopy={};
  for(const [id,body] of Object.entries(signatureCopy)){
    const key='megaSignature.'+id+'.desc',old=G.L(key);
    const faction=old.match(/^(UNSC|Covenant|Banished|Forerunner)/)?.[1]||'Overcharge';
    displayCopy[key]=faction+' · Survivor adaptation · '+body;
  }
  // The co-op passive registry was carrying raw lookup keys without display
  // strings. Use its actual per-form tuning; admission flags remain untouched.
  for(const row of G.COOP_MEGA_PASSIVES||[]){
    const t=row.tuning,cl=row.types.map(k=>G.U.TYPE_NAME[k]).join('/');
    let name,body;
    switch(row.kind){
      case 'pulse-damage':name=cl+' Pulse';body='Every 0.6 s, the host pulses nearby hostiles within 96 world units for '+pct(t.pulseDamage)+'% of weapon attack power before hit modifiers.';break;
      case 'wave-damage':name=cl+' Wave';body='Every 1.4 s, the host pulses nearby hostiles within 150 world units for '+pct(t.waveDamage)+'% of weapon attack power before hit modifiers.';break;
      case 'lifesteal':name='Shield Siphon';body='Queues healing equal to '+pct(t.siphon)+'% of eligible damage dealt, using the existing shared capped healing queue.';break;
      case 'pulse-stun':name='Suppression Pulse';body='Every '+t.pulseEvery+' s, the host briefly immobilizes ordinary hostiles within 110 world units for 0.7 s. Commanders and Judgment foes are excluded.';break;
      case 'pulse-slow':name='Disruption Pulse';body='Every '+t.pulseEvery+' s, the host applies a 55% movement slow for 0.9 s within 130 world units; native resistances still apply.';break;
      case 'regen':name='Biofoam Regeneration';body='Restores '+pct(t.regenRate)+'% of maximum HP per second before healing modifiers.';break;
      case 'flat-damage':name='Weapon Amplification';body='Adds '+pct(t.damageBonus)+'% damage while active.';break;
      case 'flat-resist':name='Reactive Armor';body='Adds '+pct(t.resist)+' percentage points of damage reduction (native cap applies).';break;
      case 'swift':name='Rapid Cycle';body='Reduces cooldowns by '+pct(t.cooldown)+'% while active.';break;
      default:continue;
    }
    displayCopy[row.nameKey]='Overcharge passive · '+name;
    displayCopy[row.descKey]='Conditional co-op passive. '+body;
  }
  const soloPassiveCopy={
  "6": [
    "Plasma Overdrive",
    "Adds 20% to the base damage multiplier. A burning-target burst is configured without a radius, so it currently does not deal additional area damage."
  ],
  "65": [
    "Signal Focus",
    "Every fourth direct hit repeats against the target for 40% of that hit’s damage."
  ],
  "94": [
    "Phase Siphon",
    "Every 1 s, an aura within 120 world units deals 20% of attack power; direct kills restore 0.5% maximum HP, capped at 2% maximum HP per second before healing modifiers. The slow duration is not configured."
  ],
  "115": [
    "Paired Strike",
    "Direct hits echo for 25% of their damage."
  ],
  "142": [
    "Momentum Drive",
    "After 2 s of movement, the next direct hit gains 40% additional base damage multiplier; minimum 3 s between boosts."
  ],
  "208": [
    "Armored Retaliation",
    "Take 20% less incoming damage. Upon taking damage beyond the shield, retaliate within 60 world units for 60% of attack power, at most once per second."
  ],
  "229": [
    "Thermal Targeting",
    "Adds 15% to the base damage multiplier against burning targets."
  ],
  "248": [
    "Armored Pressure Field",
    "Take 20% less incoming damage; every 1 s, pulse within 120 world units for 15% of attack power."
  ],
  "282": [
    "Support Regeneration",
    "Restore 0.5% of maximum HP per second before healing modifiers. After 3 s of charge without taking unshielded damage, the next direct hit adds 25% to the base damage multiplier."
  ],
  "302": [
    "Hardlight Retaliation",
    "Upon taking damage beyond the shield, retaliate within 100 world units for 60% of attack power, at most once every 2 s."
  ],
  "303": [
    "Twin Impact",
    "Every third direct hit follows with an extra strike for 50% of its damage."
  ],
  "308": [
    "Measured Charge",
    "After 2 s without unshielded damage, direct hits gain 20% additional base damage multiplier until damaged."
  ],
  "310": [
    "Chain Relay",
    "Every fifth direct hit chains up to two additional nearby hostiles for 35% of the triggering hit’s damage."
  ],
  "323": [
    "Thermal Core",
    "Adds 20% to the base damage multiplier. Direct kills cause a nearby burst (90 world units, 50% of the hit’s damage, at most once per second)."
  ],
  "334": [
    "Shield Reserve",
    "After 3 s without unshielded damage, gain a non-stacking shield equal to 8% maximum HP, at most once every 6 s."
  ],
  "354": [
    "Containment Mark",
    "Every 2 s, mark up to four nearby hostiles for a 2 s damage-over-time effect at 10% attack power per second and a 1 s fear effect."
  ],
  "359": [
    "Precision Ambush",
    "The first direct hit on each full-health target adds 40% to the base damage multiplier. Every fifth incoming hit is avoided."
  ],
  "362": [
    "Cryogenic Rhythm",
    "Every fourth direct hit slows its target by 30% for 1 s. Adds 15% to the base damage multiplier against slowed hostiles."
  ],
  "428": [
    "Thruster Relay",
    "A direct hit within 2 s of a dash adds 40% to the base damage multiplier, at most once every 3 s. Reduces ordinary and signature cooldowns by 25%."
  ],
  "448": [
    "Arc Cadence",
    "Adds 15% to the base damage multiplier. Pulses within 120 world units every 3 s for 50% of attack power."
  ],
  "475": [
    "Combat Momentum",
    "Each direct kill adds 2% to the base damage multiplier, up to 20% while transformed."
  ],
  "530": [
    "Focused Drill",
    "Starting at the third consecutive direct hit on the same target, adds 20% to the base damage multiplier for that streak."
  ],
  "604": [
    "Arc Pursuit",
    "Move 15% faster. Every 2 s, arc to up to three nearby strong targets for 35% of attack power."
  ],
  "670": [
    "Hardlight Shield",
    "Every 5 s, gain a non-stacking shield equal to 5% maximum HP."
  ],
  "691": [
    "Corrosive Mark",
    "Direct hits apply or refresh a single-target damage-over-time mark for 3 s, dealing 15% of the triggering hit’s damage per second."
  ],
  "780": [
    "Emergency Armor",
    "Take 15% less incoming damage while below 40% maximum HP."
  ],
  "978": [
    "Momentum Boost",
    "After 2 s of continuous movement, direct hits gain 15% additional base damage multiplier; stopping for 0.5 s or taking unshielded damage clears the charge."
  ],
  "150": [
    "Commander Targeting",
    "Adds 25% to the base damage multiplier against commanders. Every 4 s, slow nearby hostiles within 120 world units by 25% for 1 s."
  ],
  "380": [
    "Support Shield",
    "Take 15% less incoming damage and regenerate 0.3% of maximum HP per second before healing modifiers."
  ],
  "381": [
    "Hardlight Exposure",
    "Adds 15% to the base damage multiplier. Direct hits weaken the target by 10% for 2 s."
  ],
  "382": [
    "Kinetic Pulse",
    "Every 4 s, pulse within 100 world units for 60% of attack power and slow targets by 20% for 1 s."
  ],
  "383": [
    "Anchored Armor",
    "Take 15% less incoming damage after remaining still for 0.5 s."
  ],
  "384": [
    "Aerial Mobility",
    "Move 15% faster; slows applied to the player last half as long."
  ],
  "491": [
    "Target Lock",
    "Direct hits mark a target for 3 s. The next hit on a marked target consumes it for 40% additional base damage multiplier; each target has a 3 s remark cooldown."
  ],
  "719": [
    "Emergency Hardlight Reserve",
    "Take 15% less incoming damage. Once per run, survive a lethal hit at 10% maximum HP."
  ],
  "807": [
    "Arc Relay",
    "Every fourth direct hit grants 15% movement speed for 1 s; refreshing the boost does not stack it."
  ]
};

  // Keep the native rule registry/approval metadata immutable. Display its
  // verified live behavior separately from co-op's different passive table.
  const soloKeys=new Map();
  for(const row of G.MegaPassivesDraft?.list||[]){
    const id=row.key.split('/')[0],copy=soloPassiveCopy[id];if(!copy)continue;
    const key='halo.soloPassive.'+id;
    soloKeys.set(row.key,key);
    displayCopy[key+'.name']='Solo Overcharge passive · '+copy[0];
    displayCopy[key+'.desc']=copy[1];
  }
  Object.assign(displayCopy,{
    'halo.weapon.overchargeDefault':'This Overcharge variant retains its native starting weapon unless a signature has been released.',
    'halo.weapon.baseReference':'Base weapon reference',
    'halo.weapon.signatureCadence':'Shared signature cast interval (before form or passive adjustments)',
    'halo.weapon.chainRadius':'Chain jump range','halo.weapon.orbitSpeed':'Orbital speed','halo.weapon.travelTime':'Maximum travel time',
    'moves12.critDesc':'+3 percentage points critical chance. Unlocks Skewer · Refit.',
    'text.54b4b14bf2':'+20 maximum HP and +20 current HP.',
    'text.a7d0b580ee':'+10% weapon damage.',
    'text.80c4cddc7f':'+7% movement speed.',
    'eco.card.cd':'+9% attack speed (shorter weapon cooldowns).',
    'text.50bf80b1de':'+6 percentage points damage reduction (native cap applies).',
    'text.0ccdab12c6':'+0.9 HP regeneration per second.',
    'text.6b267f4615':'+30% pickup radius.',
    'text.b97898769f':'+12% experience gain.',
    'text.fe8a088965':'Restore 45% of maximum HP before healing modifiers.'
  });
  Object.assign(displayCopy, {
    'cards.gold.desc':'All capped stat upgrades are exhausted. Take mission credits instead.',
    'halo.power.dmg.name':'Damage Boost','halo.power.dmg.desc':'×2 weapon damage',
    'halo.power.spd.name':'Sprint Boost','halo.power.spd.desc':'+45% movement speed',
    'halo.power.mag.name':'Salvage Magnet Boost','halo.power.mag.desc':'×4 pickup radius',
    'halo.power.cd.name':'Rapid Cycle','halo.power.cd.desc':'−40% weapon cooldown',
    'text.f9251806b1':'Medical station depleted; it recharges automatically.'
  });
  for(const lang of locales)G.HaloLocales.extend(lang,displayCopy);
  // Native world beacons share old move/item localization keys. Retitle the
  // actual reward copy only; on/off functions and 25 s duration stay intact.
  for(const p of G.Interact?.POWERS||[]){
    p.name=G.L('halo.power.'+p.id+'.name');
    p.desc=G.L('halo.power.'+p.id+'.desc');
  }
  if(G.LevelUp?.GOLD)G.LevelUp.GOLD.desc=G.L('cards.gold.desc');
  // LevelUp is loaded earlier and caches stat card strings. Refresh display
  // content only; card eligibility, cap, apply functions and save IDs remain.
  const statKeys={crit:'moves12.critDesc',hp:'text.54b4b14bf2',atk:'text.a7d0b580ee',spd:'text.80c4cddc7f',cd:'eco.card.cd',def:'text.50bf80b1de',rgn:'text.0ccdab12c6',mag:'text.6b267f4615',xp:'text.b97898769f',heal:'text.fe8a088965'};
  // The original Magnet and Sitrus Berry keys can also name equipment.
  // Use dedicated stat-card labels rather than accidentally renaming items.
  const statTitles={
    en:['Emergency Biofoam','Biofoam Regeneration','Salvage Magnet'],
    es:['Bioespuma de emergencia','Regeneración con bioespuma','Imán de suministros'],
    'pt-BR':['Bioespuma de emergência','Regeneração com bioespuma','Ímã de suprimentos'],
    ru:['Экстренная биопена','Регенерация биопеной','Магнит снабжения'],
    fr:['Biomousse d’urgence','Régénération par biomousse','Aimant de récupération'],
    de:['Notfall-Bioschaum','Bioschaum-Regeneration','Bergungsmagnet'],
    it:['Bioschiuma di emergenza','Rigenerazione con bioschiuma','Magnete di recupero'],
    ja:['緊急バイオフォーム','バイオフォーム再生','物資回収マグネット'],
    tr:['Acil biyoköpük','Biyoköpük yenilenmesi','Kurtarma mıknatısı'],
    vi:['Bọt sinh học khẩn cấp','Hồi phục bọt sinh học','Nam châm thu hồi vật tư'],
    zh:['应急生物泡沫','生物泡沫再生','物资回收磁铁'],
    'zh-Hant':['緊急生物泡沫','生物泡沫再生','物資回收磁鐵']
  };
  for(const [lang,labels] of Object.entries(statTitles))G.HaloLocales.extend(lang,{'halo.stat.heal':labels[0],'halo.stat.regen':labels[1],'halo.stat.pickup':labels[2]});
  G.Moves.NEED_NAME.rgn=G.L('halo.stat.regen');G.Moves.NEED_NAME.mag=G.L('halo.stat.pickup');
  if(G.Upgrades?.BY?.regen)G.Upgrades.BY.regen.name=G.L('halo.stat.regen');
  if(G.Upgrades?.BY?.magnet)G.Upgrades.BY.magnet.name=G.L('halo.stat.pickup');
  const titles={heal:'halo.stat.heal',rgn:'halo.stat.regen',mag:'halo.stat.pickup'};
  for(const card of G.LevelUp?.STATS||[]){
    if(statKeys[card.id])card.desc=G.L(statKeys[card.id]);
    if(titles[card.id])card.title=G.L(titles[card.id]);
  }
  G.HaloWeaponDescriptions=Object.freeze({ ids:Object.freeze([...Object.keys(descriptions),...Object.keys(native)]), locales:Object.freeze(locales), soloPassive(formKey){const key=soloKeys.get(formKey);return key&&G.MegaPassives?.FLAG===true?{name:G.L(key+'.name'),desc:G.L(key+'.desc')}:null;} });
})();

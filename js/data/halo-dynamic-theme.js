/* Explicit display aliases only. Original identifiers, parameters, rules and saves remain intact. */
(()=>{
 const types={normal:'General-purpose',fire:'Plasma',water:'Kinetic',grass:'Recon',electric:'Arc',psychic:'Signal',poison:'Biohazard',ground:'Demolition',flying:'Air support',bug:'Swarm',rock:'Heavy ordnance',ice:'Cryogenic',fighting:'CQB',ghost:'Stealth',dragon:'Siege',fairy:'Support',steel:'Armored',dark:'Covert'};
 const rarities=['','Standard','Field','Specialist','Elite','Prototype'];
 const moves=Object.fromEntries(`tackle|Spartan Strike
quick-attack|Thruster Charge
swords-dance|Combat Focus
agility|Thruster Sprint
harden|Armor Lock
ember|Plasma Rifle
flamethrower|Incinerator
fire-spin|Plasma Orbit
heat-wave|Plasma Barrage
water-gun|MA5 Assault Rifle
bubble|Needler Burst
hydro-pump|Concussion Beam
aqua-ring|Recovery Field
vine-whip|Energy Sword
razor-leaf|Battle Rifle
leaf-storm|Drone Barrage
giga-drain|Shield Siphon
thunder-shock|Shock Rifle
discharge|EMP Burst
thunderbolt|Arc Lance
confusion|Signal Scrambler
psybeam|Sentinel Beam
psychic|Gravity Well
sludge|Biohazard Launcher
mud-shot|Concussion Shot
gust|Repulsor
wing-attack|Aerial Sweep
body-slam|Ground Pound
hyper-voice|Sonic Burst
poison-sting|Toxin Dart
toxic|Spore Mine
bulldoze|Seismic Charge
bug-bite|Drone Strike
string-shot|Restraint Field
bug-buzz|Drone Pulse
rock-throw|Brute Shot
rock-slide|Heavy Barrage
ice-beam|Cryo Beam
powder-snow|Cryo Burst
karate-chop|Combat Blade
aura-sphere|Concussion Orb
lick|Stun Lash
shadow-ball|Phase Orb
dragon-rage|Siege Bolt
dragon-dance|Siege Protocol
fairy-wind|Support Pulse
dazzling-gleam|Light Burst
metal-claw|Armored Strike
flash-cannon|Railgun
bite|Ambush Strike
dark-pulse|Disruptor Pulse
night-shade|Stealth Field
bonemerang|Returning Blade
psycho-cut|Signal Blade
spikes|Spike Mine
toxic-spikes|Hazard Mines
hail|Cryo Storm
meteor-mash|Gravity Hammer
will-o-wisp|Ignition Charge
substitute|Holographic Decoy
aerial-ace|Precision Dive
flame-wheel|Ignition Wheel
bubble-beam|Burst Carbine
hex|Phase Disruptor
hyper-beam|Spartan Laser
rapid-spin|Rotary Sweep
flame-charge|Thermal Dash
whirlpool|Vortex Field
seed-bomb|Cluster Charge
energy-ball|Hardlight Orb
solar-beam|Solar Lance
thunder-wave|Shock Wave
electro-ball|Arc Orb
extrasensory|Sensor Pulse
mist-ball|Obscurant Charge
acid-spray|Corrosive Spray
sand-tomb|Entrapment Charge
magnitude|Seismic Pulse
whirlwind|Repulsor Burst
air-slash|Aerial Blade
signal-beam|Signal Lance
u-turn|Retrieval Blade
rock-tomb|Ordnance Trap
ancient-power|Forerunner Orbit
power-gem|Hardlight Cannon
ice-shard|Cryo Shard
freeze-dry|Cryo Field
rolling-kick|Rotary Strike
vacuum-wave|Vacuum Pulse
dynamic-punch|Powered Strike
shadow-sneak|Phase Dash
ominous-wind|Disruption Wave
dragon-breath|Siege Stream
dragon-claw|Siege Blade
outrage|Siege Barrage
draining-kiss|Shield Transfer
play-rough|Breach Strike
disarming-voice|Disarm Pulse
mirror-shot|Reflective Bolt
gyro-ball|Gyro Orb
sucker-punch|Counterstrike
night-slash|Covert Blade
venoshock|Corrosive Shock
metal-burst|Reactive Armor
avalanche|Cryogenic Avalanche
phantom-force|Phase Assault
tailwind|Air Support Protocol
electroweb|Arc Net
knock-off|Disarm Strike
attack-order|Sentinel Command
rollout|Ordnance Sphere
circle-throw|Repulsor Throw
charm|Suppression Field
scale-shot|Armor Shard Volley`.split('\n').map(s=>s.split('|')));
 const items={maxrevive:'Emergency Revival Module',rarecandy:'Field Promotion Chip',masterball:'Prototype Requisition Core',maxpp:'Weapon Capacity Module',maxelixir:'Rapid Cycle Module',shinystone:'Amplifier Core',duskstone:'Precision Core',lifeorb:'Overdrive Module',choiceband:'High Impact Module',choicescarf:'Mobility Module',expertbelt:'Targeting Module',assaultvest:'Armored Vest',expshare:'Combat Telemetry',starpiece:'Salvage Scanner',metronome:'Escalation Circuit',quickclaw:'Quick Cycle Module',shellbell:'Shield Siphon Module',leftovers:'Biofoam Reserve',rockyhelmet:'Reactive Helmet',amuletcoin:'Salvage Multiplier',luckyegg:'Training Uplink',muscleband:'Powered Gauntlet',scopelens:'Precision Optic',lightclay:'Duration Module',sitrusberry:'Emergency Biofoam',smokeball:'Smoke Screen',flameorb:'Incendiary Core',toxicorb:'Biohazard Core',snowball:'Cryo Core',bigroot:'Recovery Amplifier',silkscarf:'General-purpose Amplifier',charcoal:'Plasma Amplifier',mysticwater:'Kinetic Amplifier',miracleseed:'Recon Amplifier',magnet:'Arc Amplifier',nevermeltice:'Cryogenic Amplifier',blackbelt:'CQB Amplifier',poisonbarb:'Biohazard Amplifier',softsand:'Demolition Amplifier',sharpbeak:'Air Support Amplifier',twistedspoon:'Signal Amplifier',silverpowder:'Swarm Amplifier',hardstone:'Heavy Ordnance Amplifier',spelltag:'Stealth Amplifier',dragonfang:'Siege Amplifier',blackglasses:'Covert Amplifier',metalcoat:'Armored Amplifier',fairyfeather:'Support Amplifier',oranberry:'Medical Pack',quickpowder:'Mobility Circuit',brightpowder:'Evasion Circuit',razorclaw:'Critical Targeting Circuit',widelens:'Wide-angle Optic',safetygoggles:'Protective Visor',nugget:'Salvage Cache',bignugget:'Large Salvage Cache',focussash:'Emergency Safeguard',honey:'Requisition Expander',kingsrock:'Suppressor Module',protectivepads:'Armor Padding',lumberry:'Decontamination Pack',eviolite:'Reinforced Undersuit',firestone:'Thermal Detonator',icestone:'Cryo Detonator',stickybarb:'Reactive Spike Module',revive:'Revival Module',powerbracer:'Powered Bracer',reapercloth:'Phase Cloak',cometshard:'Forerunner Fragment',moonstone:'Overcharge Core'};
 const upgrades={hp:'Vitality',atk:'Weapon damage',spd:'Thrusters',cd:'Reload cycle',def:'Armor plating',regen:'Biofoam',magnet:'Recovery field',xp:'Combat telemetry',coins:'Salvage yield',moves:'Weapon mount',crit:'Targeting calibration',reroll:'Requisition reroll',ban:'Loadout ban',luck:'Salvage scanner',skip:'Loadout skip',choice4:'Expanded requisition',revive:'Emergency revival',archive:'Equipment archive'};
 const achievementNames={own1:'First Armor',own10:'Armory Recruit',own50:'Quartermaster',own100:'Supply Officer',own250:'Armory Commander',own500:'Strategic Reserve',ownAll:'Complete Armory',shiny1:'First Service Variant',shiny5:'Variant Collector',shiny20:'Distinguished Armory',pulls100:'Requisition Veteran',time5:'Five-minute Tour',time10:'Ten-minute Tour',time15:'Fifteen-minute Tour',time20:'Survival Specialist',lvl20:'Field Promotion',lvl40:'Battlefield Veteran',judge:'Final Trial',judge60:'Final Trial Survivor',judgeBoss:'Final Trial Commander',runs50:'Campaign Veteran',kills1k:'One Thousand Hostiles',kills10k:'UNSC Vanguard',kills100k:'Legendary Defender',boss1:'First Commander',boss25:'Commander Hunter',boss100:'Commander Slayer',evo1:'First Weapon Upgrade',evo25:'Weapons Specialist',evoAll:'Weapons Master',items5:'Equipment Specialist',itemsAll:'Complete Arsenal',mega5:'Overcharge Operator',megaForms:'Overcharge Specialist',rift1:'First Rift Operation',rift10:'Rift Specialist',arenas:'Arena Specialist',leg10:'High-value Target Hunter',leg30:'Elite Hunter',legAll:'Legendary Hunter',mis10:'Mission Recruit',mis50:'Mission Officer',mis200:'Mission Commander',group1:'First Mission Set',group10:'Operations Commander',mastB10:'Bronze Service Record',mastG3:'Gold Service Record'};
 const cats={coleccion:'Equipment records',supervivencia:'Survival',combate:'Combat',grietas:'Rift operations',legendarios:'Hostile commanders',otros:'Service record'};
 const missions={'mega.mega':'MJOLNIR Overcharge · {0}','mega.megaX':'MJOLNIR Overcharge X · {0}','mega.megaY':'MJOLNIR Overcharge Y · {0}','mega.primal':'MJOLNIR Overcharge Prime · {0}','text.e43656142a':'Defeat {0} hostiles','text.b569e2b6c0':'Defeat {0} {1}-class hostiles','text.ca7ea59bd4':'Survive {0} min','text.0458ce4b53':'Reach level {0}','text.8dcdcdce7e':'Defeat a commander','text.9f5e944564':'Defeat {0} commanders','text.19d4ba51a1':'Recover a supply cache','text.9686504522':'Recover {0} supply caches','text.bd59ed8788':'Earn {0} field credits','text.19175d0eb9':'Survive {0} min using a {1} loadout','text.2d8e24c8da':'Recover a field module','text.7af7f58b37':'Upgrade a weapon system','text.9f7ad82e4a':'Clear a rift operation','text.2a9f21147b':'Clear {0} rift operations','text.c34498ff9d':'Upgrade {0} weapon systems','text.217c20e962':'Complete {0} daily missions'};
 const label=(key,v)=>G.HaloLocales?.has(key)?G.L(key):v;
 function fallback(key,v){if(G.HaloLocales?.has(key))return;G.I18n.register('en',{[key]:v});const lang=G.I18n.lang;if(typeof lang==='string'&&lang!=='en')G.I18n.register(lang,{[key]:v});}
 for(const [k,v] of Object.entries(missions))fallback(k,v);
 for(const [id,name] of Object.entries(types)){fallback('type.'+id,name);G.U.TYPE_NAME[id]=label('type.'+id,name);}
 for(const item of G.Items.LIST){if(!items[item.id])continue;fallback('item.'+item.id,items[item.id]);item.name=label('item.'+item.id,items[item.id]);}
 for(const u of G.Upgrades.LIST)if(upgrades[u.id])u.name=upgrades[u.id];
 for(let i=1;i<=5;i++)G.Gacha.RARITY_NAME[i]=rarities[i];
 for(const b of G.Gacha.BANNERS)if(G.Regions.ALL[b.gen-1])b.name=G.Regions.ALL[b.gen-1].name;
 for(const row of G.AchDefs.CATS)if(cats[row[0]])row[1]=cats[row[0]];
 const oldTitles=new Map();
 const legacyTitleIds={"Collector":"own50","Pok\u00e9mon Master":"own250","Pok\u00e9mon Professor":"ownAll","Brilliant":"shiny1","Shiny hunter":"shiny20","Lucky":"pulls100","Survivor":"time20","Unstoppable":"lvl40","Judged":"judge","Chosen of Arceus":"judge60","Explorer":"runs50","Veteran":"kills10k","Living legend":"kills100k","Boss hunter":"boss25","Evolutionist":"evo25","Move master":"evoAll","Antiquarian":"itemsAll","Brave":"rift1","Rift traveler":"arenas","Legend hunter":"leg10","Legend":"legAll","Steady":"mis50","Loyal partner":"group10"};
 for(const [title,id] of Object.entries(legacyTitleIds))if(achievementNames[id])oldTitles.set(title,achievementNames[id]);
 const descriptions={own1:a=>'Acquire your first armor.',own10:a=>'Collect '+a.goal+' armor records.',own50:a=>'Collect '+a.goal+' armor records.',own100:a=>'Collect '+a.goal+' armor records.',own250:a=>'Collect '+a.goal+' armor records.',own500:a=>'Collect '+a.goal+' armor records.',ownAll:a=>'Complete all '+a.goal+' armor records.',shiny1:a=>'Acquire a service variant.',shiny5:a=>'Acquire '+a.goal+' service variants.',shiny20:a=>'Acquire '+a.goal+' service variants.',pulls100:a=>'Make '+a.goal+' requisitions.',evo1:a=>'Upgrade your first weapon system.',evo25:a=>'Discover '+a.goal+' weapon upgrades.',evoAll:a=>'Discover all '+a.goal+' weapon upgrades.',items5:a=>'Discover '+a.goal+' equipment modules.',itemsAll:a=>'Discover every equipment module.',mega5:a=>'Defeat '+a.goal+' MJOLNIR Overcharge commanders.',megaForms:a=>'Defeat '+a.goal+' distinct MJOLNIR Overcharge forms.',leg10:a=>'Defeat '+a.goal+' unique hostile commanders.',leg30:a=>'Defeat '+a.goal+' unique hostile commanders.',legAll:a=>'Defeat all '+a.goal+' hostile commanders.'};
 for(const a of G.AchDefs.LIST){const unit=a.dex&&G.HaloVisuals.label(a.dex,'boss');const name=unit?'Commander: '+unit:achievementNames[a.id];if(name){if(a.title){oldTitles.set(a.title,name);a.title=name;}a.name=name;}if(unit)a.desc='Defeat '+unit+' in a rift operation.';else if(descriptions[a.id])a.desc=descriptions[a.id](a);}
 const moveDescriptions={"ember":["text.609e566cd0","Launches a plasma bolt at the nearest hostile."],"flamethrower":["text.94f1083be7","A short fan of flames that burns."],"fire-spin":["text.320802a767","Plasma bolts orbit your suit for constant defense."],"heat-wave":["text.86228dcfd7","A plasma explosion in every direction."],"water-gun":["text.7a6f708190","A piercing projectile. Reliable at any range."],"bubble":["text.493d5b7a65","A fan of needle bursts that slows targets on contact."],"hydro-pump":["text.34cd4dec77","A slow but devastating concussion blast."],"vine-whip":["text.0a8f5255b0","A long-range energy strike in a wide arc."],"razor-leaf":["text.63cef0215d","Two returning projectiles strike in both directions."],"leaf-storm":["text.9be3043aeb","A cyclone of debris circles widely around your suit."],"giga-drain":["text.c1bc41c42c","A trapping field that pounds nearby hostiles."],"psybeam":["text.32fd563ac8","A wide, heavy-hitting hardlight beam."],"psychic":["text.d238c64dfd","A radial gravitational burst that seeks hostiles."],"sludge":["text.84ffa247e8","Corrosive material that poisons on impact."],"mud-shot":["text.0987ec0827","A concussion spray that slows hostiles."],"gust":["text.3c9457fab1","Vortex projectiles that escort your suit."],"wing-attack":["text.2e00ad056c","A wide aerial sweep that pushes hostiles back."],"body-slam":["text.45f0d50d29","A full-weight strike: slow, short and powerful."],"poison-sting":["text.63f2c24a61","A quick toxic projectile."],"bug-bite":["text.63a78996c5","A quick drone strike in a short arc."],"string-shot":["text.0630fb7c95","A restraint field on the ground traps and greatly slows hostiles."],"bug-buzz":["text.9ec3842730","A constant shockwave that pounds everything nearby."],"rock-throw":["text.e3db7178b0","Heavy ordnance pushes the target back."],"rock-slide":["text.2798d94196","Heavy payloads fall onto nearby hostiles."],"lick":["text.b924535e7f","A phase lash that briefly paralyzes."],"shadow-ball":["text.07a9d0f21f","A phase orb that pierces several hostiles."],"dragon-rage":["text.abec2beceb","Siege flames in a straight line."],"dragon-dance":["text.beac34c050","Deals no damage: builds ATTACK faster than Combat Focus."],"fairy-wind":["text.f1541151d2","A support pulse in every direction."],"metal-claw":["text.af324a2155","An armored swipe in an arc."],"flash-cannon":["text.1b4c91331d","A piercing hardlight beam."],"bite":["text.420be5bfb3","A quick strike that knocks hostiles back."],"dark-pulse":["text.92b1cc4f25","A disruption pulse in every direction."],"night-shade":["text.cededb6488","A phase field surrounds your suit and damages nearby hostiles."],"bonemerang":["text.f462bf4f81","A returning projectile that hits hard."],"psycho-cut":["text.40af5f0d71","Signal blades that return to your suit."],"hail":["text.e6d00a4a9c","Cryogenic payloads fall on hostiles and slow them."],"meteor-mash":["text.2b46b4cf1d","Two heavy payloads crush where they land."],"bubble-beam":["text.c3ccbd6dc7","A short fan of bursts that slows."],"hex":["text.5495fa274c","A disruption charge jumps between hostiles; much more damage if they are burned, poisoned, or slowed."]};
 for(const m of G.Moves.ALL){if(!moves[m.id])continue;m.name=moves[m.id];if(moveDescriptions[m.id]){const [k,v]=moveDescriptions[m.id];fallback(k,v);m.desc=label(k,v);}if(G.Moves.EVO[m.id])G.Moves.EVO[m.id][0]=m.name+' · Mk II';}
 function relabel(m){if(m&&moves[m.id]){m.name=m.evolved?(G.Moves.EVO[m.id]?.[0]||moves[m.id]+' · Mk II'):moves[m.id];if(m.baseName)m.baseName=moves[m.id];}return m;}
 const instance=G.Moves.instance,levelUp=G.Moves.levelUp,evolve=G.Moves.evolve;
 G.Moves.instance=function(...args){return relabel(instance.apply(this,args));};
 G.Moves.levelUp=function(m,...args){const ok=levelUp.call(this,m,...args);if(ok)relabel(m);return ok;};
 G.Moves.evolve=function(m,...args){const ok=evolve.call(this,m,...args);if(ok)relabel(m);return ok;};
 const art={ticket:'capsule',ticket10:'backpack',coin:'medal',shiny:'shield',ball:'capsule',ball2:'backpack',ball3:'upgrade',ballLux:'shield',ball4:'battery',berry:'battery'};
 const itemArt={legendary:'upgrade',epic:'shield',rare:'helmet',uncommon:'glove',common:'battery'},cacheArt={pokeball:'capsule','pokeball-free':'backpack','pokeball-cursed':'battery','pokeball-open':'upgrade','pokeball-free-open':'journal','pokeball-cursed-open':'shield'};
 const asset=name=>'assets/halo/ui/'+name+'.png',imgs={};
 const image=name=>imgs[name]||(imgs[name]=Object.assign(new Image(),{src:asset(name)}));
 const html=(name,size,cls='')=>'<img class="pix '+cls+'" src="'+asset(name)+'" width="'+size+'" height="'+size+'" alt="" draggable="false">';
 const iconHtml=G.Icons.html,iconDraw=G.Icons.draw;
 G.Icons.html=function(id,size=16,cls=''){return art[id]?html(art[id],size,cls):iconHtml.apply(this,arguments);};
 if(iconDraw)G.Icons.draw=function(ctx,id,x,y,size){if(art[id]){const pic=image(art[id]);if(pic.complete&&pic.naturalWidth){ctx.drawImage(pic,x,y,size,size);return;}}return iconDraw.apply(this,arguments);};
 const itemHtml=G.ItemIcons.html,itemDraw=G.ItemIcons.draw,object=G.ItemIcons.object;
 const itemIcon=id=>itemArt[G.Items.BY[id]?.rarity];
 if(itemHtml)G.ItemIcons.html=function(id,size=24,cls=''){const a=itemIcon(id);return a?html(a,size,'item-ic '+cls):itemHtml.apply(this,arguments);};
 if(itemDraw)G.ItemIcons.draw=function(ctx,id,x,y,size){const a=itemIcon(id);if(a){const pic=image(a);if(pic.complete&&pic.naturalWidth){ctx.drawImage(pic,x,y,size,size);return;}}return itemDraw.apply(this,arguments);};
 if(object)G.ItemIcons.object=function(id){if(!cacheArt[id])return object.apply(this,arguments);const pic=image(cacheArt[id]);return pic.complete&&pic.naturalWidth?pic:null;};
 const uiArt={gold:'medal',stardust:'battery',skip:'radio',reroll:'upgrade',banish:'shield', 'rarity-common':'battery','rarity-uncommon':'glove','rarity-rare':'helmet','rarity-epic':'shield','rarity-legendary':'upgrade','badge-new-species':'helmet'};
 const ui=G.ItemIcons.ui,uiHtml=G.ItemIcons.uiHtml;
 G.ItemIcons.ui=function(id){if(!uiArt[id])return ui.apply(this,arguments);const pic=image(uiArt[id]);return pic.complete&&pic.naturalWidth?pic:null;};
 G.ItemIcons.uiHtml=function(id,size=16,cls=''){return uiArt[id]?html(uiArt[id],size,'ui-ic '+cls):uiHtml.apply(this,arguments);};
 G.HaloDynamic={types,rarities,moves,items,upgrades,achievementNames,titleLabel:title=>oldTitles.get(title)||title};
})();

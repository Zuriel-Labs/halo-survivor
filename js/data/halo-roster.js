/* Halo Survivor GH32: immutable owner-approved player roster, separate from
 * the original combat/enemy Dex. Stable IDs reserve five slots per design.
 * This data module is pure; callers explicitly install player lookup entries. */
(function(){
 const categories=Object.freeze(["Core","Specialist Armor I","Specialist Armor II","Advanced Armor I","Advanced Armor II"]);
 const typeMap=Object.freeze({"General-purpose":"normal","Plasma":"fire","Kinetic":"water","Recon":"grass","Arc":"electric","Cryogenic":"ice","CQB":"fighting","Biohazard":"poison","Demolition":"ground","Air support":"flying","Signal":"psychic","Swarm":"bug","Heavy ordnance":"rock","Stealth":"ghost","Siege":"dragon","Covert":"dark","Armored":"steel","Support":"fairy"});
 const designs=[
 {
  "visual": "V-8635",
  "name": "Mark V",
  "category": "Core",
  "profiles": [
   [
    "General-purpose"
   ],
   [
    "General-purpose",
    "Demolition"
   ],
   [
    "Kinetic",
    "CQB"
   ]
  ]
 },
 {
  "visual": "V-8636",
  "name": "Mark VI (Halo 2)",
  "category": "Core",
  "profiles": [
   [
    "Kinetic"
   ],
   [
    "General-purpose",
    "Plasma"
   ],
   [
    "General-purpose",
    "Kinetic"
   ]
  ]
 },
 {
  "visual": "V-8637",
  "name": "Mark VI (Halo 3)",
  "category": "Core",
  "profiles": [
   [
    "Plasma"
   ],
   [
    "General-purpose",
    "Siege"
   ],
   [
    "Kinetic",
    "Siege"
   ]
  ]
 },
 {
  "visual": "V-8638",
  "name": "Mark VI MOD (Halo 4)",
  "category": "Core",
  "profiles": [
   [
    "Armored"
   ],
   [
    "Plasma",
    "Arc"
   ],
   [
    "Signal",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8617",
  "name": "ODST",
  "category": "Specialist Armor I",
  "profiles": [
   [
    "Covert"
   ],
   [
    "Kinetic",
    "Stealth"
   ],
   [
    "Recon",
    "Stealth"
   ],
   [
    "CQB",
    "Covert"
   ],
   [
    "Demolition",
    "Stealth"
   ]
  ]
 },
 {
  "visual": "V-8618",
  "name": "EVA",
  "category": "Specialist Armor I",
  "profiles": [
   [
    "Kinetic",
    "Air support"
   ],
   [
    "Kinetic",
    "Support"
   ],
   [
    "Cryogenic",
    "Air support"
   ],
   [
    "Air support",
    "Support"
   ],
   [
    "Signal",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8619",
  "name": "EOD",
  "category": "Specialist Armor I",
  "profiles": [
   [
    "Demolition"
   ],
   [
    "Plasma",
    "Demolition"
   ],
   [
    "Kinetic",
    "Heavy ordnance"
   ],
   [
    "Cryogenic",
    "Demolition"
   ],
   [
    "Demolition",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8620",
  "name": "CQB",
  "category": "Specialist Armor I",
  "profiles": [
   [
    "CQB"
   ],
   [
    "Plasma",
    "Kinetic"
   ],
   [
    "Plasma",
    "Stealth"
   ],
   [
    "Arc",
    "CQB"
   ],
   [
    "CQB",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8621",
  "name": "Recon",
  "category": "Specialist Armor I",
  "profiles": [
   [
    "Recon"
   ],
   [
    "Kinetic",
    "Recon"
   ],
   [
    "Biohazard",
    "Stealth"
   ],
   [
    "Signal",
    "Stealth"
   ],
   [
    "Covert",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8622",
  "name": "Scout",
  "category": "Specialist Armor I",
  "profiles": [
   [
    "Stealth"
   ],
   [
    "General-purpose",
    "Recon"
   ],
   [
    "General-purpose",
    "Air support"
   ],
   [
    "Air support",
    "Stealth"
   ]
  ]
 },
 {
  "visual": "V-8623",
  "name": "Security",
  "category": "Specialist Armor II",
  "profiles": [
   [
    "Support"
   ],
   [
    "General-purpose",
    "Arc"
   ],
   [
    "General-purpose",
    "Signal"
   ],
   [
    "General-purpose",
    "Support"
   ],
   [
    "Arc",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8624",
  "name": "GUNGNIR",
  "category": "Specialist Armor II",
  "profiles": [
   [
    "Arc"
   ],
   [
    "Kinetic",
    "Arc"
   ],
   [
    "Kinetic",
    "Signal"
   ],
   [
    "Arc",
    "Signal"
   ],
   [
    "Recon",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8625",
  "name": "Grenadier",
  "category": "Specialist Armor II",
  "profiles": [
   [
    "Heavy ordnance"
   ],
   [
    "Plasma",
    "CQB"
   ],
   [
    "Plasma",
    "Heavy ordnance"
   ],
   [
    "CQB",
    "Demolition"
   ],
   [
    "Heavy ordnance",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8626",
  "name": "HAZOP",
  "category": "Specialist Armor II",
  "profiles": [
   [
    "Biohazard"
   ],
   [
    "Plasma",
    "Cryogenic"
   ],
   [
    "Plasma",
    "Biohazard"
   ],
   [
    "Kinetic",
    "Swarm"
   ],
   [
    "Cryogenic",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8627",
  "name": "Air Assault",
  "category": "Specialist Armor II",
  "profiles": [
   [
    "Air support"
   ],
   [
    "Plasma",
    "Recon"
   ],
   [
    "Plasma",
    "Air support"
   ],
   [
    "Arc",
    "Siege"
   ],
   [
    "Recon",
    "Siege"
   ]
  ]
 },
 {
  "visual": "V-8628",
  "name": "JFO",
  "category": "Specialist Armor II",
  "profiles": [
   [
    "Signal"
   ],
   [
    "Arc",
    "Air support"
   ],
   [
    "Recon",
    "Air support"
   ],
   [
    "Demolition",
    "Signal"
   ],
   [
    "Air support",
    "Covert"
   ]
  ]
 },
 {
  "visual": "V-8611",
  "name": "Mark IV",
  "category": "Advanced Armor I",
  "profiles": [
   [
    "General-purpose",
    "Heavy ordnance"
   ],
   [
    "Cryogenic",
    "CQB"
   ],
   [
    "CQB",
    "Support"
   ],
   [
    "Demolition",
    "Heavy ordnance"
   ],
   [
    "Demolition",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8612",
  "name": "Mark V[B]",
  "category": "Advanced Armor I",
  "profiles": [
   [
    "General-purpose",
    "CQB"
   ],
   [
    "General-purpose",
    "Covert"
   ],
   [
    "Kinetic",
    "Covert"
   ],
   [
    "Recon",
    "Support"
   ],
   [
    "CQB",
    "Air support"
   ]
  ]
 },
 {
  "visual": "V-8613",
  "name": "Mark VII",
  "category": "Advanced Armor I",
  "profiles": [
   [
    "Plasma",
    "Signal"
   ],
   [
    "Arc",
    "Swarm"
   ],
   [
    "Signal",
    "Siege"
   ],
   [
    "Swarm",
    "Siege"
   ],
   [
    "Covert",
    "Armored"
   ]
  ]
 },
 {
  "visual": "V-8614",
  "name": "Mirage IIC",
  "category": "Advanced Armor I",
  "profiles": [
   [
    "Arc",
    "Recon"
   ],
   [
    "Arc",
    "Stealth"
   ],
   [
    "Arc",
    "Covert"
   ],
   [
    "Cryogenic",
    "Stealth"
   ],
   [
    "Biohazard",
    "Signal"
   ]
  ]
 },
 {
  "visual": "V-8615",
  "name": "Rakshasa",
  "category": "Advanced Armor I",
  "profiles": [
   [
    "General-purpose",
    "Biohazard"
   ],
   [
    "Recon",
    "Biohazard"
   ],
   [
    "Recon",
    "Demolition"
   ],
   [
    "Biohazard",
    "Demolition"
   ],
   [
    "Demolition",
    "Covert"
   ]
  ]
 },
 {
  "visual": "V-8616",
  "name": "HAZMAT",
  "category": "Advanced Armor I",
  "profiles": [
   [
    "Cryogenic"
   ],
   [
    "Plasma",
    "Support"
   ],
   [
    "Cryogenic",
    "Biohazard"
   ],
   [
    "Biohazard",
    "Support"
   ],
   [
    "Swarm",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8629",
  "name": "Helioskrill",
  "category": "Advanced Armor II",
  "profiles": [
   [
    "Plasma",
    "Covert"
   ],
   [
    "CQB",
    "Biohazard"
   ],
   [
    "CQB",
    "Signal"
   ],
   [
    "Biohazard",
    "Siege"
   ],
   [
    "Siege",
    "Covert"
   ]
  ]
 },
 {
  "visual": "V-8630",
  "name": "Hellcat",
  "category": "Advanced Armor II",
  "profiles": [
   [
    "Plasma",
    "Siege"
   ],
   [
    "CQB",
    "Siege"
   ],
   [
    "Heavy ordnance",
    "Stealth"
   ],
   [
    "Heavy ordnance",
    "Siege"
   ],
   [
    "Stealth",
    "Siege"
   ]
  ]
 },
 {
  "visual": "V-8631",
  "name": "Venator",
  "category": "Advanced Armor II",
  "profiles": [
   [
    "Swarm"
   ],
   [
    "Recon",
    "CQB"
   ],
   [
    "CQB",
    "Swarm"
   ],
   [
    "CQB",
    "Stealth"
   ],
   [
    "Swarm",
    "Covert"
   ]
  ]
 },
 {
  "visual": "V-8632",
  "name": "Oceanic",
  "category": "Advanced Armor II",
  "profiles": [
   [
    "Kinetic",
    "Cryogenic"
   ],
   [
    "Kinetic",
    "Biohazard"
   ],
   [
    "Arc",
    "Cryogenic"
   ],
   [
    "Arc",
    "Biohazard"
   ],
   [
    "Cryogenic",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8633",
  "name": "Orbital",
  "category": "Advanced Armor II",
  "profiles": [
   [
    "Siege"
   ],
   [
    "Arc",
    "Demolition"
   ],
   [
    "Air support",
    "Signal"
   ],
   [
    "Air support",
    "Heavy ordnance"
   ],
   [
    "Air support",
    "Siege"
   ],
   [
    "Siege",
    "Support"
   ]
  ]
 },
 {
  "visual": "V-8634",
  "name": "Infiltrator",
  "category": "Advanced Armor II",
  "profiles": [
   [
    "General-purpose",
    "Swarm"
   ],
   [
    "Biohazard",
    "Swarm"
   ],
   [
    "Signal",
    "Swarm"
   ],
   [
    "Signal",
    "Covert"
   ],
   [
    "Swarm",
    "Stealth"
   ]
  ]
 }
];
 const overcharge=[
 {
  "visual": "V-8641",
  "name": "Spartan Impact Barrage",
  "id": 115,
  "faction": "UNSC"
 },
 {
  "visual": "V-8642",
  "name": "MA5 Pressure Shell",
  "id": 80,
  "faction": "UNSC"
 },
 {
  "visual": "V-8643",
  "name": "Serina Cryogenic Storm",
  "id": 362,
  "faction": "UNSC"
 },
 {
  "visual": "V-8644",
  "name": "Thruster Shock Leap",
  "id": 428,
  "faction": "UNSC"
 },
 {
  "visual": "V-8645",
  "name": "Concussive Barrage",
  "id": 780,
  "faction": "UNSC"
 },
 {
  "visual": "V-8646",
  "name": "Holographic Decoy Cluster",
  "id": 978,
  "faction": "UNSC"
 },
 {
  "visual": "V-8647",
  "name": "Plasma Barrage",
  "id": 6,
  "faction": "Covenant"
 },
 {
  "visual": "V-8648",
  "name": "Active Camo Phase Orb",
  "id": 94,
  "faction": "Covenant"
 },
 {
  "visual": "V-8649",
  "name": "Covert Energy Crescents",
  "id": 359,
  "faction": "Covenant"
 },
 {
  "visual": "V-8650",
  "name": "Energy Blade Phase Dash",
  "id": 254,
  "faction": "Covenant"
 },
 {
  "visual": "V-8651",
  "name": "Banshee Diving Strike",
  "id": 701,
  "faction": "Covenant"
 },
 {
  "visual": "V-8652",
  "name": "Banished Ambush Barrage",
  "id": 248,
  "faction": "Banished"
 },
 {
  "visual": "V-8653",
  "name": "Brute Shot Salvo",
  "id": 142,
  "faction": "Banished"
 },
 {
  "visual": "V-8654",
  "name": "Thermal Ambush",
  "id": 229,
  "faction": "Banished"
 },
 {
  "visual": "V-8655",
  "name": "Ravager Thermal Eruption",
  "id": 323,
  "faction": "Banished"
 },
 {
  "visual": "V-8656",
  "name": "Banished Burrowing Drill",
  "id": 530,
  "faction": "Banished"
 },
 {
  "visual": "V-8657",
  "name": "Purging Arc Chain",
  "id": 310,
  "faction": "Banished"
 },
 {
  "visual": "V-8658",
  "name": "Shock Gauntlet Blitz",
  "id": 807,
  "faction": "Banished"
 },
 {
  "visual": "V-8659",
  "name": "Infusion Storm",
  "id": 691,
  "faction": "Banished"
 },
 {
  "visual": "V-8660",
  "name": "Forerunner Gravity Well",
  "id": 65,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8661",
  "name": "Sentinel Signal Pulse",
  "id": 150,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8662",
  "name": "Hardlight Shard Barrage",
  "id": 208,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8663",
  "name": "Sentinel Resonance Rings",
  "id": 334,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8664",
  "name": "Phase Containment Grasp",
  "id": 354,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8665",
  "name": "Hardlight Crystal Orbit",
  "id": 719,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8666",
  "name": "Sentinel Support Pulse",
  "id": 282,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8667",
  "name": "Hardlight Mist Orbs",
  "id": 380,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8668",
  "name": "Twin Hardlight Jaws",
  "id": 303,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8669",
  "name": "Refractive Hardlight Beam",
  "id": 302,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8670",
  "name": "Forerunner Ground Spikes",
  "id": 383,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8671",
  "name": "Hardlight Cross Blades",
  "id": 475,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8672",
  "name": "Orbital Comet Beam",
  "id": 384,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8673",
  "name": "Hardlight Concussion Orb",
  "id": 448,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8674",
  "name": "Forerunner Luster Beam",
  "id": 381,
  "faction": "Forerunner"
 },
 {
  "visual": "V-8675",
  "name": "Containment Singularity",
  "id": 491,
  "faction": "Forerunner"
 }
];
 const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
 freeze(designs);freeze(overcharge);
 const signature=types=>Array.from(new Set(types)).sort().join('+');
 const profiles=freeze(designs.flatMap(d=>d.profiles.map((names,n)=>{
  const types=names.map(name=>typeMap[name]);
  return {id:Number(d.visual.slice(2))*10+n,designId:d.visual,name:d.name,category:d.category,types,signature:signature(types),profileId:d.visual+':'+signature(types),artKey:d.visual.toLowerCase()};
 })));
 const index=new Map(profiles.map(p=>[p.id,p])),bySignature=new Map(profiles.map(p=>[p.signature,p]));
 const byId=id=>index.get(Number(id))||null;
 const isPlayer=id=>index.has(Number(id));
 const difference=(a,b)=>a.filter(x=>!b.includes(x)).length+b.filter(x=>!a.includes(x)).length;
 const stats=m=>({hp:m.hp,spd:m.spd,atk:m.atk,bst:m.bst});
 const oldSort=(a,b)=>a.dex-b.dex;
 const signatureFor=old=>signature(old.types);
 function legacyMapping(legacy,chart){
  const result={};
  for(const old of legacy){
   const exact=bySignature.get(signatureFor(old));if(exact){result[old.dex]=exact.id;continue;}
   const candidates=profiles.map(p=>({p,d:difference(old.types,p.types),defense:chart?Object.values(typeMap).reduce((n,t)=>n+Math.abs(chart.mult(t,old.types)-chart.mult(t,p.types)),0):0}));
   candidates.sort((a,b)=>a.d-b.d||a.defense-b.defense||a.p.id-b.p.id);
   // Legacy302's exact ghost+dark signature is not present in the approved
   // roster. Among equally near type-distance candidates, preserve its
   // actual Overcharge Bite signature with the dark mono profile.
   const keepSignature=old.dex===302?candidates.find(c=>c.d===candidates[0].d&&c.p.signature==='dark'):null;
   result[old.dex]=(keepSignature||candidates[0]).p.id;
  }
  return result;
 }
 // Preserve actual old stat lines. Choose an existing exact-type donor when
 // available; for the fifteen explicitly approved new combinations use a
 // nearest compatible real donor, with a separate audit flag. Rarity shares
 // are balanced against the legacy overall distribution; no new stat curve.
 function records(legacy,chart){
  const old=Array.from(legacy).sort(oldSort),groups=new Map();
  for(const x of old){const k=signatureFor(x);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}
  const targets=Array.from({length:6},(_,i)=>old.filter(x=>x.rarity===i).length/old.length*profiles.length),used=Array(6).fill(0),mapped=legacyMapping(old,chart);
  const choices=profiles.map(p=>{let pool=groups.get(p.signature),exact=!!pool;
   if(!pool){const d=Math.min(...old.map(x=>difference(x.types,p.types)));pool=old.filter(x=>difference(x.types,p.types)===d);}
   return {p,pool,exact,rarities:new Set(pool.map(x=>x.rarity)).size};
  }).sort((a,b)=>a.rarities-b.rarities||Number(b.exact)-Number(a.exact)||a.p.id-b.p.id);
  const result=new Map();
  for(const {p,pool,exact} of choices){
   const rarity=[...new Set(pool.map(x=>x.rarity))].sort((a,b)=>(used[a]+1)/targets[a]-(used[b]+1)/targets[b]||a-b)[0];used[rarity]++;
   const peers=pool.filter(x=>x.rarity===rarity).sort((a,b)=>a.bst-b.bst||a.dex-b.dex),donor=peers[Math.floor((peers.length-1)/2)];
   const gens=new Set(old.filter(x=>mapped[x.dex]===p.id).map(x=>x.gen));gens.add(donor.gen);
   result.set(p.id,{...p,dex:p.id,legacyDonor:donor.dex,legacyDonorGen:donor.gen,exactLegacyCount:exact?groups.get(p.signature).length:0,rarity,gen:donor.gen,bannerGens:[...gens].sort((a,b)=>a-b),...stats(donor),starter:false});
  }
  return profiles.map(p=>result.get(p.id));
 }
 function audit(legacy,chart,moves){
  const data=records(legacy,chart),mapping=legacyMapping(legacy,chart),types=Object.values(typeMap),counts=Object.fromEntries(types.map(t=>[t,legacy.filter(x=>x.types.includes(t)).length]));
  const denom=Object.values(counts).reduce((a,b)=>a+b,0);
  const summaries=data.map(p=>{const m=types.map(t=>chart.mult(t,p.types)),weighted=types.reduce((a,t)=>a+counts[t]*chart.mult(t,p.types),0)/denom;
   return {id:p.id,signature:p.signature,donor:p.legacyDonor,exactLegacyCount:p.exactLegacyCount,rarity:p.rarity,stats:stats(p),averageIncoming:m.reduce((a,b)=>a+b,0)/m.length,weightedIncoming:weighted,weaknesses:m.filter(x=>x>1.05).length,resists:m.filter(x=>x<.95).length,bannerGens:p.bannerGens,...moves?{eligibleMoves:moves.poolFor(p).length,startingMove:moves.startFor(p)}:{}};
  });
  const banners=Array.from({length:9},(_,n)=>{const gen=n+1;return {gen,counts:Array.from({length:5},(_,i)=>data.filter(p=>p.bannerGens.includes(gen)&&p.rarity===i+1).length)};});
  return {profiles:summaries,absentExactSignatures:summaries.filter(x=>!x.exactLegacyCount).map(x=>x.signature),unmapped:legacy.filter(x=>!mapping[x.dex]).map(x=>x.dex),banners};
 }
 const api=Object.freeze({version:1,categories,typeMap,designs,profiles,overcharge,visibleCount:profiles.length+overcharge.length,signature,byId,isPlayer,legacyMapping,records,audit});
 if(typeof G!=='undefined')G.HaloRoster=api;
 if(typeof process!=='undefined'&&process.versions?.node)globalThis[Symbol.for('halo.player.roster.v1')]=api;
})();


import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const EXPECTED=[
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
const OVER=[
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
const G={L:x=>x,U:{clamp:(x,min,max)=>Math.max(min,Math.min(max,x))}};
const context=vm.createContext({G,structuredClone});for(const f of ['js/data/pokedex.js','js/data/types.js','js/data/halo-roster.js'])vm.runInContext(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),context,{filename:f});
const R=G.HaloRoster;
const canonical=x=>JSON.parse(JSON.stringify(x));
test('owner approved exact catalog and separate art identities',()=>{
 assert.deepEqual(canonical(R.designs),EXPECTED);assert.deepEqual(canonical(R.overcharge),OVER);assert.equal(R.profiles.length,132);assert.equal(new Set(R.profiles.map(p=>p.signature)).size,132);assert.equal(new Set(R.profiles.map(p=>p.id)).size,132);assert.equal(new Set(R.profiles.filter(p=>p.types.length===1).flatMap(p=>Array.from(p.types))).size,18);
 assert.deepEqual(canonical(R.categories),['Core','Specialist Armor I','Specialist Armor II','Advanced Armor I','Advanced Armor II']);assert.deepEqual(canonical(R.categories.map(c=>R.profiles.filter(p=>p.category===c).length)),[12,29,30,30,31]);assert.equal(R.visibleCount,167);assert(!R.overcharge.some(o=>o.id===382));
});
test('stable new identities preserve old simulation and deterministic closest profile, actual type chart and acquisition capacity',()=>{
 assert.equal(G.DEX.length,966);const oldIds=new Set(G.DEX.map(x=>x.dex));assert(R.profiles.every(p=>!oldIds.has(p.id)));assert.equal(R.profiles.filter(p=>p.types.length===1).length,18);
 const m=R.legacyMapping(G.DEX);assert.equal(Object.keys(m).length,966);for(const old of G.DEX){const n=R.byId(m[old.dex]);assert(n);const exact=R.profiles.find(p=>p.signature===R.signature(old.types));if(exact)assert.equal(n.id,exact.id);const distance=p=>new Set([...old.types,...p.types]).size-old.types.filter(x=>p.types.includes(x)).length;assert.equal(distance(n),Math.min(...R.profiles.map(distance)));}
 const audit=R.audit(G.DEX,G.Types);assert.equal(audit.profiles.length,132);assert.equal(audit.unmapped.length,0);for(const x of audit.profiles){assert(Number.isFinite(x.averageIncoming)&&x.averageIncoming>=0.3&&x.averageIncoming<=2.4);assert(x.rarity>=1&&x.rarity<=5);assert(x.stats.hp>0&&x.stats.atk>0&&x.stats.spd>0);}
 assert.equal(audit.profiles.reduce((n,x)=>n+(x.exactLegacyCount===0),0),audit.absentExactSignatures.length);
});


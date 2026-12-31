/* Reproducible owner-approved roster manifest and existing-engine balance audit.
   No production state, simulated player data or game tuning is changed here. */
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const G={L:x=>x};let seed=32;const Math2=Object.create(Math);
Math2.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const ctx=vm.createContext({G,Math:Math2,structuredClone});
for(const f of ['core/proto-config','core/util','data/pokedex','data/sprites-meta','data/regions','data/types','data/moves','data/moves12','data/moves12-register','data/halo-roster','data/halo-visuals','core/sprites','data/enemies'])vm.runInContext(fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8'),ctx,{filename:f});
const R=G.HaloRoster;const records=R.records(G.DEX,G.Types),mapping=R.legacyMapping(G.DEX,G.Types);
const manifest={version:R.version,profiles:records,legacyMapping:mapping,overcharge:R.overcharge};
const serialized=JSON.stringify(manifest)+'\n';
const js='/* Generated deterministically by tests/gh32-roster-build.mjs. */\nG.HaloRosterData='+serialized.trim()+';\n';
const paths=[['../server/halo-roster-v1.json',serialized],['../js/data/halo-roster-runtime.js',js]];
if(process.argv.includes('--write'))for(const [p,v] of paths)fs.writeFileSync(new URL(p,import.meta.url),v);
else for(const [p,v] of paths)assert.equal(fs.readFileSync(new URL(p,import.meta.url),'utf8'),v,'generated roster parity '+p);
const hits={},count={};let samples=0;for(const region of G.Regions.ALL)for(let seedIndex=0;seedIndex<3;seedIndex++){
 G.Enemies.rollRun(region.id);for(const time of [0,120,300,540,840,1140,1440])for(let k=0;k<40;k++){const e=G.Enemies.pickAt(time);assert(e&&G.DEX_BY[e.dex]);const type=G.DEX_BY[e.dex].types[0];hits[type]=(hits[type]||0)+e.dmg;count[type]=(count[type]||0)+1;samples++;}
}
const audit=R.audit(G.DEX,G.Types,G.Moves),total=Object.values(hits).reduce((a,b)=>a+b,0),rate=p=>Object.entries(hits).reduce((a,[t,n])=>a+n*G.Types.mult(t,p.types),0)/total;
const extremes=values=>{const a=values.slice().sort((x,y)=>x.value-y.value);return {min:a[0],max:a.at(-1),mean:a.reduce((n,x)=>n+x.value,0)/a.length};};
const old=extremes(G.DEX.map(p=>({id:p.dex,signature:R.signature(p.types),value:rate(p)})));
const curated=extremes(records.map(p=>({id:p.id,signature:p.signature,value:rate(p)})));
assert.equal(samples,7560);assert.equal(G.Moves.ALL.length,114);assert.equal(records.length,132);assert.equal(audit.unmapped.length,0);assert.equal(audit.absentExactSignatures.length,15);
assert(audit.banners.every(b=>b.counts.every(n=>n>0)),'all nine requisition regions retain every rarity');
assert(audit.profiles.every(p=>G.Moves.BY_ID[p.startingMove]&&p.eligibleMoves>=10),'all curated profiles have actual legal move pools');
assert(curated.min.value>=old.min.value-1e-9&&curated.max.value<=old.max.value+1e-9,'curated damage envelope stays inside actual legacy sampled envelope');
console.log(JSON.stringify({samples,seed:32,regions:G.Regions.ALL.map(r=>r.id),source:'actual existing enemy cast/pickAt, weighted by native base contact damage and its first combat type; not whole-run playtest',damageTypeWeights:hits,pickCounts:count,old,curated,rarities:records.reduce((a,p)=>(a[p.rarity]=(a[p.rarity]||0)+1,a),{}),banners:audit.banners,weaponRange:[Math.min(...audit.profiles.map(x=>x.eligibleMoves)),Math.max(...audit.profiles.map(x=>x.eligibleMoves))],newSignatures:audit.absentExactSignatures,profiles:audit.profiles},null,2));


import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const BASE='74f0518164ff8b5b7b3342715cb2d08ddcc11eae';
const files=['js/core/util.js','js/core/proto-config.js','js/data/pokedex.js','js/data/sprites-meta.js','js/data/halo-visuals.js','js/data/enemies.js','js/systems/spawner.js','js/data/endless-config.js','js/systems/endless.js'];
function setup(seed,baseline=false){
 const c=vm.createContext({G:{L:s=>s},self:{}});vm.runInContext('let rng='+seed+';Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;}',c);
 for(const f of files)vm.runInContext(baseline?execFileSync('git',['show',BASE+':'+f],{encoding:'utf8',maxBuffer:20e6}):fs.readFileSync(f,'utf8'),c,{filename:f});
 const G=c.G, enemies=[];
 G.Sprites={hovers:d=>!!G.SPRITE_META[d]?.hv,preload(){},bodyRadius:()=>14,hasShiny:()=>false};G.Events={bag:()=>null};G.Rift={inArena:false};G.Judgment={active:false,dps:()=>0};G.Game={st:{time:0},c8Claim:null,state:'playing'};G.C8MegaClaims={participating:()=>false};G.Camera={baseOuterRadius:()=>230,baseSees:()=>false,sees:()=>false,kick(){}};G.World={isFree:()=>true};G.Coop={scaleHp:()=>1,scaleRate:()=>1};G.Audio={sfx(){}};G.FX={ring(){}};G.EnemyMgr={all:()=>enemies,get count(){return enemies.length;},bossAlive:()=>enemies.some(e=>e.boss),add(e){enemies.push(e);}};
 // No solid props in this fixed-lifetime density proxy; terrain radius does not change eligibility.
 G.Enemy=class {static terrainRadius(){return 14;}constructor(d,x,y,sc,boss=false){Object.assign(this,d,{def:d,x,y,boss,dead:false,maxHp:d.hp*sc.hp*G.DIFFICULTY.enemyHp,hp:d.hp*sc.hp*G.DIFFICULTY.enemyHp,dmg:d.dmg*sc.dmg*G.DIFFICULTY.enemyDmg});}makeGolden(){}makeShiny(){}};
 return {G,enemies};
}
const regions=['kanto','johto','hoenn','sinnoh','unova','kalos','alola','galar','paldea'],seeds=[173,931,1049,7861],times=[0,89,90,179,180,240,270,300,450,600,900,1199,1200,1350,1500,1620,1800];
const roleCounts={},familyCounts={},byTime={},byRegion={},latePerRun=[];let checks=0,reserves=0;
for(const seed of seeds)for(const region of regions){
 const {G}=setup(seed);const run=G.Enemies.rollRun(region);reserves+=run.cast.reduce((n,t)=>n+t.list.length,0);
 assert.deepEqual(Array.from(run.bosses,b=>b.at),[180,360,540,720,900]);
 const first=new Map();
 for(const tier of run.cast)for(const d of tier.list){const f=G.HaloVisuals.enemyFamily(d.dex,d.behavior),at=Math.max(tier.from,G.Enemies.stage(d));first.set(f,Math.min(at,first.get(f)??Infinity));}
 const openings=[...first.values()].sort((a,b)=>a-b);
 assert.equal(openings[0],0);assert.ok(openings.at(-1)<=1800);
 for(let i=1;i<openings.length;i++)assert.ok(openings[i]-openings[i-1]>=20);
 const prior=G.Enemies.captureSolo();G.Enemies.restoreSolo(prior);for(const [f,at] of first)assert.ok(run.cast.some(tr=>tr.list.some(d=>G.HaloVisuals.enemyFamily(d.dex,d.behavior)===f&&Math.max(tr.from,G.Enemies.stage(d))===at)));

 for(const t of times){
  const allowed=G.Enemies.bagAt(t);
  if(t===1800)latePerRun.push({region,seed,families:new Set(allowed.map(d=>G.HaloVisuals.enemyFamily(d.dex,d.behavior))).size});
  assert.ok(allowed.length);for(const d of allowed)assert.ok(G.Enemies.eligible(d,t));
  for(let i=0;i<256;i++){
   const d=G.Enemies.pickAt(t),family=G.HaloVisuals.enemyFamily(d.dex,d.behavior);
   assert.ok(t>=G.Enemies.stage(d));assert.ok(t>=1200||d.behavior!=='healer');
   if(t<90){assert.equal(family,'grunt-minor');assert.equal(d.behavior,'chase');}
   if(t<180){assert.ok(['grunt-minor','grunt-heavy'].includes(family));assert.equal(d.behavior,'chase');}
   if(t>=1620){roleCounts[d.behavior]=(roleCounts[d.behavior]||0)+1;familyCounts[family]=(familyCounts[family]||0)+1;const reg=byRegion[region]??={n:0,own:0,roles:{},families:{}};reg.n++;if(G.DEX_BY[d.dex].gen===regions.indexOf(region)+1)reg.own++;reg.roles[d.behavior]=(reg.roles[d.behavior]||0)+1;reg.families[family]=(reg.families[family]||0)+1;}
   (byTime[t]??={});byTime[t][family]=(byTime[t][family]||0)+1;checks++;
  }
  const crowd=G.Enemies.pickCrowd();assert.equal(G.HaloVisuals.enemyFamily(crowd.dex,crowd.behavior),'grunt-minor');assert.equal(crowd.behavior,'chase');
  if(t>=240)assert.ok(G.Enemies.hordeTypes(t).length>0,'native typed horde remains available');
  for(const tag of G.Enemies.hordeTypes(t)){const horde=G.Enemies.hordeDefs(tag,t);assert.ok(horde.length);for(const d of horde)assert.ok(G.Enemies.eligible(d,t));}
  const noHeal=G.Enemies.pickAt(t,d=>d.behavior!=='healer');assert.notEqual(noHeal.behavior,'healer');
 }
}
assert.equal(Object.keys(familyCounts).length,31);
assert.equal(Object.keys(roleCounts).length,13);
assert.ok(roleCounts.healer>0);assert.ok(roleCounts.healer<roleCounts.chase*.03);
assert.ok(roleCounts.runner<roleCounts.chase*.10);assert.ok(roleCounts.ranged<roleCounts.chase*.15);
assert.ok(familyCounts['elite-major']<familyCounts['elite-minor']);assert.ok(familyCounts['skirmisher-major']<familyCounts.skirmisher);
function simulation(seed,region,baseline){
 const {G,enemies}=setup(seed,baseline);G.Spawner.reset(region);
 const bossTimes=[],bucket=[],names=new Set(),roleHist={},pl={x:0,y:0},seen=new Set();let max=0,spawned=0;const peakPerMinute=[],hpPerMinute=[],countsPerMinute=[],rates=[];
 const dt=.25;
 for(let step=0;step<1800/dt;step++){
  const t=step*dt;G.Game.st.time=t;
  // Fixed aging model for practical pressure comparison: ordinary targets
  // survive 15s, bosses 25s. Not an estimate of player kill skill or DPS.
  for(let i=enemies.length-1;i>=0;i--)if(t-enemies[i].born>=(enemies[i].boss?25:15))enemies.splice(i,1);
  G.Spawner.update(dt,pl,t);
  const minute=Math.floor(t/60);
  for(const e of enemies)if(e.born===undefined){e.born=t;
   if(e.boss){bossTimes.push(t);continue;}
   const family=G.HaloVisuals.enemyFamily(e.dex,e.behavior);
   names.add(family);roleHist[e.behavior]=(roleHist[e.behavior]||0)+1;
   const b=(bucket[minute]??={count:0,roles:new Set(),families:new Set(),hp:0});b.count++;b.roles.add(e.behavior);b.families.add(family);b.hp+=e.hp;spawned++;
  }
  max=Math.max(max,enemies.length);peakPerMinute[minute]=Math.max(peakPerMinute[minute]||0,enemies.length);
  assert.ok(enemies.length<=G.Spawner.CAP+G.CROWD.cap+5);
 }
 for(const b of bucket){countsPerMinute.push(b.count);hpPerMinute.push(Math.round(b.hp/b.count));}
 for(const t of [0,180,300,600,900,1200,1500,1800,3600])rates.push([t,+G.Spawner.rate(t).toFixed(2)]);
 return {bossTimes,countsPerMinute,hpPerMinute,peakPerMinute,spawned,max,rates,roles:roleHist,minute0Families:[...bucket[0].families],minute0Roles:[...bucket[0].roles],families:[...names]};
}
const before=simulation(173,'kanto',true),after=simulation(173,'kanto',false);
assert.deepEqual(after.bossTimes,[180,360,540,720,900]);assert.deepEqual(after.minute0Families,['grunt-minor']);assert.deepEqual(after.minute0Roles,['chase']);assert.ok(after.countsPerMinute[0]<before.countsPerMinute[0]);assert.ok(after.spawned<before.spawned);
const {G}=setup(173);assert.equal(G.Endless._test.curveT(200,60),1800);assert.equal(G.Endless._test.hpMul(11),1.5);assert.equal(G.Endless._test.bossWave(5),true);
assert.equal(G.Spawner.rate(1800),G.Spawner.rate(3600));
const regionalSim={};
for(const region of regions){
  const a=region==='kanto'?before:simulation(173,region,true);
  const b=region==='kanto'?after:simulation(173,region,false);
  const totals=x=>Array.from({length:6},(_,i)=>x.countsPerMinute.slice(i*5,i*5+5).reduce((n,k)=>n+k,0));
  assert.deepEqual(b.bossTimes,[180,360,540,720,900]);assert.deepEqual(b.minute0Families,['grunt-minor']);assert.ok(b.spawned<a.spawned);
  regionalSim[region]={before:totals(a),after:totals(b),peakBefore:a.max,peakAfter:b.max,baselineOpening:a.minute0Families,oldTotal:a.spawned,newTotal:b.spawned};
}
console.log(JSON.stringify({checks,castDefsMean:reserves/(seeds.length*regions.length),roleCounts,familyCounts,byTime,byRegion,latePerRun,before,after,regionalSim},null,2));

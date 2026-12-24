import vm from 'node:vm';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const c=vm.createContext({G:{L:s=>s},document:{getElementById:()=>null}});
vm.runInContext('let rng=173;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;}',c);
for(const f of ['js/core/util.js','js/systems/judgment.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});
const G=c.G, J=G.Judgment, table=[];
assert.equal(J.AT,1800);assert.match(fs.readFileSync('js/game.js','utf8'),/const RUN_MAX_S = 3600/);
assert.deepEqual({...J.pressureAt(0)},{hp:1,damage:1,interval:20,pursuit:0.74,castCd:3.2,rain:4,beams:4});
assert.deepEqual({...J.pressureAt(1800)},{hp:8,damage:2,interval:5,pursuit:1.22,castCd:1.4,rain:10,beams:8});
assert.deepEqual({...J.pressureAt(9999)},{...J.pressureAt(1800)});
for(let t=1;t<=1800;t++){const a=J.pressureAt(t-1),b=J.pressureAt(t);for(const k of ['hp','damage','pursuit','rain','beams'])assert.ok(b[k]>=a[k]);for(const k of ['interval','castCd'])assert.ok(b[k]<=a[k]);assert.ok(b.hp-a.hp<.005&&b.damage-a.damage<.001);}
for(const t of [0,30,60,300,600,900,1200,1500,1800,3600])table.push({t,...J.pressureAt(t)});
const pl={x:700,y:700,spd:100,hitR:14,hurt(){},dead:false,maxHp:200},actors=[],spawns=[],hazards=[];
G.Coop={active:false,scaleHp:()=>1};G.Game={player:pl,st:{time:1800},everyone:()=>[pl]};G.DEX_BY={150:{dex:150,name:'Boss A',spd:100,types:['psychic']},249:{dex:249,name:'Boss B',spd:100,types:['flying']}};
G.Tiles={T:32};G.Sprites={PX:2,dirFromAngle:()=>0,preload(){}};
G.Audio={sfx(){}};G.FX={px(){},ring(){},burst(){}};G.Camera={kick(){}};
G.Spawner={say(){}};G.Hazards={add(h){hazards.push(h);}};
G.EnemyMgr={all:()=>actors,add(e){actors.push(e);spawns.push({at:J.summary().time,id:e.dex,hp:e.maxHp,dmg:e.dmg,shot:e.def.shotDmg,xp:e.xp});}};
G.Enemy=class{constructor(def,x,y,sc,boss){Object.assign(this,{def,dex:def.dex,x,y,boss,maxHp:Math.round(def.hp*1.1),hp:Math.round(def.hp*1.1),dmg:def.dmg*1.05,xp:def.xp,dead:false});}};
const A={x:0,y:0,r:14,bodyH:20,cd:1e9,touchCd:0,spin:0,anim:{loop(){},play(){},update(){},dir:0}};
function init(){actors.length=spawns.length=hazards.length=0;J.duelCheckpoint({...J.duelCheckpoint(),phase:'fight',arenaT:0,bossT:1.2,bossN:0,base:7000,downs:0,center:{x:0,y:0},cfg:{q:[150,249]},A:{...A,anim:{...A.anim}}});}
init();let max=0;
for(let step=0;step<1800*4;step++){G.Game.st.time=1800+step/4;J.update(.25,pl,G.Game.st.time);max=Math.max(max,actors.filter(e=>!e.dead).length);if(actors.length)actors.length=0;}
assert.ok(spawns[0].at>=1.2&&spawns[0].at<1.5);
assert.equal(spawns[0].hp,7700);assert.equal(spawns[0].xp,Math.round(500+(1801)*1.2));assert.equal(spawns[0].id,150);assert.equal(spawns[1].id,249);
assert.ok(spawns.length>90&&spawns.length<250);assert.ok(spawns[1].at-spawns[0].at>=19.5);assert.ok(spawns.at(-1).at-spawns.at(-2).at>=5&&spawns.at(-1).at-spawns.at(-2).at<6);
for(let i=1;i<spawns.length;i++){assert.ok(spawns[i].hp>=spawns[i-1].hp);assert.ok(spawns[i].hp/spawns[i-1].hp<1.1);assert.ok(spawns[i].hp<=7000*8*1.1);}
const continuous={count:spawns.length,first:spawns.slice(0,4),middle:spawns.filter(s=>s.at>890&&s.at<925),last:spawns.slice(-3)};
init();let peak=0;for(let step=0;step<1800*4;step++){G.Game.st.time=1800+step/4;J.update(.25,pl,G.Game.st.time);peak=Math.max(peak,actors.filter(e=>!e.dead).length);}
assert.equal(peak,6);assert.equal(spawns.length,6);
console.log(JSON.stringify({table,continuous,unclearedCap:peak,mode:'actual native scheduler with synthetic actors; no actual combat skill prediction'},null,2));

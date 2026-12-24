import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const G={L:x=>x,Sprites:{PX:2},REGIONS:{lookFade:2.6},GOLD_ROCK_P:.0025};
const context=vm.createContext({G,cancelAnimationFrame(){},requestAnimationFrame(){},performance});
for(const f of ['js/core/util.js','js/data/regions.js','js/world/tiles.js','js/world/world.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context);
let blocked=0,alongside=0;
const expected={tree:13,rock:12,goldrock:12,chest:12,altar:9,bigchest:14};
for(const reg of G.Regions.ALL){
 G.World.reset(173,reg.id);G.World.setBiome(G.Tiles.REGION_BIOMES[reg.id],true);
 const props=G.World.visibleProps({left:()=>-900,top:()=>-900,w:1800,h:1800,sees:()=>true});let n=0,sides=0;
 for(const p of props.filter(p=>p.solid)){
  assert.equal(p.r,expected[p.type]);
  const e={x:p.x,y:p.y+p.r+7,r:8};
  if(props.some(o=>o!==p&&o.solid&&Math.hypot(o.x-e.x,o.y-(e.y+1))<o.r+8.1))continue;
  if(G.World.kindAt(e.x,e.y)!=='floor')continue;
  assert.equal(G.World.isFree(e.x,e.y,e.r,true),false);
  assert.equal(G.World.collide(e),true);
  assert.ok(Math.hypot(e.x-p.x,e.y-p.y)>=p.r+7.9);
  blocked++;n++;
  const walk={x:p.x+p.r+8+1,y:p.y,r:8};
  if(G.World.isFree(walk.x,walk.y,walk.r,true)){
   const before={...walk};assert.equal(G.World.collide(walk),false);assert.deepEqual(walk,before);alongside++;sides++;
  }
 }
 console.log(reg.id,'blocked',n,'unobstructed side paths',sides);
}
assert.ok(blocked>1000);assert.ok(alongside>900);
console.log({blocked,alongside});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('alpha-only pursuit policy corrects all-runner starting tier, retaining later runner roles and stats',()=>{
  const first={dex:2003,behavior:'runner',spd:90,hp:8,dmg:6,xp:4};
  const later={dex:2010,behavior:'runner',spd:106,hp:47,dmg:11,xp:8};
  const charger={dex:2004,behavior:'charger',spd:80,hp:20};
  const external={dex:25,behavior:'runner',spd:75,hp:10};
  const cast=[{from:0,list:[first]},{from:70,list:[later,charger,external]}];
  const result={cast,bosses:[{dex:2010,behavior:'charger'}]};
  let passed;
  const noop=()=>{};
  const G={
    PROTO:{},SHINY:{},DIFFICULTY:{},DEX_BY:{},HALO_ROSTER:[],HALO_META:{},SPRITE_META:{},
    Enemies:{rollRun(region){passed=region;return result;}},
    Regions:{BY:{kanto:{}}},Tiles:{BIOMES:[{}],REGION_BIOMES:{kanto:0},REGION_LOOKS:{kanto:[0]}},
    Moves:{registerPack:noop,POOL:{normal:[]}},STARTER_BY:{},MapObj:{},HudEco:{},Events:{},Ping:{},I18n:{register:noop}
  };
  vm.runInNewContext(readFileSync(new URL('../js/data/halo-alpha.js',import.meta.url),'utf8'),{G});
  assert.equal(G.Enemies.rollRun('kanto'),result);
  assert.equal(passed,'kanto');
  assert.deepEqual(first,{dex:2003,behavior:'chase',spd:90,hp:8,dmg:6,xp:4});
  assert.deepEqual(later,{dex:2010,behavior:'runner',spd:106,hp:47,dmg:11,xp:8});
  assert.equal(charger.behavior,'charger');
  assert.equal(external.behavior,'runner');
  assert.equal(result.bosses[0].behavior,'charger');
  // A healthy mixed starting cast should still use its intended interceptor.
  first.behavior='runner'; cast[0].list.push({dex:2002,behavior:'chase'});
  G.Enemies.rollRun('kanto');
  assert.equal(first.behavior,'runner');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {openStore} from '../server/halo-store.mjs';
const ctx=vm.createContext({G:{Upgrades:{BY:{}}}});vm.runInContext(readFileSync(new URL('../js/data/species-upgrades.js',import.meta.url),'utf8'),ctx);
const S=ctx.G.SpeciesUpgrades,plain=x=>JSON.parse(JSON.stringify(x));
test('legacy migration chooses capped maximum, preserves all purchases and currency, idempotent',()=>{
 const save={coins:923,speciesUpg:{4:{hp:4,atk:2},7:{hp:2,atk:6,cd:20},25:{xp:3}},armorUpg:{hp:5,regen:2}};
 const original=JSON.stringify(save.speciesUpg),expected={hp:5,atk:6,cd:8,regen:2,xp:3};
 assert.deepEqual(plain(S.accountLevels(save)),expected);assert.deepEqual(plain(S.ensureAccount(save)),expected);assert.deepEqual(plain(S.ensureAccount(save)),expected);
 assert.equal(JSON.stringify(save.speciesUpg),original);assert.equal(save.coins,923);assert.equal(S.perks(save.armorUpg).species.hp,40);
 assert.deepEqual(plain(S.accountLevels({speciesUpg:{}})),{});assert.deepEqual(plain(S.accountLevels(null)),{});
});
test('SQLite CAS preserves same-profile global ranks across old-client writes, no cross-account data or reset merge',()=>{
 const store=openStore(':memory:');
 try{
 const legacy={created:10,updated:1,coins:50,speciesUpg:{4:{hp:2},7:{hp:4}}};
 assert.ok(store.write('account-a',legacy,0,1));assert.ok(store.write('account-a',{...legacy,updated:2,armorUpg:{hp:5,atk:3}},1,2));
 assert.equal(store.write('account-a',{...legacy,updated:3},1,3),false);
 assert.ok(store.write('account-a',{created:10,updated:4,coins:40},2,4));let got=store.read('account-a');assert.deepEqual(got.save.armorUpg,{hp:5,atk:3});assert.deepEqual(got.save.speciesUpg,legacy.speciesUpg);assert.equal(got.save.coins,40);
 assert.ok(store.write('account-b',{...legacy,armorUpg:{hp:1}},0,4));assert.deepEqual(store.read('account-b').save.armorUpg,{hp:1});
 assert.ok(store.write('account-a',{created:11,updated:5,coins:0,armorUpg:{}},3,5));assert.deepEqual(store.read('account-a').save.armorUpg,{});assert.deepEqual(store.read('account-b').save.armorUpg,{hp:1});
 }finally{store.close();}
});

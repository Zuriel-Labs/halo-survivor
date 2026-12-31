import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import '../js/systems/copies.js';import '../js/systems/halo-roster-migration.js';
import {openStore} from '../server/halo-store.mjs';
const R=globalThis[Symbol.for('halo.roster.migration.v1')],C=globalThis[Symbol.for('halo.copy.economy.v1')],cat=JSON.parse(readFileSync(new URL('../server/halo-roster-v1.json',import.meta.url))),rarity=JSON.parse(readFileSync(new URL('../server/pokedex-rarity.json',import.meta.url)));
const rate=id=>rarity[id], id=74, target=cat.legacyMapping[id];
function old(){return {created:8,coins:200,owned:{[id]:{got:6,out:0,used:0,rec:0,at:4,from:'gacha'}},shiny:{},partner:id,starter:id,fav:{[id]:{on:true,at:7}},profile:{favs:[{dex:id,shiny:false},null],title:'test'},target:{1:{dex:id,n:20},2:null},ivm:{[id]:-70},evs:{hp:75},pstart2:{[id]:'foo'},pbind:{[id]:['foo',null,null,null]},megaStyle:{115:'normal'},tickets:{t1:12,t10:4},firstPartner:{ids:[1,4,7,25,133,151]}};}
test('pre-copy old profile, old compensation not repaid, target pity and all preference maps survive',()=>{
 const s=old();C.migrate(s,rate);const oldCredit=s.copyMigration.refund,coins=s.coins;
 R.migrate(s,cat,rate);assert.equal(s.coins,coins);assert.equal(oldCredit,15);
 assert.equal(s.rosterMigration.refund,0);assert.equal(C.stars(s,target),4);
 assert.deepEqual(s.target,{1:{dex:target,n:20},2:null});assert.equal(s.ivm[target],-70);
 assert.deepEqual(s.pbind[target],['foo',null,null,null]);assert.equal(s.pstart2[target],'foo');
 assert.deepEqual(s.profile.favs,[{dex:target,shiny:false},null]);assert.equal(s.fav[target].on,true);
 assert.deepEqual(s.evs,{hp:75});assert.equal(s.legacyStarter,id);
 const changed=structuredClone(s);changed.rosterMigration.entries[0][11]++;assert.equal(R.validSave(changed,cat,rate),false);
});
test('actual SQL prior-schema permit cannot bypass independent roster fence',()=>{
 const dir=mkdtempSync(join(tmpdir(),'halo-roster-edge-')),path=join(dir,'s.sqlite');
 try{
   const s=old();let db=new DatabaseSync(path);db.exec('CREATE TABLE saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL)');
   db.prepare('INSERT INTO saves VALUES (?,?,?,?)').run('fixture-b',JSON.stringify(s),1,1);db.close();
   const current=openStore(path),row=current.read('fixture-b');assert.equal(row.rev,2);current.close();
   db=new DatabaseSync(path);db.exec('BEGIN IMMEDIATE; INSERT INTO halo_armory_write_permit VALUES (\'fixture-b\',2); INSERT INTO halo_copy_write_permit VALUES (\'fixture-b\',2);');
   assert.throws(()=>db.prepare('UPDATE saves SET save=?,rev=3 WHERE account_id=?').run(JSON.stringify(s),'fixture-b'),/roster migration requires current server/);db.exec('ROLLBACK');db.close();
   const next=openStore(path);assert.deepEqual(next.read('fixture-b'),row);const modified=structuredClone(row.save);modified.coins+=1;assert.equal(next.write('fixture-b',modified,row.rev,2),true);assert.equal(next.read('fixture-b').save.coins,modified.coins);next.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

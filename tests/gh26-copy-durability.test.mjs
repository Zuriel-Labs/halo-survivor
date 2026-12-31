import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {openStore} from '../server/halo-store.mjs';
import '../js/systems/copies.js';
const C=globalThis[Symbol.for('halo.copy.economy.v1')];
const catalog=JSON.parse(readFileSync(new URL('../server/halo-roster-v1.json',import.meta.url))),issued=catalog.legacyMapping[4],rate=[0,15,30,60,120,300][catalog.profiles.find(p=>p.dex===issued).rarity]*3;
const legacy=()=>({created:42,updated:1,coins:200,owned:{4:{got:8,out:1,used:1,rec:1,tin:2,at:1}},shiny:{4:{got:3,out:1,at:2}},settings:{recycle:false},mastery:{4:{runs:8}},lab:{},labV:1});
test('migration preserves actual historical trade counters, exact receipt entries and failure atomicity',()=>{
 const s=legacy();C.migrate(s,d=>1);assert.equal(C.count(s.owned[4]),1);assert.equal(C.count(s.shiny[4]),1);
 assert.equal(C.stars(s,4),4);assert.equal(s.owned[4].out,1);assert.equal(s.owned[4].tin,2);assert.equal(s.shiny[4].out,1);
 assert.equal(s.coins,260);assert.equal(s.copyMigration.refund,60);
 const prior=structuredClone(s);C.migrate(s,d=>1);assert.deepEqual(s,prior);assert(C.sameReceipt(s,prior));
 const duplicate=legacy(),before=structuredClone(duplicate);assert.throws(()=>C.migrate(duplicate,()=>undefined),/unknown-armor-refund-rate/);assert.deepEqual(duplicate,before);
 const bad=legacy();bad.owned[4].got=0;const snapshot=structuredClone(bad);assert.throws(()=>C.migrate(bad,()=>1),/invalid-armor-copy-ledger/);assert.deepEqual(bad,snapshot);
});
test('current server migration receipt and row rollback together on injected storage failure, then deterministic one retry',()=>{
 const d=mkdtempSync(join(tmpdir(),'halo-copy-failure-'));const f=join(d,'test.sqlite');
 try{
 let db=new DatabaseSync(f);db.exec('CREATE TABLE saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL)');
 db.prepare('INSERT INTO saves VALUES(?,?,?,?)').run('fixture',JSON.stringify(legacy()),4,100);
 db.exec("CREATE TRIGGER fail_fixture BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT,'fixture-copy-storage-failure'); END;");db.close();
 let store=openStore(f);assert.throws(()=>store.read('fixture'),/fixture-copy-storage-failure/);store.close();
 db=new DatabaseSync(f);assert.equal(db.prepare('SELECT rev FROM saves').get().rev,4);assert.equal(db.prepare('SELECT count(*) n FROM halo_copy_receipts').get().n,0);assert.equal(db.prepare('SELECT count(*) n FROM halo_roster_receipts').get().n,0);assert.equal(db.prepare('SELECT count(*) n FROM halo_roster_backups').get().n,0);
 db.exec('DROP TRIGGER fail_fixture');db.close();store=openStore(f);const a=store.read('fixture');assert.equal(a.rev,5);assert.equal(a.save.coins,260);assert.deepEqual(store.read('fixture'),a);
 const next=structuredClone(a.save);const event=C.add(next,issued,true,'reward',101);assert(event.recycled);next.coins+=rate;next.updated=101;
 assert(store.write('fixture',next,a.rev,101));const current=store.read('fixture');assert.equal(current.save.coins,260+rate);assert.equal(current.rev,6);
 assert.equal(store.write('fixture',next,a.rev,102),false);assert.equal(store.write('fixture',a.save,current.rev,102),false);
 const tampered=structuredClone(current.save);tampered.copyMigration.entries[0][6]+=1;assert.equal(store.write('fixture',tampered,current.rev,102),false);
 const lost=structuredClone(current.save);delete lost.shiny[issued];assert.equal(store.write('fixture',lost,current.rev,103),false);
 // A rollback binary knows the prior Armory permit, not the new copy permit.
 store.close();db=new DatabaseSync(f);db.exec('BEGIN IMMEDIATE');db.prepare('INSERT INTO halo_armory_write_permit VALUES(?,?)').run('fixture',current.rev);
 assert.throws(()=>db.prepare('UPDATE saves SET save=?,rev=rev+1 WHERE account_id=?').run(JSON.stringify(a.save),'fixture'),/roster migration requires current server|copy ledger/);db.exec('ROLLBACK');db.close();
 store=openStore(f);assert.deepEqual(store.read('fixture'),current);store.close();
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('every current browser rarity matches the shared server table (migration uses exactly current rarity)',()=>{
 const ctx=vm.createContext({G:{L:x=>x}});vm.runInContext(readFileSync(new URL('../js/data/pokedex.js',import.meta.url),'utf8'),ctx);
 const table=JSON.parse(readFileSync(new URL('../server/pokedex-rarity.json',import.meta.url),'utf8'));
 assert.equal(Object.keys(table).length,ctx.G.DEX.length);for(const d of ctx.G.DEX)assert.equal(table[d.dex],d.rarity);
});

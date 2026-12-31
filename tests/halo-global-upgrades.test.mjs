import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {openStore} from '../server/halo-store.mjs';
import '../js/data/armory-economy.js';
const A=globalThis[Symbol.for('halo.armory.economy.v1')];
const ctx=vm.createContext({G:{L:k=>k}});
for(const file of ['armory-economy.js','upgrades.js','species-upgrades.js'])vm.runInContext(readFileSync(new URL('../js/data/'+file,import.meta.url),'utf8'),ctx);
const S=ctx.G.SpeciesUpgrades,plain=x=>JSON.parse(JSON.stringify(x));
const digest=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
test('legacy armor ranks maintain highest paid level, exact caps and no currency changes',()=>{
 const save={coins:923,speciesUpg:{4:{hp:4,atk:2},7:{hp:2,atk:6,cd:20},25:{xp:3}},armorUpg:{hp:5,regen:2}};
 const original=JSON.stringify(save.speciesUpg),expected={hp:5,atk:6,cd:8,regen:2,xp:3};
 assert.deepEqual(plain(S.accountLevels(save)),expected);assert.deepEqual(plain(S.ensureAccount(save)),expected);assert.deepEqual(plain(S.ensureAccount(save)),expected);
 assert.equal(JSON.stringify(save.speciesUpg),original);assert.equal(save.coins,923);assert.equal(S.perks(save.armorUpg).species.hp,40);
 assert.deepEqual(plain(S.accountLevels({speciesUpg:{}})),{});assert.deepEqual(plain(S.accountLevels(null)),{});
});
const legacy=()=>({created:10,updated:1,coins:50,labV:1,lab:{hp:2,moves:1,luck:2,archive:1},speciesUpg:{4:{hp:2},7:{hp:4}},armorUpg:{hp:5,atk:3},itemsUnlocked:{kept:1},pstart2:{4:'move'},pban:{4:['ban']},archive:['item'],tickets:{t1:2},owned:{4:{at:1}},stats:{runs:9}});
test('refund exact versioned Halo prices once and retire every Lab bonus; paid armor and inventory survive',()=>{
 const s=legacy(),before=structuredClone(s);A.migrate(s);
 const expected=A.spent('hp',2)+3000+A.spent('luck',2)+800;
 assert.equal(s.coins,50+expected);assert.equal(s.armoryMigration.refund,expected);assert.equal(s.armoryMigration.legacyRepertoire,false);
 assert.deepEqual(s.armoryMigration.retired,before.lab);assert.deepEqual(s.lab,{});assert.deepEqual(s.armorUpg,{hp:5,atk:3});
 for(const k of ['owned','speciesUpg','itemsUnlocked','pstart2','pban','archive','tickets','stats'])assert.deepEqual(s[k],before[k]);
 const frozen=structuredClone(s);A.migrate(s);assert.deepEqual(s,frozen);
 assert.deepEqual(A.exclusive(s),{});assert.equal(ctx.G.Upgrades.perks(A.exclusive(s)).startMoves,1);
 s.armorUpg.moves=1;s.armorUpg.luck=1;s.armorUpg.archive=1;s.coins-=3000;A.migrate(s);
 assert.deepEqual(A.exclusive(s),{moves:1,luck:1,archive:1});assert.equal(s.coins,frozen.coins-3000);
 assert.equal(ctx.G.Upgrades.perks(A.exclusive(s)).lab.hp,0);
});
test('historical inherited pre-1.1 paid Repertoire is 1500; zero Lab has zero refund; max levels clamp',()=>{
 const old={created:1,updated:1,coins:100,pupg:{4:{moves:1}},labV:1,lab:{moves:1},armorUpg:{}};
 A.migrate(old);assert.equal(old.coins,1600);assert.equal(old.armoryMigration.legacyRepertoire,true);
 const fresh={created:2,coins:500,labV:1,lab:{},armorUpg:{hp:10}};A.migrate(fresh);assert.equal(fresh.coins,500);assert.equal(fresh.armoryMigration.refund,0);
 const capped={created:3,coins:2,labV:1,lab:{hp:1000,unknown:99},armorUpg:{hp:1000}};
 A.migrate(capped);assert.equal(capped.armoryMigration.refund,A.spent('hp',10));assert.deepEqual(capped.armorUpg,{hp:10});
});
test('pre-1.1 duplicate inherited purchases refund actual historic price exactly once across both migrations',()=>{
 const old={created:31,updated:1,coins:40,labV:0,lab:{},pupg:{4:{moves:1,hp:2},7:{moves:1,hp:1}},armorUpg:{hp:5}};
 const actuallySpent=1500*2+A.spent('hp',2)+A.spent('hp',1);
 A.migrate(old);assert.equal(old.coins,40+actuallySpent);
 assert.equal(old.labRefund,1500+A.spent('hp',1));assert.equal(old.armoryMigration.refund,1500+A.spent('hp',2));
 assert.deepEqual(old.armorUpg,{hp:5});const saved=structuredClone(old);A.migrate(old);assert.deepEqual(old,saved);
});
test('SQLite migrates exact old canonical row atomically; two devices/stale compared writes/rollback fenced',()=>{
 const dir=mkdtempSync(join(tmpdir(),'halo-armory-'));const path=join(dir,'save.sqlite');
 try{
 let old=new DatabaseSync(path);old.exec('CREATE TABLE saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL)');
 old.prepare('INSERT INTO saves VALUES (?,?,?,?)').run('a',JSON.stringify(legacy()),7,100);
 old.prepare('INSERT INTO saves VALUES (?,?,?,?)').run('b',JSON.stringify({...legacy(),created:20,coins:900,lab:{}}),2,100);old.close();
 let store=openStore(path),a=store.read('a'),b=store.read('b');
 assert.equal(a.rev,8);assert.equal(b.rev,3);assert.equal(b.save.coins,900);assert.deepEqual(store.read('a'),a);
 const next=structuredClone(a.save);next.armorUpg.moves=1;next.coins-=3000;next.updated=102;
 assert.ok(store.write('a',next,a.rev,102));const current=store.read('a');assert.equal(current.rev,9);assert.deepEqual(current.save,next);
 assert.equal(store.write('a',legacy(),current.rev,103),false);
 assert.equal(store.write('a',a.save,current.rev,103,digest(current.save)),false);
 assert.equal(store.write('a',{...current.save,lab:{hp:2}},current.rev,103),false);
 assert.equal(store.write('a',{...current.save,armoryMigration:{...current.save.armoryMigration,refund:1}},current.rev,103),false);
 assert.equal(store.write('a',next,a.rev,103),false);
 // Exact same-economic comparison can retain unrelated changes.
 const same={...current.save,updated:104,stats:{runs:10}};
 assert.ok(store.write('a',same,current.rev,104,digest(current.save)));const committed=store.read('a');
 store.close();
 // Actual rollback SQL, as pre-upgrade binary would execute it. Trigger
 // prevents losing receipt/balance, including after reopening old connection.
 old=new DatabaseSync(path);assert.throws(()=>old.prepare('UPDATE saves SET save=?,rev=rev+1 WHERE account_id=?').run(JSON.stringify(legacy()),'a'),/roster migration requires current server|armory upgrade requires current server/);old.close();
 store=openStore(path);assert.deepEqual(store.read('a'),committed);assert.deepEqual(store.read('b'),b);
 const rolled={...committed.save,updated:105,coins:committed.save.coins+7};assert.ok(store.write('a',rolled,committed.rev,105));
 assert.equal(store.read('a').save.coins,rolled.coins);assert.equal(store.read('a').save.armoryMigration.refund,a.save.armoryMigration.refund);store.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('SQLite failure during migration rolls back receipt and balance, then exactly one retry succeeds',()=>{
 const dir=mkdtempSync(join(tmpdir(),'halo-armory-fail-'));const path=join(dir,'save.sqlite');
 try{
 let old=new DatabaseSync(path);old.exec('CREATE TABLE saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL)');
 old.prepare('INSERT INTO saves VALUES (?,?,?,?)').run('a',JSON.stringify(legacy()),7,100);
 old.exec("CREATE TRIGGER fixture_failure BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT,'fixture-failure'); END;");old.close();
 let store=openStore(path);assert.throws(()=>store.read('a'),/fixture-failure/);store.close();
 old=new DatabaseSync(path);assert.equal(old.prepare('SELECT rev FROM saves').get().rev,7);assert.equal(old.prepare('SELECT count(*) AS n FROM halo_armory_receipts').get().n,0);old.exec('DROP TRIGGER fixture_failure');old.close();
 store=openStore(path);assert.equal(store.read('a').rev,8);assert.equal(store.read('a').save.coins,50+A.refundFor(legacy().lab));store.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

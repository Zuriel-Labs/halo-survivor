import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openStore} from '../server/halo-store.mjs';
const ctx=vm.createContext({G:{COPY_CAP:5,DEX_BY:{4:{rarity:1},25:{rarity:2}},Gacha:{REFUND:{1:15,2:30,3:60,4:120,5:300}}}});
for(const file of ['copies.js','stars.js'])vm.runInContext(readFileSync(new URL('../js/systems/'+file,import.meta.url),'utf8'),ctx);
const catalog=JSON.parse(readFileSync(new URL('../server/halo-roster-v1.json',import.meta.url)));
const G=ctx.G, newSave=()=>({created:17,updated:1,coins:100,owned:{},shiny:{},settings:{recycle:false}});
test('first distinct variants stay owned; subsequent copies add stars and only max duplicates recycle',()=>{
 const s=newSave();const add=(shiny=false)=>G.Copies.add(s,4,shiny,'gacha');
 assert.equal(add().isNew,true);assert.equal(G.Stars.of(s,4),0);assert.equal(add(true).isNew,true);assert.equal(G.Stars.of(s,4),0);
 for(let n=1;n<=4;n++){const got=add(n%2===0);assert.equal(got.recycled,false);assert.equal(G.Stars.of(s,4),n);assert.equal(G.Copies.of(s,4,false),1);assert.equal(G.Copies.of(s,4,true),1);}
 assert.equal(add(true).recycled,true);assert.equal(G.Stars.of(s,4),4);assert.equal(G.Copies.of(s,4,true),1);
 assert.equal(G.Stars.mods(s,4).dmg,.12);assert.equal(G.Stars.mods(s,4).hpPct,.12);
});
test('SQLite existing stored spares migrate once, retain ownership and protect stale writes/rollback',()=>{
 const dir=mkdtempSync(join(tmpdir(),'halo-duplicates-'));const path=join(dir,'save.sqlite');
 try{
 const legacy={...newSave(),lab:{},labV:1,owned:{4:{at:1,got:8,out:0,used:1,rec:1}},shiny:{4:{at:2,got:2,out:0}},mastery:{4:{points:19}}};
 let db=new DatabaseSync(path);db.exec('CREATE TABLE saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL)');db.prepare('INSERT INTO saves VALUES(?,?,?,?)').run('fixture',JSON.stringify(legacy),7,100);db.close();
 const store=openStore(path),a=store.read('fixture');
 const issued=catalog.legacyMapping[4];assert.equal(G.Stars.of(a.save,issued),4);assert.equal(G.Copies.of(a.save,issued,false),1);assert.equal(G.Copies.of(a.save,issued,true),1);assert.equal(a.save.rosterLegacyMastery[4].points,19);assert.equal(a.save.owned[4],undefined);assert.equal(a.save.coins,175);
 assert.deepEqual(store.read('fixture'),a);assert.equal(store.write('fixture',legacy,a.rev,101),false);
 store.close();db=new DatabaseSync(path);assert.throws(()=>db.prepare('UPDATE saves SET save=?,rev=rev+1 WHERE account_id=?').run(JSON.stringify(legacy),'fixture'));db.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

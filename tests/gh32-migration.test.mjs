import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import '../js/systems/halo-roster-migration.js';
import '../js/systems/copies.js';
import {openStore} from '../server/halo-store.mjs';
const R=globalThis[Symbol.for('halo.roster.migration.v1')], C=globalThis[Symbol.for('halo.copy.economy.v1')];
const catalog=JSON.parse(readFileSync(new URL('../server/halo-roster-v1.json',import.meta.url)));
const rarity=JSON.parse(readFileSync(new URL('../server/pokedex-rarity.json',import.meta.url)));
const groups=Object.groupBy(Object.entries(catalog.legacyMapping),([,target])=>target);
const [target, rows]=Object.entries(groups).find(([,rows])=>rows.length>=7);
const ids=rows.slice(0,7).map(([id])=>id).sort((a,b)=>Number(a)-Number(b));
const rate=id=>[0,15,30,60,120,300][rarity[id]];
function fixture(){
  const s={created:1730000000000,coins:700,owned:{},shiny:{},partner:Number(ids[0]),starter:Number(ids[0]),tickets:12,firstPartner:{ids:[1,4,7,25,133,151]},regionBest:{1:5},koByDex:{1:9},megaStyle:{"115":3},mastery:{}};
  ids.forEach((id,i)=>s.owned[id]={got:i===0?5:1,out:0,used:i===0?4:0,rec:0,at:100+i,from:'fixture'});
  s.shiny[ids[0]]={got:1,out:0,used:0,rec:0,at:109,from:'fixture'};
  s.mastery[ids[0]]={runs:2,ko:3,best:60,evo:1,rib:1};s.mastery[ids[1]]={runs:4,ko:7,best:40,evo:2,rib:2};
  C.migrate(s,id=>rarity[id]);return s;
}
test('all legacy credits conserved, selected variant retained, no repeated refund',()=>{
  const a=fixture(), before=structuredClone(a);
  R.migrate(a,catalog,id=>rarity[id]);
  assert.equal(a.partner,Number(target));assert.equal(C.count(a.owned[target]),1);assert.equal(C.count(a.shiny[target]),1);
  assert.equal(C.stars(a,target),4);assert.equal(a.coins,700+ids.slice(1).reduce((n,id)=>n+rate(id),0));
  assert.deepEqual(a.copyMigration,before.copyMigration);assert.deepEqual(a.firstPartner,before.firstPartner);
  assert.equal(a.tickets,12);assert.deepEqual(a.koByDex,before.koByDex);assert.deepEqual(a.megaStyle,before.megaStyle);
  assert.deepEqual(a.mastery[target],{runs:6,ko:10,best:60,evo:3,rib:2});
  assert.equal(R.validReceipt(a.rosterMigration,a.created,catalog,id=>rarity[id]),true);
  const once=structuredClone(a);R.migrate(a,catalog,id=>rarity[id]);assert.deepEqual(a,once);
  const bad=structuredClone(before);bad.owned[999999]={got:1};const badBefore=structuredClone(bad);
  assert.throws(()=>R.migrate(bad,catalog,id=>rarity[id]));assert.deepEqual(bad,badBefore);
});
test('SQLite exact old canonical backup and one-time receipt fence; stale rollback cannot overwrite',()=>{
  const dir=mkdtempSync(join(tmpdir(),'halo-roster-test-')), path=join(dir,'fixture.sqlite');
  const old=fixture(), raw=JSON.stringify(old);
  try{
    const db=new DatabaseSync(path);db.exec('CREATE TABLE saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL)');
    db.prepare('INSERT INTO saves VALUES (?,?,?,?)').run('synthetic-a',raw,3,123);db.close();
    const store=openStore(path), a=store.read('synthetic-a'), b=store.read('synthetic-a');
    assert.equal(a.rev,4);assert.deepEqual(a,b);assert.equal(a.save.partner,Number(target));
    assert.equal(store.write('synthetic-a',old,a.rev,124),false);store.close();
    const reader=new DatabaseSync(path);assert.equal(reader.prepare('SELECT original FROM halo_roster_backups WHERE account_id=? AND profile=?').get('synthetic-a',old.created).original,raw);
    assert.throws(()=>reader.prepare('UPDATE saves SET save=? WHERE account_id=?').run(raw,'synthetic-a'),/current server/);reader.close();
    const compatible=openStore(path);assert.deepEqual(compatible.read('synthetic-a'),a);compatible.close();
  }finally{rmSync(dir,{recursive:true,force:true});}
});

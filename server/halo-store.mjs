// Minimal halo-specific SQLite adapter. Revision compare-and-swap is atomic;
// no user-supplied identity is used, only verified OAuth-session account IDs.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { MAX_SAVE_BYTES } from './halo-google.mjs';
import '../js/data/armory-economy.js';
import '../js/systems/copies.js';
import '../js/systems/halo-roster-migration.js';
const A=globalThis[Symbol.for('halo.armory.economy.v1')],C=globalThis[Symbol.for('halo.copy.economy.v1')];
const R=globalThis[Symbol.for('halo.roster.migration.v1')];
const catalog=JSON.parse(readFileSync(new URL('./halo-roster-v1.json',import.meta.url),'utf8'));
const rarity=JSON.parse(readFileSync(new URL('./pokedex-rarity.json',import.meta.url),'utf8'));
const rate=d=>rarity[d];
const hasCopies=s=>!!s&&(Object.hasOwn(s,'owned')||Object.hasOwn(s,'shiny')||Object.hasOwn(s,'copyMigration'));
// Preserve the account-wide field when a same-profile pre-0.3.18 client
// writes a freshly revisioned save. Reset/new profile identity is not merged.
const hasProfile=s=>!!s&&['lab','labV','pupg','speciesUpg','armorUpg','armoryMigration'].some(k=>Object.hasOwn(s,k));
const ARMOR_CAPS=Object.fromEntries(A.ids.map(id=>[id,A.by[id].max]));
function preserveArmor(save,previous){
  if(!previous||previous.created!==save.created||!previous.armorUpg)return save;
  const armorUpg={};
  for(const [id,cap] of Object.entries(ARMOR_CAPS)){
    const rank=x=>Math.max(0,Math.min(cap,Math.floor(Number(x)||0)));
    const n=Math.max(rank(previous.armorUpg[id]),rank(save.armorUpg?.[id]));
    if(n)armorUpg[id]=n;
  }
  // Keep the original historical paid ranks as well, even if an older
  // writer omitted that field. Valid existing entries are not rewritten.
  const speciesUpg=save.speciesUpg&&typeof save.speciesUpg==="object"&&!Array.isArray(save.speciesUpg)?structuredClone(save.speciesUpg):{};
  for(const [dex,levels] of Object.entries(previous.speciesUpg||{})){
    if(!/^\d+$/.test(dex)||!levels||typeof levels!=='object')continue;
    const entry=speciesUpg[dex]&&typeof speciesUpg[dex]==='object'?speciesUpg[dex]:(speciesUpg[dex]={});
    for(const id of Object.keys(ARMOR_CAPS))if(Number.isFinite(levels[id])&&levels[id]>0)
      entry[id]=Math.max(Number(entry[id])||0,levels[id]);
  }
  return {...save,armorUpg,speciesUpg};
}
export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  db.exec(`CREATE TABLE IF NOT EXISTS saves(account_id TEXT PRIMARY KEY,save TEXT NOT NULL,rev INTEGER NOT NULL,updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS halo_sessions(session_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL,expires_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS halo_sessions_expiry ON halo_sessions(expires_at);
    CREATE TABLE IF NOT EXISTS halo_armory_receipts(account_id TEXT NOT NULL,profile INTEGER NOT NULL,receipt TEXT NOT NULL,PRIMARY KEY(account_id,profile));
    CREATE TABLE IF NOT EXISTS halo_armory_write_permit(account_id TEXT PRIMARY KEY,rev INTEGER NOT NULL);
    -- Old rollback binaries cannot acquire this transactional permit. They may
    -- read an already migrated save but may not overwrite it or its receipt.
    CREATE TRIGGER IF NOT EXISTS halo_armory_fence BEFORE UPDATE ON saves
      WHEN json_extract(OLD.save,'$.armoryMigration.version')=1
        AND NOT EXISTS(SELECT 1 FROM halo_armory_write_permit WHERE account_id=OLD.account_id AND rev=OLD.rev)
      BEGIN SELECT RAISE(ABORT,'armory upgrade requires current server'); END;
    CREATE TABLE IF NOT EXISTS halo_copy_receipts(account_id TEXT NOT NULL,profile INTEGER NOT NULL,receipt TEXT NOT NULL,PRIMARY KEY(account_id,profile));
    CREATE TABLE IF NOT EXISTS halo_copy_write_permit(account_id TEXT PRIMARY KEY,rev INTEGER NOT NULL);
    CREATE TRIGGER IF NOT EXISTS halo_copy_fence BEFORE UPDATE ON saves
      WHEN json_extract(OLD.save,'$.copyMigration.version')=1
        AND NOT EXISTS(SELECT 1 FROM halo_copy_write_permit WHERE account_id=OLD.account_id AND rev=OLD.rev)
      BEGIN SELECT RAISE(ABORT,'armory upgrade requires current server: armor copy ledger'); END;
    CREATE TABLE IF NOT EXISTS halo_roster_receipts(account_id TEXT NOT NULL,profile INTEGER NOT NULL,receipt TEXT NOT NULL,PRIMARY KEY(account_id,profile));
    CREATE TABLE IF NOT EXISTS halo_roster_backups(account_id TEXT NOT NULL,profile INTEGER NOT NULL,original TEXT NOT NULL,PRIMARY KEY(account_id,profile));
    CREATE TABLE IF NOT EXISTS halo_roster_write_permit(account_id TEXT PRIMARY KEY,rev INTEGER NOT NULL);
    CREATE TRIGGER IF NOT EXISTS halo_roster_fence BEFORE UPDATE ON saves
      WHEN json_extract(OLD.save,'$.rosterMigration.version')=1
      AND NOT EXISTS(SELECT 1 FROM halo_roster_write_permit WHERE account_id=OLD.account_id AND rev=OLD.rev)
      BEGIN SELECT RAISE(ABORT,'roster migration requires current server'); END;`);
  const q=sql=>db.prepare(sql);
  const read=q('SELECT save,rev,updated_at FROM saves WHERE account_id=?');
  const insert=q('INSERT INTO saves VALUES (?, ?, 1, ?) ON CONFLICT(account_id) DO NOTHING');
  const update=q('UPDATE saves SET save=?, rev=rev+1, updated_at=? WHERE account_id=? AND rev=?');
  const permit=q('INSERT INTO halo_armory_write_permit VALUES (?,?)');
  const revoke=q('DELETE FROM halo_armory_write_permit WHERE account_id=?');
  const receipt=q('SELECT receipt FROM halo_armory_receipts WHERE account_id=? AND profile=?');
  const addReceipt=q('INSERT INTO halo_armory_receipts VALUES (?,?,?) ON CONFLICT DO NOTHING');
  function remember(account,save){
    if(!A.validReceipt(save.armoryMigration,save.created))return false;
    const key=A.receiptKey(save.armoryMigration);addReceipt.run(account,save.created,key);
    return receipt.get(account,save.created)?.receipt===key;
  }
  const copyPermit=q('INSERT INTO halo_copy_write_permit VALUES (?,?)'),copyRevoke=q('DELETE FROM halo_copy_write_permit WHERE account_id=?');
  const copyReceipt=q('SELECT receipt FROM halo_copy_receipts WHERE account_id=? AND profile=?');
  const copyAdd=q('INSERT INTO halo_copy_receipts VALUES (?,?,?) ON CONFLICT DO NOTHING');
  function rememberCopies(account,save){
    if(!hasCopies(save))return true;
    if(!C.validReceipt(save.copyMigration,save.created)||!C.monotonic(save,save))return false;
    const key=C.key(save.copyMigration);copyAdd.run(account,save.created,key);
    return copyReceipt.get(account,save.created)?.receipt===key;
  }
  const rosterReceipt=q('SELECT receipt FROM halo_roster_receipts WHERE account_id=? AND profile=?');
  const rosterAdd=q('INSERT INTO halo_roster_receipts VALUES (?,?,?) ON CONFLICT DO NOTHING');
  const rosterBackup=q('INSERT INTO halo_roster_backups VALUES (?,?,?) ON CONFLICT DO NOTHING');
  const rosterOriginal=q('SELECT original FROM halo_roster_backups WHERE account_id=? AND profile=?');
  const rosterPermit=q('INSERT INTO halo_roster_write_permit VALUES (?,?)'),rosterRevoke=q('DELETE FROM halo_roster_write_permit WHERE account_id=?');
  function rememberRoster(account,save){
    if(!hasCopies(save))return true;
    if(!R.validSave(save,catalog,rate))return false;
    const k=R.key(save.rosterMigration);rosterAdd.run(account,save.created,k);
    return rosterReceipt.get(account,save.created)?.receipt===k;
  }
  function updatePermitted(account,serialized,stamp,rev){
    permit.run(account,rev);copyPermit.run(account,rev);rosterPermit.run(account,rev);
    const result=update.run(serialized,stamp,account,rev);
    rosterRevoke.run(account);copyRevoke.run(account);revoke.run(account);return result.changes===1;
  }
  // Read/write are synchronous; SQLite serializes account mutation and the
  // migration's economic receipt, balance and zeroed Lab ranks in one tx.
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE');
    try{const result=fn();db.exec(result===false?'ROLLBACK':'COMMIT');return result;}
    catch(e){db.exec('ROLLBACK');throw e;}
  }
  function migrateRow(account,row){
    if(!row)return row;
    const previous=JSON.parse(row.save);
    const saved=structuredClone(previous);
    if(hasProfile(saved)){
      if(saved.armoryMigration&&(!remember(account,saved)||A.hasLab(saved)))throw Error('armory-receipt-conflict');
      if(!saved.armoryMigration)A.migrate(saved);
      if(!remember(account,saved))throw Error('armory-migration-storage');
    }
    if(hasCopies(saved)){
      if(saved.copyMigration&&!rememberCopies(account,saved))throw Error('copy-receipt-conflict');
      if(!saved.copyMigration){if(copyReceipt.get(account,saved.created))throw Error('copy-receipt-conflict');C.migrate(saved,d=>rarity[d]);}
      if(!rememberCopies(account,saved))throw Error('copy-migration-storage');
    }
    if(hasCopies(saved)){
      if(!saved.rosterMigration){
        if(rosterReceipt.get(account,saved.created))throw Error('roster-receipt-conflict');
        rosterBackup.run(account,saved.created,row.save);
        if(rosterOriginal.get(account,saved.created)?.original!==row.save)throw Error('roster-backup-conflict');
        R.migrate(saved,catalog,rate);
      }
      if(!rememberRoster(account,saved))throw Error('roster-receipt-conflict');
    }
    const serialized=JSON.stringify(saved);
    if(Buffer.byteLength(serialized)>MAX_SAVE_BYTES)throw Error('migration-storage');
    if(serialized===row.save)return row;
    if(!updatePermitted(account,serialized,row.updated_at,row.rev))throw Error('migration-cas');
    return {save:serialized,rev:row.rev+1,updated_at:row.updated_at};
  }
  return {
    read(account) {
      let row=read.get(account);const saved=row?JSON.parse(row.save):null;
      const armorReady=!hasProfile(saved)||saved.armoryMigration&&A.validReceipt(saved.armoryMigration,saved.created)&&!A.hasLab(saved)&&receipt.get(account,saved.created)?.receipt===A.receiptKey(saved.armoryMigration);
      const copyReady=!hasCopies(saved)||saved.copyMigration&&C.monotonic(saved,saved)&&copyReceipt.get(account,saved.created)?.receipt===C.key(saved.copyMigration);
      const rosterReady=!hasCopies(saved)||saved.rosterMigration&&R.validSave(saved,catalog,rate)&&rosterReceipt.get(account,saved.created)?.receipt===R.key(saved.rosterMigration);
      if(!armorReady||!copyReady||!rosterReady)row=transaction(()=>migrateRow(account,read.get(account)));
      return row ? {save:JSON.parse(row.save),rev:row.rev,updatedAt:row.updated_at} : {save:null,rev:0,updatedAt:0};
    },
    write(account,save,expected,now,comparedDigest=null) {
      return transaction(()=>{
        const prior=expected>0?read.get(account):null;
        if(expected>0&&prior?.rev!==expected)return false;
        if(expected===0&&read.get(account))return false;
        const previous=prior?JSON.parse(prior.save):null;
        if(previous&&hasProfile(previous)&&!previous.armoryMigration){
          // The actual old canonical save must be migrated, not the incoming
          // browser's stale copy. Commit that credit on GET and compare anew.
          return false;
        }
        if(previous&&hasCopies(previous)&&(!previous.copyMigration||!previous.rosterMigration))return false;
        if(comparedDigest!==null&&((prior?.rev||0)!==expected||createHash('sha256').update(prior?.save||'null').digest('hex')!==comparedDigest))return false;
        // A previously migrated profile cannot be recreated with another
        // refund; old/no-receipt/changed-receipt/lower-rank copies fail closed.
        let next=structuredClone(save);
        if(previous?.created===save.created&&previous.copyMigration){
          if(!C.monotonic(previous,next))return false;
          if(comparedDigest!==null&&C.hasRefund(previous)&&(next.coins!==previous.coins||JSON.stringify(next.owned)!==JSON.stringify(previous.owned)||JSON.stringify(next.shiny)!==JSON.stringify(previous.shiny)))return false;
        }else if(hasCopies(next)){
          if(copyReceipt.get(account,next.created))return false;
          if(!next.copyMigration)C.migrate(next,d=>rarity[d]);
        }
        if(!rememberCopies(account,next))return false;
        if(hasCopies(next)){
          if(previous?.created===next.created&&previous.rosterMigration){
            if(!R.sameReceipt(previous,next,catalog,rate))return false;
            if(comparedDigest!==null&&R.hasRefund(previous)&&(next.coins!==previous.coins||JSON.stringify(next.owned)!==JSON.stringify(previous.owned)||JSON.stringify(next.shiny)!==JSON.stringify(previous.shiny)))return false;
          }else{
            if(rosterReceipt.get(account,next.created))return false;
            if(!next.rosterMigration){
              const original=JSON.stringify(next);rosterBackup.run(account,next.created,original);
              if(rosterOriginal.get(account,next.created)?.original!==original)return false;
              R.migrate(next,catalog,rate);
            }
          }
          if(!rememberRoster(account,next))return false;
        }
        if(!hasProfile(next)&&!hasProfile(previous)){
          const serialized=JSON.stringify(next);if(Buffer.byteLength(serialized)>MAX_SAVE_BYTES)return false;
          return expected===0?insert.run(account,serialized,now).changes===1:updatePermitted(account,serialized,now,expected);
        }
        if(previous?.created===save.created&&previous.armoryMigration){
          if(!A.sameReceipt(previous,next)||A.hasLab(next))return false;
          if(previous.armoryMigration.refund>0&&!A.nondecreasing(previous,next))return false;
          if(comparedDigest!==null&&previous.armoryMigration.refund>0&&(next.coins!==previous.coins||A.ids.some(id=>A.level(A.accountLevels(next),id)!==A.level(A.accountLevels(previous),id))))return false;
          if(comparedDigest===null)next=preserveArmor(next,previous);
        }else{
          if(receipt.get(account,next.created))return false;
          if(!next.armoryMigration)next=A.migrate(next);
        }
        if(!remember(account,next)||A.hasLab(next))return false;
        const serialized=JSON.stringify(next);
        if(Buffer.byteLength(serialized)>MAX_SAVE_BYTES)return false;
        return expected===0?insert.run(account,serialized,now).changes===1:updatePermitted(account,serialized,now,expected);
      });
    },
    createSession(hash,account,expires,now) {
      q('DELETE FROM halo_sessions WHERE expires_at<=?').run(now);
      q('INSERT INTO halo_sessions VALUES (?, ?, ?)').run(hash,account,expires);
    },
    sessionMatches(hash,account,now) { return !!q('SELECT 1 FROM halo_sessions WHERE session_hash=? AND account_id=? AND expires_at>?').get(hash,account,now); },
    dropSession(hash) { q('DELETE FROM halo_sessions WHERE session_hash=?').run(hash); },
    close() { db.close(); }
  };
}

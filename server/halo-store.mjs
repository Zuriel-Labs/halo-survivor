// Minimal halo-specific SQLite adapter. Revision compare-and-swap is atomic;
// no user-supplied identity is used, only verified OAuth-session account IDs.
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { MAX_SAVE_BYTES } from './halo-google.mjs';
// Preserve the account-wide field when a same-profile pre-0.3.18 client
// writes a freshly revisioned save. Reset/new profile identity is not merged.
const ARMOR_CAPS={hp:10,atk:10,spd:8,cd:8,def:8,regen:5,magnet:6,xp:8,coins:8,crit:10};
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
    CREATE INDEX IF NOT EXISTS halo_sessions_expiry ON halo_sessions(expires_at);`);
  const q=sql=>db.prepare(sql);
  const read=q('SELECT save,rev,updated_at FROM saves WHERE account_id=?');
  const insert=q('INSERT INTO saves VALUES (?, ?, 1, ?) ON CONFLICT(account_id) DO NOTHING');
  const update=q('UPDATE saves SET save=?, rev=rev+1, updated_at=? WHERE account_id=? AND rev=?');
  return {
    read(account) { const row=read.get(account); return row ? {save:JSON.parse(row.save),rev:row.rev,updatedAt:row.updated_at} : {save:null,rev:0,updatedAt:0}; },
    write(account,save,expected,now,comparedDigest=null) {
      const prior=expected>0?read.get(account):null;
      // Ordinary writes retain existing monotonic paid armor compatibility. Only an
      // expressly compared exact replacement may bypass that compatibility merge;
      // bind it to the exact current bytes and existing atomic revision CAS.
      if(comparedDigest!==null){
        if((prior?.rev||0)!==expected||createHash('sha256').update(prior?.save||'null').digest('hex')!==comparedDigest)return false;
      }
      const next=comparedDigest===null&&prior?.rev===expected?preserveArmor(save,JSON.parse(prior.save)):save;
      const serialized=JSON.stringify(next);
      if(Buffer.byteLength(serialized)>MAX_SAVE_BYTES)return false; // Keep the existing saved-data cap after compatibility merge.
      const result=expected===0?insert.run(account,serialized,now):update.run(serialized,now,account,expected);
      return result.changes===1;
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

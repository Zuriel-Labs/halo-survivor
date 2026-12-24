// Minimal halo-specific SQLite adapter. Revision compare-and-swap is atomic;
// no user-supplied identity is used, only verified OAuth-session account IDs.
import { DatabaseSync } from 'node:sqlite';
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
    write(account,save,expected,now) {
      const result=expected===0?insert.run(account,JSON.stringify(save),now):update.run(JSON.stringify(save),now,account,expected);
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

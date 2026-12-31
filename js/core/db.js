/* Persistence gateway for browser-local or optional Firebase saves. Other modules use G.DB only. Cloud sessions use Authentication and Firestore saves keyed by uid, plus a local offline copy merged on synchronization. Local sessions use ps.accounts, ps.save.<key> and ps.session in localStorage. Guest sessions keep an unsaved in-memory state. Cloud account features remain gated by configuration. */
G.DB = (() => {
  const K_ACC = 'ps.accounts', K_SES = 'ps.session', K_SAVE = 'ps.save.';
  const K_CLOUD = 'ps.cloud.', K_MIGRATED = 'ps.migrated.';
  const VERSION = 3;
  const START_COINS = 500;
  const SDK = 'https://www.gstatic.com/firebasejs/13.0.0/';
  const NAME_DOMAIN = 'players.poketide.invalid';   // Domain used only for synthetic account email addresses.

  let mode = 'local';       // 'cloud' | 'local'
  let localReason = '';     // Reason cloud storage is unavailable: file, config or error.
  let user = null;          // Display name.
  let key = null;           // Lowercase local account key or Firebase uid.
  let guest = false;
  let save = null;
  let storageOk = true;

  // A batch-only lock never changes ordinary account/session binding on admission failure.
  const WRITER_LOCK = 'poketide:canonical-save-writer:v1';
  let writer = 'starting', leaseGeneration = 0, releaseLease = null, acquiring = null;
  let bindingToken = Object.freeze({}), expectedRaw = null, strictBlocked = false;
  const guards = new WeakMap();
  const canonical = k => typeof k === 'string' && /^(ps\.save\.|ps\.cloud\.)/.test(k);
  const raw = k => k ? localStorage.getItem(k) : null;
  function invalidateBinding() { bindingToken = Object.freeze({}); }
  function internalGuard(target) {
    try { return { generation: leaseGeneration, binding: bindingToken, target, stored: raw(target), memory: save && JSON.stringify(save) }; }
    catch (e) { return null; }
  }
  function guardValid(g, memory = true) {
    try { return !!g && g.binding === bindingToken &&
      raw(g.target) === g.stored && (!memory || (save && JSON.stringify(save)) === g.memory); }
    catch (e) { return false; }
  }
  function snapshotGuard() {
    const token = Object.freeze({}), rec = internalGuard(saveKey() || K_SAVE + 'halo-pristine-local');
    if (!rec) return false;
    guards.set(token, rec); return token;
  }
  // replaceLocal always publishes the local copy, even from a cloud session; its guard must target that key.
  function localGuard() {
    const token = Object.freeze({}), rec = internalGuard(localCopyKey());
    if (!rec) return false;
    guards.set(token, rec); return token;
  }
  function validSnapshot(token) { return guardValid(guards.get(token)); }
  function sameSession(token) { const g = guards.get(token); return !!g && g.binding === bindingToken; }
  function releaseWriter() {
    ++leaseGeneration; writer = 'busy';
    const release = releaseLease; releaseLease = null;
    if (release) release();
  }
  function acquireWriter() {
    if (writer === 'owned') return Promise.resolve(true);
    if (acquiring) return acquiring;
    if (!navigator.locks || typeof navigator.locks.request !== 'function') {
      writer = 'unsupported'; return Promise.resolve(false);
    }
    const generation = ++leaseGeneration;
    acquiring = new Promise(resolve => {
      let decided = false;
      const finish = value => { if (!decided) { decided = true; clearTimeout(timer); resolve(value); } };
      // A delayed grant is never allowed to outlive this bounded decision.
      const timer = setTimeout(() => {
        if (generation === leaseGeneration) { ++leaseGeneration; writer = 'error'; }
        finish(false);
      }, 1500);
      try {
        Promise.resolve(navigator.locks.request(WRITER_LOCK, { ifAvailable: true }, async lock => {
          if (generation !== leaseGeneration || decided) { finish(false); return; }
          if (!lock) { writer = 'busy'; finish(false); return; }
          writer = 'owned';
          let release;
          const heldLease = new Promise(r => { release = r; });
          releaseLease = release;
          finish(true);
          await heldLease;
          if (generation === leaseGeneration) { writer = 'busy'; releaseLease = null; }
        })).catch(() => {
          if (generation === leaseGeneration) { writer = 'error'; ++leaseGeneration; }
          finish(false);
        });
      } catch (e) { writer = 'error'; finish(false); }
    }).finally(() => { acquiring = null; });
    return acquiring;
  }
  // Batch finally releases its own lease; pagehide never disables ordinary save hooks.
  addEventListener('pagehide', () => { setTimeout(releaseWriter, 0); });
  function loadedState() {
    invalidateBinding(); strictBlocked = false;
    try { expectedRaw = raw(saveKey()); } catch (e) { strictBlocked = true; }
  }
  function strictReason(bulk = false) {
    if (bulk && writer !== 'owned') return writer === 'busy' ? 'busy' : writer === 'error' ? 'storage' : 'unsupported';
    if (!save) return 'unsupported';
    if (G.Cloud?.pcWriteBlocked) return 'busy';
    if (bulk && (guest || mode !== 'local' || !navigator.locks?.request)) return 'unsupported';
    if (guest) return null;
    findHeld();
    if (strictBlocked || foreign || foreignWrite() || heldCopy()) return 'other-tab';
    try { if (raw(saveKey()) !== expectedRaw) return 'other-tab'; }
    catch (e) { return 'storage'; }
    return null;
  }

  // Safe local storage.

  function read(k) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; }
    catch (e) { storageOk = false; return null; }
  }
  const rosterOn=()=>!!G.RosterMigration&&!!G.HaloRosterData;
  const rosterRate=d=>G.DEX_BY[d]?.rarity;
  function rosterValid(s){return !!s&&rosterOn()&&G.RosterMigration.validSave(s,G.HaloRosterData,rosterRate);}
  function rosterTransition(current,next){
    if(!rosterOn()||!current||!next||current.created!==next.created||!current.copyMigration)return true;
    const R=G.RosterMigration;
    if(current.rosterMigration)return R.sameReceipt(current,next,G.HaloRosterData,rosterRate)&&G.CopyEconomy.monotonic(current,next);
    if(!next.rosterMigration)return false;
    try{const exact=R.migrate(clone(current),G.HaloRosterData,rosterRate);return R.sameReceipt(exact,next,G.HaloRosterData,rosterRate)&&sameCopyEconomy(exact,next);}catch{return false;}
  }
  function migrationCompatible(current,next) {
    const A=G.ArmoryEconomy;
    if(!current||!next||current.created!==next.created||!current.armoryMigration)return true;
    return A.sameReceipt(current,next)&&!A.hasLab(next)&&A.nondecreasing(current,next)&&(!current.copyMigration||(rosterOn()?rosterTransition(current,next):G.CopyEconomy.monotonic(current,next)));
  }
  function comparedMigrationCompatible(current,next) {
    if(!current||!next||current.created!==next.created||!current.armoryMigration)return true;
    const A=G.ArmoryEconomy;
    if(current.rosterMigration&&(!rosterTransition(current,next)||G.RosterMigration.hasRefund(current)&&!sameCopyEconomy(current,next)))return false;
    return A.sameReceipt(current,next)&&!A.hasLab(next)&&
      (current.armoryMigration.refund===0||samePaidEconomy(current,next))&&(!current.copyMigration||G.CopyEconomy.monotonic(current,next)&&(!G.CopyEconomy.hasRefund(current)||sameCopyEconomy(current,next)));
  }
  // A small per-profile journal is written first. If the canonical save write fails,
  // the planned entry is not authoritative; a later load reconciles against the
  // captured old bytes. Rollback clients cannot silently erase the migration.
  const armoryJournal=(k,profile)=>'halo.armory.v1.journal.'+k+'.'+profile;
  const economyCopy=s=>s?Object.fromEntries(['created','updated','coins','armorUpg','speciesUpg','lab','labV','labRefund','armoryMigration'].filter(k=>Object.hasOwn(s,k)).map(k=>[k,s[k]])):null;
  const sameCopyEconomy=(x,y)=>x.coins===y.coins&&sameProgress(x.owned,y.owned)&&sameProgress(x.shiny,y.shiny);
  const sameEconomy=(x,y)=>sameProgress(economyCopy(x),economyCopy(y));
  const samePaidEconomy=(x,y)=>x.coins===y.coins&&G.ArmoryEconomy.ids.every(id=>G.ArmoryEconomy.level(G.ArmoryEconomy.accountLevels(x),id)===G.ArmoryEconomy.level(G.ArmoryEconomy.accountLevels(y),id));
  // Separate ownership: an older client may legitimately replace the original
  // armory journal. It must never erase the duplicate conversion checkpoint.
  // Preserve the entire save (including consumed reward inputs), not a splice
  // of a new wallet with old tickets, claims or collection counters.
  const copyJournal=(k,profile)=>'halo.copy.v1.journal.'+k+'.'+profile;
  function readCopyJournal(k,profile) {
    const raw=localStorage.getItem(copyJournal(k,profile));
    if(raw===null)return null;
    let j;
    try{j=JSON.parse(raw);}catch{}
    const valid=s=>s&&s.created===profile&&G.CopyEconomy.validReceipt(s.copyMigration,profile)&&
      G.CopyEconomy.monotonic(s,s)&&!G.ArmoryEconomy.hasLab(s)&&Number.isSafeInteger(s.coins)&&s.coins>=0;
    if(!j||j.version!==1||j.profile!==profile||typeof j.pending!=='boolean'||!valid(j.after)||
      (j.pending&&j.before!==null&&(!j.before||j.before.created!==profile||
      (j.before.copyMigration&&!valid(j.before)))))throw Error('copy-migration-storage');
    return j;
  }
  function preserveConflict(key,stored) {
    const content=JSON.stringify(stored);
    if(localStorage.getItem(key)!==content)localStorage.setItem(key,content);
  }
  const rosterJournal=(k,profile)=>'halo.roster.v1.journal.'+k+'.'+profile;
  const rosterBackup=(k,profile)=>'halo.roster.v1.backup.'+k+'.'+profile;
  function readRosterJournal(k,profile){
    const raw=localStorage.getItem(rosterJournal(k,profile));if(raw===null)return null;
    let j;try{j=JSON.parse(raw);}catch{}
    if(!j||j.version!==1||j.profile!==profile||typeof j.pending!=='boolean'||!rosterValid(j.after)||
      (j.pending&&j.before!==null&&(!j.before||j.before.created!==profile||(j.before.rosterMigration&&!rosterValid(j.before)))))throw Error('roster-migration-storage');
    return j;
  }
  function protectedCopy(k,stored) {
    if(!stored||!canonical(k))return stored;
    if(rosterOn()){
      const j=readRosterJournal(k,stored.created);
      if(j){
        if(sameProgress(stored,j.after)||j.pending&&sameProgress(stored,j.before))return stored;
        const recovered=j.pending?j.before:j.after;if(!recovered)throw Error('roster-migration-storage');
        preserveConflict(rosterJournal(k,stored.created)+'.conflict',stored);
        return {...clone(recovered),updated:stored.updated};
      }
      if(stored.rosterMigration)throw Error('roster-migration-storage');
    }
    const copy=readCopyJournal(k,stored.created);
    if(copy){
      if(sameProgress(stored,copy.after)||copy.pending&&sameProgress(stored,copy.before))return stored;
      // A pending write cannot prove that its after-image was committed. The
      // precise before-image is authoritative unless canonical bytes match after.
      const recovered=copy.pending?copy.before:copy.after;
      if(!recovered)throw Error('copy-migration-storage');
      preserveConflict(copyJournal(k,stored.created)+'.conflict',stored);
      if(!G.ArmoryEconomy.sameReceipt(recovered,stored))
        preserveConflict(armoryJournal(k,stored.created)+'.conflict',stored);
      // Canonical metadata still belongs to the observed on-disk writer;
      // keeping that stamp lets normal CAS commit the repaired substantive
      // bytes instead of treating recovery as a second competing tab.
      return {...clone(recovered),updated:stored.updated};
    }
    // A current-format save should already own an independent journal. An
    // interrupted first installation can legitimately start from old bytes,
    // never from an unjournaled migrated receipt.
    if(stored.copyMigration)throw Error('copy-migration-storage');
    const j=read(armoryJournal(k,stored.created));
    if(!j||j.profile!==stored.created||!j.after?.armoryMigration)return stored;
    const A=G.ArmoryEconomy;
    if(j.pending&&sameEconomy(stored,j.before))return stored;
    if(j.pending&&sameEconomy(stored,j.after))return stored;
    // A failed canonical write cannot authorize a newer economic state.
    const recovered=j.pending?j.last:j.after;
    if(!recovered?.armoryMigration)return stored;
    if(A.sameReceipt(recovered,stored)&&migrationCompatible(recovered,stored)&&!A.hasLab(stored))return stored;
    // Preserve the rollback/stale copy; return the last exact migrated economic
    // snapshot rather than guessing how to combine its wallet with old ranks.
    const backup=armoryJournal(k,stored.created)+'.conflict';
    try {
      const content=JSON.stringify(stored);
      if(localStorage.getItem(backup)!==content)localStorage.setItem(backup,content);
      const repaired={...stored,coins:recovered.coins,armorUpg:recovered.armorUpg,
        armoryMigration:recovered.armoryMigration,lab:{},labV:recovered.labV,labRefund:recovered.labRefund};
      return repaired;
    }catch{throw Error('armory-migration-storage');}
  }
  function write(k, v, serverAuthority=false) {
    try {
    // The stored save carries "base", the stamp this tab had seen before the write (D-216). It is not part of the save in
    // memory (migrate drops it), so it is never uploaded; another tab uses it to tell whether the write built on its own.
    const ownCanonical=canonical(k)&&v?.armoryMigration;
    const before=ownCanonical?read(k):null;
    const prior=ownCanonical?protectedCopy(k,before):null;
    if(ownCanonical&&!serverAuthority){
      // The signed-in server preserves ordinary paid ranks for zero-refund
      // profiles; retain that existing synchronization path. Refunded wallets
      // and local-only profiles never admit an economic downgrade here.
      const legacyRankReconcile=G.HaloAccount?.signedIn&&k.includes('halo-pristine-account-')&&prior?.armoryMigration?.refund===0&&G.ArmoryEconomy.sameReceipt(prior,v)&&!G.ArmoryEconomy.hasLab(v)&&(!prior.copyMigration||G.CopyEconomy.monotonic(prior,v));
      if(!migrationCompatible(prior,v)&&!legacyRankReconcile)return false;
      if(rosterOn()&&prior?.created===v.created&&!rosterTransition(prior,v))return false;
    }
    if(ownCanonical){
      if(rosterOn()){
        if(!rosterValid(v))return false;
        if(prior?.created===v.created&&!prior.rosterMigration){
          const backup=rosterBackup(k,v.created),original=JSON.stringify(before);
          const old=localStorage.getItem(backup);
          if(old!==null&&old!==original)return false;
          if(old===null)localStorage.setItem(backup,original);
        }
        localStorage.setItem(rosterJournal(k,v.created),JSON.stringify({version:1,profile:v.created,before:prior?.created===v.created?prior:null,after:v,pending:true}));
      }
      const oldJournal=read(armoryJournal(k,v.created));
      const beforeSafe=oldJournal?.profile===v.created&&oldJournal.after&& !oldJournal.pending ? oldJournal.after:before;
      const planned={profile:v.created,before:economyCopy(before),after:economyCopy(v),pending:true};
      // Keep the last committed snapshot even if the new canonical write fails.
      if(beforeSafe)planned.last=economyCopy(beforeSafe);
      localStorage.setItem(armoryJournal(k,v.created),JSON.stringify(planned));
      if(v.copyMigration){
        const j={version:1,profile:v.created,before:prior?.created===v.created?prior:null,after:v,pending:true};
        localStorage.setItem(copyJournal(k,v.created),JSON.stringify(j));
      }
    }
    const s = JSON.stringify(k === saveKey() && v && typeof v === 'object' ? { ...v, base: seen } : v);
    // This tab's own stored write is never "another tab". The stamp moves only once the write is stored: after a refused
    // write the stored copy still carries the old stamp, and the next commit must not take it for another tab's.
    const own = k === saveKey();
    const finish=()=>{
      if(ownCanonical){
        if(v.copyMigration)localStorage.setItem(copyJournal(k,v.created),JSON.stringify({version:1,profile:v.created,after:v,pending:false}));
        if(rosterOn())localStorage.setItem(rosterJournal(k,v.created),JSON.stringify({version:1,profile:v.created,after:v,pending:false}));
        try{localStorage.setItem(armoryJournal(k,v.created),JSON.stringify({profile:v.created,after:economyCopy(v),pending:false}));}catch{}
      }
      if(own){seen=v&&v.updated;expectedRaw=s;}
      return true;
    };
    try {localStorage.setItem(k,s);return finish();}
    catch (e) {
      // If browser storage is full, discard expendable ranking caches and retry.
      // Do not silently lose the current local save
      // and later restore an older cloud copy.
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && /^ps\.rk\.c\./.test(key)) localStorage.removeItem(key);
        }
        localStorage.setItem(k,s);return finish();
      } catch (e2) { storageOk = false; return false; }
    }
    } catch (e) { storageOk = false; return false; }
  }
  function remove(k) {
    try { localStorage.removeItem(k); return true; } catch (e) { return false; }
  }

  // Other tabs of this browser (1.15a). Every tab keeps the save in memory and writes it back on commit, so a tab
  // holding an older copy would silently overwrite what another tab saved (and upload it with the shared cloud rev).
  // A tab remembers the stamp of the copy it last read or wrote; when the stored copy carries another stamp, another
  // tab wrote it. Such a tab writes nothing shared until G.Cloud settles it (js/core/cloud.js tabCheck): in the menu it
  // reloads the stored copy, after a run the player chooses. Meanwhile commits go to K_TAB, so nothing is lost.
  // A held copy stays unsettled until the player answers; a tab closed before that is asked again at the next load.
  const K_TAB = 'pt.backup.tab', TAB_ID = Math.random().toString(36).slice(2, 10);
  let seen = null, foreign = false, held = [], wrote = null;   // wrote: the stamp of this tab's last commit write.
  const foreignHooks = [];
  const localCopyKey = () => K_SAVE + (key && key.startsWith('halo-pristine-account-') ? key : 'halo-pristine-local');
  const saveKey = () => (guest || !key ? null : mode === 'cloud' ? K_CLOUD + uid : K_SAVE + key);
  function tabSlots() {
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k === K_TAB || k.startsWith(K_TAB + '.')) out.push(k); } }
    catch (e) { /* Ignored. */ }
    return out;
  }
  const open = b => !!b && !!b.tab && !b.settled;
  /* This tab's slot: K_TAB, unless it holds another tab's unsettled copy, which is never overwritten. */
  function ownSlot() {
    const mine = tabSlots().find(k => { const b = read(k); return !k.startsWith(K_TAB + '.choice.') && b && b.tab === TAB_ID; });
    if (mine) return mine;
    return open(read(K_TAB)) ? K_TAB + '.' + TAB_ID : K_TAB;
  }
  function holdCopy(settled) {
    const rec = { at: save.updated, key: saveKey(), tab: TAB_ID, save };
    if (settled) rec.settled = Date.now();
    return write(ownSlot(), rec);
  }
  // Compare full substantive saves, not field insertion order, root timestamps or storage base.
  const sameProgress = (a, b) => {
    if (!a || !b) return a === b;
    const equal = (x, y) => {
      if (x === y) return true;
      if (!x || !y || typeof x !== 'object' || typeof y !== 'object' || Array.isArray(x) !== Array.isArray(y)) return false;
      const keys = Object.keys(x);
      return keys.length === Object.keys(y).length && keys.every(k => Object.hasOwn(y, k) && equal(x[k], y[k]));
    };
    const { updated: au, base: ab, ...ap } = a, { updated: bu, base: bb, ...bp } = b;
    return equal(ap, bp);
  };
  const clone = v => JSON.parse(JSON.stringify(v));
  // Stamp-only writes from another tab are not a new competing copy. Keep exact-byte guards
  // strict for every real edit; only advance this tab's stored baseline if substantive bytes agree.
  function refreshStampOnly() {
    const k = saveKey();
    if (!k || !save || expectedRaw === null || foreign || strictBlocked) return;
    try {
      const current = raw(k);
      if (current === expectedRaw || current === null) return;
      const prior = JSON.parse(expectedRaw), next = JSON.parse(current);
      if (!sameProgress(prior, next)) return;
      expectedRaw = current; seen = next.updated;
      if (sameProgress(save, next)) save.updated = next.updated;
    } catch (e) { /* An unreadable baseline is never relaxed. */ }
  }
  /* At load: unsettled copies another tab held for this save, with progress the loaded one lacks. The stamps do not
     say which is newer: every load writes the save again, so an unanswered copy would look older after one reload. */
  function findHeld() {
    const k = saveKey();
    held = [];
    if (!k || !save) return;
    for (const slot of tabSlots()) {
      const b = read(slot);
      if (!open(b) || b.key !== k || b.tab === TAB_ID || !b.save || !b.save.partner) continue;
      if (sameProgress(b.save, save)) continue;
      if (held.some(x => sameCopy(x.save, b.save))) continue;   // One copy, one dialog.
      held.push({ slot, at: b.at, save: b.save });
    }
    held.sort((x, y) => y.at - x.at);
  }
  function heldCopy() {
    while (held.length) {
      const b = read(held[0].slot);
      if (open(b) && b.key === saveKey()) return b;
      held.shift();
    }
    return null;
  }
  /* The player answered for a held copy: use it (this save is replaced) or keep the loaded one. The copy is kept, marked settled. */
  function settleHeld(use) {
    const b = heldCopy();
    if (!b) return false;
    const slot = held[0].slot;
    if (use) {
      const guard = internalGuard(saveKey());
      let candidate;
      try {
        if(!comparedMigrationCompatible(save,b.save)||!backupTabChoice(save))return false;
        candidate = migrate(JSON.parse(JSON.stringify(b.save)), b.save.name || user);
        candidate.updated = Math.max(Date.now(), (save.updated || 0) + 1, ((read(saveKey()) || {}).updated || 0) + 1);
      } catch (e) { return false; }
      if (!guardValid(guard) || !write(saveKey(), candidate, true)) return false;
      for (const x of Object.keys(save)) if (!(x in candidate)) delete save[x];
      Object.assign(save, candidate); user = save.name; wrote = save.updated;
      foreign = false; loadedState();
      // Metadata failure leaves recoverable bytes; canonical equality suppresses replay after reload.
      write(slot, { ...b, settled: Date.now() });
      settleLike(b.save, slot); findHeld();
      for (const fn of commitHooks) { try { fn(true); } catch (e) { /* Durable adoption remains authoritative. */ } }
      return true;
    }
    if (!write(slot, { ...b, settled: Date.now() })) return false;
    held.shift(); settleLike(b.save, slot);
    return true;
  }
  /* The same copy: the same stamp, or the same progress (a tab that held its copy again after the event copy was kept). */
  const sameCopy = (a, b) => sameProgress(a, b);
  /* Settle the other open slots that hold the same copy, so one copy is never offered twice. */
  function settleLike(copy, except) {
    for (const k of tabSlots()) {
      const b = read(k);
      if (k !== except && open(b) && b.key === saveKey() && b.save && sameCopy(b.save, copy)) write(k, { ...b, settled: Date.now() });
    }
  }
  function foreignWrite() {
    const k = saveKey();
    if (!k || seen === null || !save) return false;
    refreshStampOnly();
    const s = read(k);
    try { return !!s && (s.updated !== seen || (raw(k) !== expectedRaw && !sameProgress(s, save))); }
    catch (e) { return true; }
  }
  function markForeign() {
    if (foreign) return;
    foreign = true;
    for (const fn of foreignHooks) { try { fn(); } catch (e) { /* Ignored. */ } }
  }
  /* A busy tab can write over another tab's save without seeing it (its stored copy is read from a stale cache and its own
     write wins). The storage event still carries the copy that was replaced: keep it in a slot of its own and offer it. */
  /* Slots of copies kept from events do not pile up: the newest answered one stays, older answered ones go. Open ones
     and slots of other kinds are never removed. */
  function pruneEvSlots() {
    const done = tabSlots().filter(k => k.startsWith(K_TAB + '.ev')).map(k => ({ k, b: read(k) })).filter(x => x.b && !open(x.b));
    done.sort((x, y) => (y.b.settled || 0) - (x.b.settled || 0));
    for (const x of done.slice(1)) remove(x.k);
  }
  function keepReplaced(e) {
    if (!e.newValue || !save) return;
    let nv; try { nv = JSON.parse(e.newValue); } catch (x) { return; }
    const s = read(e.key);
    if (!nv || typeof nv.updated !== 'number' || nv.updated === seen || !s || s.updated !== seen) return;   // The stored copy is not ours: foreignWrite covers it.
    if (sameProgress(nv, s)) return;
    const slot = K_TAB + '.ev' + nv.updated;
    if (read(slot)) return;   // One slot per copy.
    pruneEvSlots();
    delete nv.base;
    write(slot, { at: nv.updated, key: e.key, tab: 'ev:' + nv.updated, save: nv });
    findHeld();
    for (const fn of foreignHooks) { try { fn(); } catch (x) { /* Ignored. */ } }
  }
  addEventListener('storage', e => {
    if (!e.key || e.key !== saveKey()) return;
    // F1: a stamp alone does not identify a copy (another tab can store different progress under the stamp this tab saw, e.g. a cloud copy it adopted). Different bytes than this tab
    // wrote or loaded, holding different progress than this tab's save, are another tab's write as well.
    refreshStampOnly();
    let other = false;
    try { const s = read(e.key); other = !!s && !!save && raw(e.key) !== expectedRaw && !sameProgress(s, save); } catch (x) { other = false; }
    if (foreignWrite() || other) markForeign();
    else keepReplaced(e);
  });
  /* Replace the in-memory save with the copy another tab stored (the same object, so live references stay valid). */
  function reloadStored(heldBack) {
    const k = saveKey();let s;
    try{s=k&&protectedCopy(k,read(k));}catch{return false;}
    if (!s || !save) { foreign = false; return false; }
    if (heldBack) { if (!holdCopy(true)) return false; settleLike(save); }   // The player chose the other tab's copy: this one is kept aside, settled.
    const fresh = migrate(s, s.name || user);
    for (const x of Object.keys(save)) if (!(x in fresh)) delete save[x];
    Object.assign(save, fresh);
    user = save.name; seen = save.updated; foreign = false; loadedState();
    return true;
  }
  /* Keep this tab's copy: it replaces the stored one and uploads as usual. */
  function keepThisTab() {
    if (!save) return false;
    const guard = internalGuard(saveKey());
    let candidate;
    try { candidate = JSON.parse(JSON.stringify(save)); }
    catch (e) { return false; }
    candidate.updated = Math.max(Date.now(), (save.updated || 0) + 1, ((read(saveKey()) || {}).updated || 0) + 1);
    if (!guardValid(guard) || !write(saveKey(), candidate)) return false;
    Object.assign(save, candidate); wrote = save.updated; foreign = false; loadedState();
    const slot = tabSlots().find(x => { const b = read(x); return open(b) && b.tab === TAB_ID; });
    if (slot) write(slot, { ...read(slot), settled: Date.now() });
    settleLike(save); findHeld();
    for (const fn of commitHooks) { try { fn(true); } catch (e) { /* Durable choice remains authoritative. */ } }
    return true;
  }

  // Existing paid ranks are consequential when a player explicitly replaces progress.
  // The normal server write still protects these ranks; exact conflict CAS is separately
  // confirmed and always keeps the losing copy in its account-scoped backup.
  function hasHigherArmorRanks(kept, lost) {
    if (!lost) return false;
    const higher=(low,high)=>Object.entries(high||{}).some(([k,v])=>Number(v)>Number(low?.[k]||0));
    return higher(kept?.armorUpg,lost.armorUpg) ||
      Object.entries(lost.speciesUpg||{}).some(([dex,ranks])=>higher(kept?.speciesUpg?.[dex],ranks));
  }
  // Halo tab resolution: the dialog owns immutable compared copies. Only this specific
  // confirmation may tolerate metadata drift; all ordinary exact-byte guards stay strict.
  const tabChoices = new WeakMap();
  let choiceSerial = 0, pendingTabSettlement = null;
  const decisionKey = () => K_TAB + '.decision.' + encodeURIComponent(saveKey() || '');
  function tabComparison(kind) {
    if (!saveKey() || !save) return null;
    try {
      const durable = read(saveKey());
      if (!durable) return null;
      let slot = null, record = null;
      if (kind === 'held') {
        findHeld(); record = heldCopy(); slot = held[0]?.slot;
        if (!record || !slot) return null;
      }
      const token = Object.freeze({});
      const r = { binding: bindingToken, key: saveKey(), memory: clone(save), durable: clone(durable),
        kind, slot, record: record && clone(record) };
      tabChoices.set(token, r);
      return { token, other: clone(kind === 'held' ? save : durable), mine: clone(kind === 'held' ? record.save : save) };
    } catch (e) { return null; }
  }
  // Permanent account/browser-scoped recovery record, never re-used as an unsettled tab slot.
  function backupTabChoice(copy) {
    if (!copy || !saveKey()) return false;
    const existing = tabSlots().find(k => {
      if (!k.startsWith(K_TAB + '.choice.')) return false;
      const b = read(k);
      return b && b.key === saveKey() && b.save && sameProgress(b.save, copy);
    });
    if (existing) return true;
    const at = Date.now();
    return write(K_TAB + '.choice.' + TAB_ID + '.' + at + '.' + (++choiceSerial),
      { at, key: saveKey(), tab: TAB_ID, save: clone(copy), settled: at });
  }
  const tabChoiceMatches = r => {
    if (!r || bindingToken !== r.binding || saveKey() !== r.key || !sameProgress(save, r.memory) ||
        !sameProgress(read(r.key), r.durable)) return false;
    if (r.kind === 'held') {
      const b = read(r.slot);
      if (!open(b) || b.key !== r.key || b.tab !== r.record.tab || !sameProgress(b.save, r.record.save)) return false;
    }
    return true;
  };
  function settleMatchingCopies(copy) {
    let ok = true;
    for (const k of tabSlots()) {
      const b = read(k);
      if (open(b) && b.key === saveKey() && b.save && sameProgress(b.save, copy))
        if (!write(k, { ...b, settled: Date.now() })) ok = false;
    }
    return ok;
  }
  function finishTabSettlement(chosen, rejected, picked = chosen) {
    const settledPicked = settleMatchingCopies(picked), settledRejected = settleMatchingCopies(rejected);
    findHeld();
    // Receipt is only published AFTER a durable successful decision, never inferred
    // from a backup alone. A stale peer with exactly the same losing content can
    // recognize this pair, but a third substantive copy cannot match it.
    return settledPicked && settledRejected &&
      write(decisionKey(), { key: saveKey(), chosen: clone(chosen), rejected: clone(rejected), settled: Date.now() });
  }
  function retryTabSettlement() {
    const p = pendingTabSettlement;
    if (!p || p.binding !== bindingToken || p.key !== saveKey() ||
        !sameProgress(save, p.chosen) || !sameProgress(read(p.key), p.chosen))
      return { ok: false, reason: 'changed' };
    if (!finishTabSettlement(p.chosen, p.rejected, p.picked)) return { ok: false, reason: 'storage', applied: true };
    pendingTabSettlement = null;
    return { ok: true, chosen: clone(save), rejected: clone(p.rejected) };
  }
  function priorTabChoice(cmp) {
    if (!cmp || !sameSessionForTab(cmp.token)) return false;
    const d = read(decisionKey());
    return !!d && d.key === saveKey() && !!d.settled && sameProgress(d.chosen, cmp.other) &&
      sameProgress(d.rejected, cmp.mine) && tabSlots().some(k=>{
        if(!k.startsWith(K_TAB + '.choice.'))return false;
        const b=read(k);return !!b&&b.key===d.key&&sameProgress(b.save,d.rejected);
      });
  }
  function sameSessionForTab(token) {
    const r = tabChoices.get(token);
    return !!r && r.binding === bindingToken && r.key === saveKey();
  }
  function applyTabComparison(token, which) {
    const r = tabChoices.get(token);
    if (!r || bindingToken !== r.binding || saveKey() !== r.key) return { ok: false, reason: 'identity' };
    if (!['other', 'this'].includes(which) || !tabChoiceMatches(r)) return { ok: false, reason: 'changed' };
    const other = r.kind === 'held' ? r.memory : r.durable;
    const mine = r.kind === 'held' ? r.record.save : r.memory;
    const picked = which === 'other' ? other : mine, rejected = which === 'other' ? mine : other;
    // Keep every losing substantive copy before any canonical write; cannot acknowledge a
    // replacement whose backup failed. Legacy held copies remain present as well.
    if (!backupTabChoice(rejected)) return { ok: false, reason: 'storage' };
    if (!tabChoiceMatches(r)) return { ok: false, reason: 'changed' };
    const guard = internalGuard(r.key);
    let candidate;
    try {
      // Do not approve the stale on-disk bytes of an older rollback writer as
      // a normal compared copy; they already have an exact conflict backup.
      if(r.kind!=='held'&&which==='other'&&!sameProgress(r.durable,protectedCopy(r.key,r.durable)))return {ok:false,reason:'changed'};
      if(!comparedMigrationCompatible(save,picked))return {ok:false,reason:"changed"};
      candidate = migrate(clone(picked), picked.name || user);
      if (!sameProgress(candidate, picked)) {
        // Migrations are permitted only for older held data; the exact original is backed up.
        if (!backupTabChoice(picked)) return { ok: false, reason: 'storage' };
      }
      candidate.updated = Math.max(Date.now(), (save.updated || 0) + 1, ((read(r.key) || {}).updated || 0) + 1);
    } catch (e) { return { ok: false, reason: 'storage' }; }
    if (!guardValid(guard) || !tabChoiceMatches(r)) return { ok: false, reason: 'changed' };
    if (!write(r.key, candidate, true)) return { ok: false, reason: 'storage' };
    // The selected copy is now durable; if metadata writes fail we preserve the recovery
    // copies and report an error instead of silently retrying the entire write.
    for (const x of Object.keys(save)) if (!(x in candidate)) delete save[x];
    Object.assign(save, candidate); user = save.name; wrote = save.updated;
    foreign = false; loadedState();
    if (!finishTabSettlement(save, rejected, picked)) {
      pendingTabSettlement = { binding: bindingToken, key: saveKey(), chosen: clone(save), rejected: clone(rejected), picked: clone(picked) };
      return { ok: false, reason: 'storage', applied: true };
    }
    pendingTabSettlement = null;
    return { ok: true, chosen: clone(save), rejected: clone(rejected) };
  }
  // Cloud conflict after a tab decision is also an explicit overwrite, never a merge.
  // Same binding and exact durable selected snapshot are checked immediately before writing.
  function adoptHaloComparison(token, expected, chosen) {
    if (!sameSession(token) || !save || !sameProgress(save, expected) ||
        !sameProgress(read(saveKey()), expected) || foreign || heldCopy()) return { ok: false, reason: 'changed' };
    if (!backupTabChoice(save)) return { ok: false, reason: 'storage' };
    const guard = internalGuard(saveKey());
    let candidate;
    try { candidate = migrate(clone(chosen), chosen.name || user); }
    catch (e) { return { ok: false, reason: 'storage' }; }
    if (!guardValid(guard) || !sameSession(token) || !sameProgress(save, expected) ||
        !sameProgress(read(saveKey()), expected) || foreign || heldCopy()) return { ok: false, reason: 'changed' };
    if (!write(saveKey(), candidate, true)) return { ok: false, reason: 'storage' };
    for (const x of Object.keys(save)) if (!(x in candidate)) delete save[x];
    Object.assign(save, candidate); user = save.name; wrote = save.updated; foreign = false; loadedState(); findHeld();
    return { ok: true, chosen: clone(save) };
  }

  // Save state.

  function newSave(name) {
    return {
      v: VERSION,
      name,
      created: Date.now(),
      updated: Date.now(),    // Last modification timestamp used for merging.
      coins: START_COINS,
      owned: {},              // dex -> { at, from: 'starter'|'gacha'|'wild' }
      shiny: {},              // dex -> { at, from }: owned shiny variants.
      fav: {},                // dex -> { on, at }: PC favorites, including off tombstones.
      partner: null,          // Selected partner dex ID.
      partnerShiny: false,    // Use the owned shiny form when selected.
      megaStyle: {},          // formKey -> 'normal'|'shiny': the Mega version chosen in the collection window.
      starter: null,          // Partner dex ID originally offered by the personality selection.
      personality: null,      // { trait, scores }
      upgrades: {},           // Legacy account upgrades; upgrades now belong to individual species.
      pupg: {},               // dex -> { id -> level }: 1.0 per-species upgrades, kept as stored; 1.1 moved them into the Lab.
      armorUpg: {},           // Global paid armor stat levels; legacy records below remain unchanged.
      speciesUpg: {},         // dex -> { id -> level }: 1.15 species upgrades bought with stardust (data/species-upgrades.js).
      pstart2: {},            // Species-specific second starting moves (Lab Repertoire); '' is an explicit random choice.
      tickets: { t1: 0, t10: 0 },   // Single and ten-pull gacha tickets.
      pity: {},               // Banner generation mapped to pulls since the last five-star result.
      fresh: {},              // 1.15b: banner generation mapped to pulls since the last new species (G.Gacha.FRESH_PITY).
      legends: {},            // dex -> date: legendary rift victories.
      arenas: {},             // Arena type mapped to its completion timestamp.
      itemsFound: {},         // id -> date: discovered held items.
      evoMoves: {},           // id -> date: moves evolved at least once.
      ach: {},                // id -> date: earned achievements.
      missions: {},           // Daily and weekly missions; see systems/progress.js.
      profile: { favs: [], title: '' },   // Public profile: three favorites and a title.
      stats: { runs: 0, bestTime: 0, bestLevel: 0, totalKills: 0, pulls: 0, coinsEarned: 0, shinies: 0,
               bossesTotal: 0, riftWins: 0, evolutions: 0, missionsDone: 0, groupRuns: 0, bestGroupTime: 0,
               ballsOpened: 0, burned: 0, slowed: 0, minis: 0, lastDustDay: 0 },
      // 1.1: account Lab levels (G.Eco), unlocked items, Archive and knockouts by species.
      lab: {},
      itemsUnlocked: {},
      archive: [],
      koByDex: {},
      regionBest: {},
      research: {},
      researchKo: {}
    };
  }

  /* Fill fields missing from older save formats. */
  function migrate(s, name) {
    if(s?.partner===2001||s?.starter===2001){
      s.partner=s.starter=4;s.owned=s.owned||{};s.owned[4]||={at:s.created||Date.now(),from:'starter'};
    }
    const base = newSave(name || s.name);
    // T039: remember a copy that carried no profile at all, so merge keeps the other copy's favorites, title and Mega slots.
    // The copy carries profileUnset (persisted, so it survives plain() and storage) = {favs, title, megas}: each
    // field stays unset until a merge takes a real value or the player edits that field (an editor clears only its own
    // field, so an intentional clear of one field stays a decision and the other fields still come from the other copy).
    if (s && s.profile == null) s.profileUnset = { favs: true, title: true, megas: true };
    delete s.base;   // Only stored copies carry it (see write).
    for (const k in base) if (s[k] == null) s[k] = base[k];
    for (const k in base.stats) if (s.stats[k] == null) s.stats[k] = base.stats[k];
    // Version1 to2: migrate the single Kanto pity counter to banner-specific counters.
    if (typeof s.pity === 'number') s.pity = { 1: s.pity };
    // Version2 to3: transfer account upgrades to the partner selected at migration.
    if (!s.pupgDone) {
      if (s.partner && Object.values(s.upgrades || {}).some(v => v > 0)) {
        s.pupg[s.partner] = Object.assign({}, s.upgrades);
      }
      s.pupgDone = true;
    }
    s.tickets = Object.assign({ t1: 0, t10: 0 }, s.tickets);
    // 1.1: one account Lab; per-species upgrades become the highest level, the rest is refunded as stardust.
    if (G.Eco) G.Eco.migrate(s);
    if (s.eggs) G.Eggs?.ensure(s);
    if(rosterOn()){
      const allowed=s.rosterMigration?new Set(G.HaloRosterData.profiles.map(p=>String(p.id))):new Set(Object.keys(G.HaloRosterData.legacyMapping));
      for(const k of ['owned','shiny'])for(const d of Object.keys(s[k]||{}))
        if(!allowed.has(d))throw Error('unknown-roster-legacy-id');
    }
    sanitize(s);
    G.ArmoryEconomy.migrate(s);
    G.CopyEconomy.migrate(s,d=>G.DEX_BY[d]?.rarity);
    if(rosterOn())G.RosterMigration.migrate(s,G.HaloRosterData,rosterRate);
    s.v = VERSION;
    return s;
  }

  /* Sanitize editable browser saves: reject negative or invalid numbers, excessive upgrade levels and unknown species. Client normalization does not replace server authorization. */
  function sanitize(s) {
    G.Regions.ensure(s);
    const n = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
    s.coins = n(s.coins);
    s.tickets.t1 = n(s.tickets.t1);
    s.tickets.t10 = n(s.tickets.t10);
    for (const coll of ['owned', 'shiny']) for (const e of Object.values(s[coll] || {})) {
      if (e && typeof e === 'object' && e.rec != null) e.rec = Number.isSafeInteger(e.rec) && e.rec >= 0 ? e.rec : 0;
    }
    s.fav = G.Copies.mergeFav({}, s.fav && typeof s.fav === 'object' && !Array.isArray(s.fav) ? s.fav : {});
    if (G.DEX_BY) for (const d of Object.keys(s.fav)) if (!G.DEX_BY[d]) delete s.fav[d];
    if (G.DEX_BY) for (const coll of ['owned', 'shiny']) {
      for (const d of Object.keys(s[coll] || {})) if (!G.DEX_BY[d]) delete s[coll][d];
    }
    // Move bindings contain four valid, distinct move IDs or null.
    if (s.pbind && typeof s.pbind === 'object') {
      for (const d of Object.keys(s.pbind)) {
        const l = Array.isArray(s.pbind[d]) ? s.pbind[d].slice(0, 4) : [];
        const seen = new Set();
        s.pbind[d] = [0, 1, 2, 3].map(i => {
          const id = l[i];
          if (typeof id !== 'string' || (G.Moves && !G.Moves.BY_ID[id]) || seen.has(id)) return null;
          seen.add(id); return id;
        });
      }
    } else s.pbind = {};
    // Veto lists contain at most three distinct valid moves.
    if (s.pban && typeof s.pban === 'object') {
      for (const d of Object.keys(s.pban)) {
        const l = Array.isArray(s.pban[d]) ? s.pban[d] : [];
        s.pban[d] = [...new Set(l.filter(id => typeof id === 'string' && (!G.Moves || G.Moves.BY_ID[id])))].slice(0, 3);
      }
    } else s.pban = {};
    if (G.Upgrades && s.lab && typeof s.lab === 'object') for (const id of Object.keys(s.lab)) {
      if (!G.Upgrades.BY[id]) delete s.lab[id];
      else s.lab[id] = Math.min(G.Upgrades.BY[id].max, n(s.lab[id]));
    }
    if (!Array.isArray(s.archive)) s.archive = [];
    if (G.Items) s.archive = s.archive.filter(id => G.Items.BY[id]).slice(0, 2);
    if (!s.itemsUnlocked || typeof s.itemsUnlocked !== 'object') s.itemsUnlocked = {};
    if (!s.koByDex || typeof s.koByDex !== 'object') s.koByDex = {};
    if (!s.regionBest || typeof s.regionBest !== 'object') s.regionBest = {};
    if (G.Research) G.Research.sanitize(s);
    if (!s.researchKo || typeof s.researchKo !== 'object') s.researchKo = {};
    if (G.Upgrades) for (const d of Object.keys(s.pupg || {})) {
      const u = s.pupg[d];
      if (!u || typeof u !== 'object') { delete s.pupg[d]; continue; }
      for (const id of Object.keys(u)) {
        if (!G.Upgrades.BY[id]) delete u[id];
        else u[id] = Math.min(G.Upgrades.BY[id].max, n(u[id]));
      }
    }
    // 1.15 species upgrades start empty for everyone (1.0 pupg levels are not applied); edited levels above the
    // maximum are clamped without a refund, unknown species and ids are dropped.
    if (!s.speciesUpg || typeof s.speciesUpg !== 'object' || Array.isArray(s.speciesUpg)) s.speciesUpg = {};
    if (G.SpeciesUpgrades) for (const d of Object.keys(s.speciesUpg)) {
      const u = s.speciesUpg[d];
      if (!u || typeof u !== 'object' || (G.DEX_BY && !G.DEX_BY[d])) { delete s.speciesUpg[d]; continue; }
      for (const id of Object.keys(u)) {
        if (!G.ArmoryEconomy.statIds.includes(id)) delete u[id];
        else u[id] = Math.min(G.SpeciesUpgrades.BY[id].max, n(u[id]));
      }
    }
    if(G.SpeciesUpgrades)G.SpeciesUpgrades.ensureAccount(s);
    if (G.cleanStart2) G.cleanStart2(s);
    // The saved Mega version is a choice, not an entitlement: keep only a known form key and version, and the run
    // reads the shiny right from the Limited receipts (js/systems/mega.js), never from this map.
    if (!s.megaStyle || typeof s.megaStyle !== 'object' || Array.isArray(s.megaStyle)) s.megaStyle = {};
    for (const key of Object.keys(s.megaStyle)) {
      if (!/^\d{1,4}\/f\/\d{4}$/.test(key) || (s.megaStyle[key] !== 'normal' && s.megaStyle[key] !== 'shiny')) delete s.megaStyle[key];
    }
  }

  /* Idempotently merge two versions of a save. Union owned/shiny collections, take maximum upgrade and statistic values, and use the newer version's currencies, partner and pity state (fresh counters included). */
  function merge(a, b) {
    if (!a) return b;
    if (!b) return a;
    if(a.created===b.created&&(a.armoryMigration||b.armoryMigration)&&(!G.ArmoryEconomy.sameReceipt(a,b)||
      G.ArmoryEconomy.hasLab(a)||G.ArmoryEconomy.hasLab(b)||
      (a.armoryMigration?.refund>0&&!samePaidEconomy(a,b))))throw Error('armory-migration-save-conflict');
    // Distinct duplicate ledgers cannot be unioned independently of the
    // wallet: preserve both copies for explicit authoritative reconciliation.
    if(a.created===b.created&&(a.copyMigration||b.copyMigration)&&
       (!G.CopyEconomy.sameReceipt(a,b)||!sameProgress(a.owned,b.owned)||!sameProgress(a.shiny,b.shiny)))throw Error('armor-copy-save-conflict');
    const newer = (a.updated || 0) >= (b.updated || 0) ? a : b;
    const older = newer === a ? b : a;
    const receiptIds = s => Array.isArray(s.campaignGifts) ? s.campaignGifts.filter(id => Number.isSafeInteger(id) && id > 0) : [];
    // A receipt union could mark an old payload delivered without its reward (including a recycled-copy refund).
    // Stop this automatic merge; retain both full copies for explicit reconciliation.
    if (receiptIds(older).some(id => !receiptIds(newer).includes(id))) throw new Error('campaign-gift-save-conflict');
    if ((receiptIds(older).length || receiptIds(newer).length) && ['owned', 'shiny', 'coins', 'tickets'].some(k => JSON.stringify(older[k]) !== JSON.stringify(newer[k]))) throw new Error('campaign-gift-save-conflict');
    const r = JSON.parse(JSON.stringify(newer));
    G.IvEv?.merge(r, older);
    // Legacy clients omit target; keep the last known selection without merging dry counters.
    // Explicit null entries in a newer selection map preserve removal and reset decisions.
    if (!Object.prototype.hasOwnProperty.call(newer, 'target') && older.target) r.target = JSON.parse(JSON.stringify(older.target));
    r.fav = G.Copies.mergeFav(a.fav, b.fav);
    // T039: a copy written by a client that does not know profile.megas (the profile showcase Mega slots) keeps the
    // slots of the other copy; a newer copy that has the field, even empty, decides.
    // A newer copy with no profile at all (filled only by migrate) keeps the whole profile of the other copy.
    // Per field: a field counts as unset while profileUnset names it (true = all) and its value is still the filled
    // default (a client that does not know the marker may edit it). Unset fields take the other copy's set value.
    const badProfile = x => !x.profile || typeof x.profile !== 'object' || Array.isArray(x.profile);
    const isDefaultField = (p, f) => f === 'megas' ? !Object.prototype.hasOwnProperty.call(p, 'megas') : f === 'favs' ? Array.isArray(p.favs) && !p.favs.length : !p.title;
    const unsetField = (x, f) => badProfile(x) || ((x.profileUnset === true || !!(x.profileUnset && x.profileUnset[f])) && isDefaultField(x.profile, f));
    const stillUnset = {};
    for (const f of ['favs', 'title', 'megas']) {
      const nu = unsetField(newer, f), ou = unsetField(older, f);
      if (nu && ou) { stillUnset[f] = true; continue; }
      if (!nu || badProfile(older) || !Object.prototype.hasOwnProperty.call(older.profile, f)) continue;
      if (badProfile(r)) r.profile = { favs: [], title: '' };
      r.profile[f] = JSON.parse(JSON.stringify(older.profile[f]));
    }
    if (Object.keys(stillUnset).length) r.profileUnset = stillUnset; else delete r.profileUnset;
    const hasMegas = x => !!x && !!x.profile && typeof x.profile === 'object' && Object.prototype.hasOwnProperty.call(x.profile, 'megas');
    if (hasMegas(older) && Array.isArray(older.profile.megas) && !hasMegas(newer)) {
      if (!r.profile || typeof r.profile !== 'object' || Array.isArray(r.profile)) r.profile = { favs: [], title: '' };
      r.profile.megas = JSON.parse(JSON.stringify(older.profile.megas));
    }
    for (const coll of ['owned', 'shiny']) {
      r[coll] = r[coll] || {};
      for (const k in older[coll] || {}) {
        if (!r[coll][k] || (older[coll][k].at || 0) < (r[coll][k].at || 0)) r[coll][k] = older[coll][k];
        r[coll][k] = G.Copies.mergeEntry(r[coll][k], (a[coll] || {})[k], (b[coll] || {})[k]);
      }
    }
    for (const k in older.upgrades || {}) r.upgrades[k] = Math.max(r.upgrades[k] || 0, older.upgrades[k]);
    r.pupg = r.pupg || {};
    for (const d in older.pupg || {}) {
      const mine = r.pupg[d] = r.pupg[d] || {};
      for (const k in older.pupg[d]) mine[k] = Math.max(mine[k] || 0, older.pupg[d][k]);
    }
    r.pupgDone = r.pupgDone || older.pupgDone;
    r.speciesUpg = r.speciesUpg || {};
    for (const d in older.speciesUpg || {}) {
      const mine = r.speciesUpg[d] = r.speciesUpg[d] || {};
      for (const k in older.speciesUpg[d]) mine[k] = Math.max(mine[k] || 0, older.speciesUpg[d][k]);
    }
    if(G.SpeciesUpgrades){
      const aLevels=G.SpeciesUpgrades.accountLevels(a),bLevels=G.SpeciesUpgrades.accountLevels(b);
      r.armorUpg={};
      for(const u of G.SpeciesUpgrades.LIST){const n=Math.max(aLevels[u.id]||0,bLevels[u.id]||0);if(n)r.armorUpg[u.id]=n;}
    }
    r.pstart2 = Object.assign({}, older.pstart2 || {}, r.pstart2 || {});
    // An older second move must not survive next to a different newer first move (re-checked after the merge).
    if (G.cleanStart2) G.cleanStart2(r);
    // 1.1: Lab levels, unlocks, knockouts and region records take the larger value; the Lab migration
    // refund follows the migrated copy when only the older one was migrated.
    r.lab = r.lab || {};
    if(!r.armoryMigration)for (const k in older.lab || {}) r.lab[k] = Math.max(r.lab[k] || 0, older.lab[k]);
    if (!newer.labV && older.labV) { r.labV = older.labV; r.coins = (r.coins || 0) + (older.labRefund || 0); r.labRefund = older.labRefund; }
    for (const coll of ['koByDex', 'regionBest', 'researchKo']) {
      r[coll] = r[coll] || {};
      for (const k in older[coll] || {}) r[coll][k] = Math.max(r[coll][k] || 0, older[coll][k] || 0);
    }
    r.itemsUnlocked = Object.assign({}, older.itemsUnlocked || {}, r.itemsUnlocked || {});
    if (G.Research) r.research = G.Research.merge(older.research, r.research);
    // Union earned legends, arenas, items and achievements so progress is never lost.
    for (const coll of ['legends', 'arenas', 'itemsFound', 'evoMoves', 'ach', 'megaForms']) {
      r[coll] = r[coll] || {};
      for (const k in older[coll] || {}) if (!r[coll][k]) r[coll][k] = older[coll][k];
    }
    // Preserve appended daily rows and same-mission claim state across old/new clients.
    const mo = older.missions || {}, mr = r.missions = r.missions || {};
    for (const [per, list] of [['day', 'daily'], ['week', 'weekly']]) {
      if (mr[per] !== mo[per] || !mr[list] || !mo[list]) continue;
      if (list === 'daily') {
        mr.rerolled = !!(mr.rerolled || mo.rerolled);
        for (const m of mo.daily.slice(mr.daily.length)) {
          if (mr.daily.length >= G.MissionDefs.DAILY_COUNT) break;
          if (!mr.daily.some(row => row.id === m.id)) mr.daily.push(JSON.parse(JSON.stringify(m)));
        }
      }
      mr[list].forEach(m => {
        const o = mo[list].find(row => row.id === m.id && row.goal === m.goal && row.param === m.param);
        if (!o) return;
        m.prog = Math.max(m.prog || 0, o.prog || 0);
        m.claimed = m.claimed || o.claimed;
        m.told = m.told || o.told;
      });
    }
    if (G.Mastery) G.Mastery.merge(r, older);          // 1.6: species mastery, every field by maximum.
    // Limited Mega: merge the field by fields, never take one copy wholesale. Another tab, another device or an
    // older client that never wrote it would otherwise erase the lifetime counter, the unused choices and the
    // stone, and the same pulls would then pay a second time.
    if (G.Limited) { const limited = G.Limited.merge(older.limitedMega, r.limitedMega); if (limited) r.limitedMega = limited; }
    // Mega A2 stones and levels (js/systems/mega-region.js): union of receipts; nothing is written when neither copy has them.
    if (G.MegaRegion) G.MegaRegion.mergeInto(r, older);
    // The newer copy's Mega version choices win; a form only the older copy names keeps its choice.
    const styleMap = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    r.megaStyle = { ...styleMap(older.megaStyle), ...styleMap(r.megaStyle) };
    // Preserve additive server-issued Fusion fields when either copy already carries them.
    if (a.created === b.created && (r.scForms || older.scForms || r.scClaims || older.scClaims || r.scStyle || older.scStyle)) {
      r.scForms = { ...styleMap(r.scForms), ...styleMap(older.scForms) };
      r.scClaims = { ...styleMap(r.scClaims), ...styleMap(older.scClaims) };
      r.scStyle = { ...styleMap(older.scStyle), ...styleMap(r.scStyle) };
    }
    for (const k in older.stats || {}) r.stats[k] = Math.max(r.stats[k] || 0, older.stats[k] || 0);
    if (r.starter == null) r.starter = older.starter;
    if (r.personality == null) r.personality = older.personality;
    if (r.partner == null || !r.owned[r.partner]) { r.partner = older.partner; r.partnerShiny = older.partnerShiny; }
    r.created = Math.min(a.created || Date.now(), b.created || Date.now());
    r.updated = Math.max(a.updated || 0, b.updated || 0);
    return r;
  }

  /* Replace save contents while preserving the object referenced by other modules. */
  // Copy state without replacing nested upgrade or collection objects.
  // Open screens retain references to these objects; replacing them
  // previously charged a purchase against a stale object after upload
  // and lost the purchased upgrade.
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  function assignDeep(dst, src) {
    for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k];
    for (const k in src) {
      if (isObj(src[k]) && isObj(dst[k])) assignDeep(dst[k], src[k]);
      else dst[k] = src[k];
    }
  }
  function applyInPlace(s) { assignDeep(save, s); }

  const VALID = /^[A-Za-z0-9_\u00f1\u00d1\u00e1\u00e9\u00ed\u00f3\u00fa\u00c1\u00c9\u00cd\u00d3\u00da]{3,16}$/;

  // =====================================================================
  // Local storage mode.
  // =====================================================================

  async function hash(pass, salt) {
    const text = salt + ':' + pass;
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    return 'f' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }

  function randomSalt() {
    const a = new Uint8Array(12);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < a.length; i++) a[i] = Math.random() * 256;
    return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function loadLocal(k, name) {
    const s = protectedCopy(K_SAVE+k,read(K_SAVE + k));
    return s ? migrate(s, name) : migrate(newSave(name),name);
  }

  function beginLocal(k, name) {
    key = k; user = name; guest = false;
    save = loadLocal(k, name); seen = save.updated; foreign = false;
    findHeld(); loadedState();
    write(K_SES, k);
  }

  async function registerLocal(name, pass) {
    const accs = read(K_ACC) || {};
    const k = name.toLowerCase();
    if (accs[k]) return { ok: false, error: G.L("account.81f7e10397") };
    const expected = internalGuard(K_SAVE + k);
    if (!expected || expected.stored !== null) return { ok: false, error: G.L('gift.unavailable') };
    const salt = randomSalt();
    accs[k] = { name, salt, hash: await hash(pass, salt), created: Date.now() };
    if (!guardValid(expected)) return { ok: false, error: G.L('gift.unavailable') };
    const candidate = migrate(newSave(name),name);
    if (!write(K_SAVE + k, candidate)) return { ok: false, error: G.L('gift.unavailable') };
    if (!write(K_ACC, accs)) return { ok: false, error: G.L("account.04c69353be") };
    beginLocal(k, name);
    return { ok: true, isNew: true };
  }

  async function loginLocal(name, pass) {
    const accs = read(K_ACC) || {};
    const acc = accs[name.toLowerCase()];
    if (!acc || acc.hash !== await hash(pass || '', acc.salt)) {
      return { ok: false, error: G.L("account.85b465b159") };
    }
    beginLocal(name.toLowerCase(), acc.name);
    return { ok: true, isNew: !save.partner };
  }

  function restoreLocal() {
    const k = read(K_SES);
    if (!k) return false;
    const accs = read(K_ACC) || {};
    if (!accs[k]) { remove(K_SES); return false; }
    beginLocal(k, accs[k].name);
    return true;
  }

  /* Restore an older local account save when its name and password match. */
  async function legacySave(name, pass) {
    const k = (name || '').toLowerCase();
    const acc = (read(K_ACC) || {})[k];
    if (!acc || read(K_MIGRATED + k)) return null;
    if (acc.hash !== await hash(pass || '', acc.salt)) return null;
    const s = read(K_SAVE + k);
    return s ? { key: k, save: migrate(s, acc.name) } : null;
  }

  // =====================================================================
  // Cloud storage mode.
  // =====================================================================

  let auth = null, fs = null, rtdb = null, uid = null, unlisten = null;
  let pushT = 0, retryT = 0, pending = false, pushing = null, lastPush = 0;
  // Limit routine cloud uploads to reduce write volume; earlier settings used 30-minute intervals.
  // More frequent periodic writes created substantial unnecessary traffic.
  // Currency operations use a separate delay, while local writes remain immediate.
  // Merge with the cloud on login and flush pending changes when leaving the tab.
  // Earlier pull and purchase uploads used a three-minute delay
  // rather than repeated 30-second writes.
  // Browser progress is still saved immediately and flushed on tab exit.
  // Routine upload interval was extended to two hours in October2026
  // to avoid excessive writes from frequent sessions.
  // Closing the page always flushes; hiding it checks the longer interval.
  // Important progress includes pulls, purchases, newly owned forms and rewards.
  // Upload important changes immediately and at run end
  // At most once every 30 minutes.
  // so switching devices does not present an older cloud copy
  // as if newly earned progress had disappeared.
  const PUSH_GAP = 2 * 3600 * 1000, PUSH_GAP_URGENT = 15 * 1000, PUSH_GAP_RUN = 30 * 60 * 1000, HIDE_GAP = 30 * 60 * 1000;
  let syncState = 'local';           // 'ok' | 'syncing' | 'pending' | 'offline' | 'local'
  const listeners = new Set();

  function setSync(s) { syncState = s; listeners.forEach(fn => { try { fn(s); } catch (e) { /* Ignored. */ } }); }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = src; el.async = true;
      el.onload = res; el.onerror = () => rej(new Error(G.L('account.loadError', src)));
      document.head.appendChild(el);
    });
  }

  async function initCloud() {
    const cfg = G.FIREBASE_CONFIG;
    if (!/^https?:$/.test(location.protocol)) { localReason = 'file'; return false; }
    if (!cfg || !cfg.apiKey || !cfg.projectId) { localReason = 'config'; return false; }
    await loadScript(SDK + 'firebase-app-compat.js');
    await loadScript(SDK + 'firebase-auth-compat.js');
    await loadScript(SDK + 'firebase-firestore-compat.js');
    // Realtime storage supports online presence, invitations and rooms.
    if (cfg.databaseURL) await loadScript(SDK + 'firebase-database-compat.js');
    firebase.initializeApp(cfg);
    auth = firebase.auth();
    fs = firebase.firestore();
    // Some networks or antivirus software block realtime updates.
    // Firebase tries another invitation transport if needed.
    try { fs.settings({ experimentalAutoDetectLongPolling: true }); } catch (e) { /* Already present. */ }
    rtdb = cfg.databaseURL ? firebase.database() : null;
    // Test configuration may enable a local Firebase emulator.
    if (cfg.emulator) {
      auth.useEmulator('http://127.0.0.1:9099');
      fs.useEmulator('127.0.0.1', 8080);
      if (rtdb) rtdb.useEmulator('127.0.0.1', 9000);
    }
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    auth.languageCode = 'es';
    addEventListener('online', () => { if (pending) pushNow(); });
    // Flush when leaving the tab, but rate-limit repeated visibility changes
    // so frequent app switching does not upload every run unnecessarily.
    // Earlier visibility handling caused uploads roughly every nine minutes.
    // Progress awaiting upload remains in browser storage.
    // Upload on the next sign-in.
    const hideFlush = () => { if (pending && Date.now() - lastPush > HIDE_GAP) pushNow(); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hideFlush(); });
    // Closing or reloading the page always attempts to flush pending changes.
    addEventListener('pagehide', () => { if (pending) pushNow(); });
    return true;
  }

  /* Encode account names as unique, valid synthetic email addresses for Firebase. */
  function nameToEmail(name) {
    const hex = [...new TextEncoder().encode(name.trim().toLowerCase())].map(b => b.toString(16).padStart(2, '0')).join('');
    return hex + '@' + NAME_DOMAIN;
  }

  function displayNameOf(u) {
    const n = ((u && u.displayName) || G.L("account.63deca910c")).trim().split(/\s+/)[0].replace(/[^A-Za-z0-9_\u00f1\u00d1\u00e1\u00e9\u00ed\u00f3\u00fa\u00c1\u00c9\u00cd\u00d3\u00da]/g, '');
    return (n || G.L("account.63deca910c")).slice(0, 16);
  }

  const docRef = () => fs.collection('saves').doc(uid);
  const plain = s => JSON.parse(JSON.stringify(s));      // Firestore does not accept undefined.

  /* Open the cloud save after authenticating a user. */
  async function openCloud(u, opts = {}) {
    const nextUid = u.uid, target = K_CLOUD + nextUid;
    const opening = internalGuard(target);
    // Opening an ordinary cloud session is independent of bulk lock availability.
    if (G.Signups) G.Signups.report(u);          // Monthly account-creation limit; see net/signups.js.
    const cached = read(target);
    let remote = null, online = true;
    try {
      const snap = await fs.collection('saves').doc(nextUid).get();
      remote = snap.exists ? snap.data().save : null;
    } catch (e) {
      if (!cached) throw e;                // Offline with no local copy leaves no save to restore.
      online = false;
    }
    if (!guardValid(opening)) throw new Error('save-state-changed');
    let s = merge(cached && migrate(cached), remote && migrate(remote));
    if (!s) s = migrate(newSave(opts.name || displayNameOf(u)));
    if (opts.legacy) {
      s = merge(s, opts.legacy.save);
      // Migration metadata is published only after canonical persistence below.
    }
    const candidate = migrate(s, s.name);
    if (!write(target, candidate)) throw new Error('save-storage-failed');
    uid = nextUid; save = candidate;
    if (opts.legacy) write(K_MIGRATED + opts.legacy.key, uid);
    key = uid; user = save.name; guest = false;
    seen = save.updated; foreign = false;
    findHeld();
    loadedState();
    // Upload only when local progress contains changes absent from the cloud.
    // Do not block menu display on that upload.
    // Waiting for a slow Firebase upload previously delayed entry by up to nine seconds.
    // Comparing complete serialized saves previously caused uploads on nearly every login.
    // Only a newer local copy needs synchronization.
    const same = remote && !opts.legacy && (!cached || (cached.updated || 0) <= (remote.updated || 0));
    lastPush = Date.now();       // The first purchase or ticket uses the normal upload delay.
    if (!online) { pending = true; setSync('offline'); scheduleRetry(); }
    else if (same) setSync('ok');
    else pushNow();
  }

  /* Do not subscribe to every save-document update. Merge across devices on login and during upload transactions instead. */
  function stopListening() { if (unlisten) { unlisten(); unlisten = null; } }

  /* Preserve server-side ranking bans while merging saves. Rate-limit repeated uploads; all pending progress remains in browser storage. */
  const K_OK = 'ps.cloudok.', MIN_GAP = 65000;
  const sinceOk = () => Date.now() - (+read(K_OK + uid) || 0);

  /* Upload in a transaction that merges the latest cloud save. */
  function pushNow() {
    if (mode !== 'cloud' || guest || !save || !uid) return Promise.resolve();
    if (strictBlocked || foreign || foreignWrite()) return Promise.resolve(false);
    const uploadGuard = internalGuard(saveKey()), uploadUid = uid;
    // Queue another upload after an active one if progress changes during it.
    if (pushing) { pending = true; return pushing.then(() => (pending ? pushNow() : undefined)); }
    clearTimeout(pushT); pushT = 0; pushDue = 0;
    if (navigator.onLine === false) {
      pending = true; setSync('offline'); scheduleRetry();
      return Promise.resolve();
    }
    if (sinceOk() < MIN_GAP) {
      pending = true; setSync('pending');
      schedulePush(MIN_GAP - sinceOk() + 500);
      return Promise.resolve();
    }
    pending = false;
    lastPush = Date.now();
    setSync('syncing');
    let merged = null;
    const tr = fs.runTransaction(async tx => {
      const ref = docRef();
      const snap = await tx.get(ref);
      const remote = snap.exists ? migrate(snap.data().save) : null;
      merged = remote ? merge(plain(save), remote) : plain(save);
      const doc = { save: merged, updatedAt: firebase.firestore.FieldValue.serverTimestamp(), v: VERSION };
      if (snap.exists && snap.data().ban === true) doc.ban = true;
      if (!guardValid(uploadGuard) || uid !== uploadUid) throw new Error('save-state-changed');
      tx.set(ref, doc);
    });
    // Limit stalled Firestore requests to twelve seconds after connectivity loss.
    const timeout = new Promise((_, rej) => setTimeout(() => rej({ code: 'unavailable' }), 12000));
    let failed = false;
    pushing = Promise.race([tr, timeout]).then(() => {
      if (!guardValid(uploadGuard) || uid !== uploadUid) throw new Error('save-state-changed');
      fails = 0;
      write(K_OK + uid, Date.now());
      // Merge with current progress instead of overwriting local changes.
      // Do not lose partner changes or purchases made during upload.
      if (merged && save) { const candidate = merge(plain(save), merged); if (!write(K_CLOUD + uid, candidate)) throw new Error('save-storage-failed'); applyInPlace(candidate); }
      setSync(pending ? 'pending' : 'ok');
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }).catch(e => {
      console.warn('[DB] synchronization failed:', e.code || e.message);
      pending = true; failed = true;
      setSync(navigator.onLine === false || e.code === 'unavailable' ? 'offline' : 'pending');
      scheduleRetry();
    }).finally(() => {
      pushing = null;
      // Failed uploads already schedule retries with backoff.
      if (!failed && pending && syncState === 'pending') schedulePush(Math.max(1500, PUSH_GAP - (Date.now() - lastPush)));
    });
    return pushing;
  }

  // Keep an earlier scheduled upload so purchases do not wait for the next run.
  let pushDue = 0;
  function schedulePush(ms) {
    const due = Date.now() + ms;
    if (pushT && pushDue && pushDue <= due) return;
    clearTimeout(pushT); pushDue = due;
    pushT = setTimeout(() => { pushT = 0; pushDue = 0; pushNow(); }, ms);
  }
  /* Retry with increasing delays:15s,30s,1min,2min, up to10min. Backoff avoids multiplying reads during quota exhaustion or outages. */
  let fails = 0;
  function scheduleRetry() {
    const ms = Math.min(10 * 60e3, 15e3 * Math.pow(2, fails)) * (0.8 + Math.random() * 0.4);
    fails = Math.min(fails + 1, 8);
    clearTimeout(retryT);
    retryT = setTimeout(() => { if (pending) pushNow(); }, ms);
  }

  function authError(e) {
    const c = (e && e.code) || '';
    const M = {
      'auth/email-already-in-use': G.L("account.81f7e10397"),
      'auth/invalid-credential': G.L("account.85b465b159"),
      'auth/invalid-login-credentials': G.L("account.85b465b159"),
      'auth/wrong-password': G.L("account.85b465b159"),
      'auth/user-not-found': G.L("account.85b465b159"),
      'auth/weak-password': G.L("account.6a7875dd01"),
      'auth/too-many-requests': G.L("account.0a6bb9ffc7"),
      'auth/network-request-failed': G.L("account.2c9b8c9193"),
      'auth/popup-blocked': G.L("account.0635a3f05a"),
      'auth/unauthorized-domain': G.L("account.ae036f4e10"),
      'auth/operation-not-allowed': G.L("account.635aca4e35"),
      // Firebase Authentication has disabled new account registration.
      'auth/admin-restricted-operation': G.L("account.44c0afad36"),
      'auth/requires-recent-login': G.L("account.5101ccd511"),
      'permission-denied': G.L("account.3dc869ef89"),
      'unavailable': G.L("account.b2ec741c8b")
    };
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return '';
    // The account gate rejected registration because the monthly limit was reached.
    if (/error-code:-47|BLOCKING_FUNCTION|resource-exhausted|cuentas nuevas/i.test(c + ' ' + ((e && e.message) || '')))
      return G.L('account.capacity', G.Signups ? G.Signups.nextMonthName() : G.L('account.nextMonth'));
    return M[c] || ('Error: ' + (c || (e && e.message) || 'desconocido'));
  }

  // =====================================================================
  // Public API.
  // =====================================================================

  let readyP = null;

  /* Initialize persistence and restore the previous session; returns whether a session exists. */
  function ready() {
    if (readyP) return readyP;
    readyP = (async () => {
      // Ordinary session startup does not acquire the batch lock.
      if (!G.PROTO.accounts) {
        mode = 'local'; setSync('local');
        if (read(K_SAVE + 'halo-pristine-local') || read(K_SAVE + 'halo-survivor-local')) { playLocal(); return true; }
        return false;
      }
      try { if (await initCloud()) mode = 'cloud'; }
      catch (e) { console.warn('[DB] cloud unavailable:', e.message); localReason = 'error'; mode = 'local'; }
      if (mode === 'local') { setSync('local'); return restoreLocal(); }
      const u = await new Promise(res => { const off = auth.onAuthStateChanged(x => { off(); res(x); }); });
      if (!u) return false;
      try { await openCloud(u); return true; }
      catch (e) { console.warn('[DB] could not load progress:', e.code || e.message); return false; }
    })();
    return readyP;
  }

  async function register(name, pass) {
    name = (name || '').trim();
    if (!VALID.test(name)) return { ok: false, error: G.L("account.0d8484083e") };
    const min = mode === 'cloud' ? 6 : 4;
    if ((pass || '').length < min) return { ok: false, error: G.L('account.passwordLength', min) };
    if (mode === 'local') return registerLocal(name, pass);
    // Monthly registration limit used by the optional cloud account service.
    if (G.Signups && !(await G.Signups.check())) return { ok: false, error: G.L('account.capacity', G.Signups.nextMonthName()) };
    try {
      const legacy = await legacySave(name, pass);
      const cred = await auth.createUserWithEmailAndPassword(nameToEmail(name), pass);
      if (G.Signups) G.Signups.markNew(cred.user.uid);   // The account gate has already registered it.
      await openCloud(cred.user, { name, legacy });
      return { ok: true, isNew: !save.partner, imported: !!legacy };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  async function login(name, pass) {
    name = (name || '').trim();
    if (mode === 'local') return loginLocal(name, pass);
    try {
      const legacy = await legacySave(name, pass);
      const cred = await auth.signInWithEmailAndPassword(nameToEmail(name), pass || '');
      await openCloud(cred.user, { name, legacy });
      return { ok: true, isNew: !save.partner, imported: !!legacy };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  async function loginWithGoogle() {
    if (mode !== 'cloud') return { ok: false, error: G.L("account.1cf18778f1") };
    try {
      const cred = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
      // Do not create a new Google account after the monthly registration limit.
      if (cred.additionalUserInfo && cred.additionalUserInfo.isNewUser && G.Signups && !(await G.Signups.check())) {
        await cred.user.delete().catch(() => {});
        await auth.signOut().catch(() => {});
        return { ok: false, error: G.L('account.capacity', G.Signups.nextMonthName()) };
      }
      if (cred.additionalUserInfo && cred.additionalUserInfo.isNewUser && G.Signups) G.Signups.markNew(cred.user.uid);
      await openCloud(cred.user, { name: displayNameOf(cred.user) });
      return { ok: true, isNew: !save.partner };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  /* Update the displayed account name chosen by the player. */
  function setName(n) {
    if (!save || guest) return;
    save.name = n; user = n;
    commit();
  }

  function playLocal() {
    mode = 'local'; key = 'halo-pristine-local'; guest = false; uid = null;
    const stored = protectedCopy(K_SAVE+key,read(K_SAVE + key) || read(K_SAVE + 'halo-survivor-local'));
    save = stored ? migrate(clone(stored), 'Player') : migrate(newSave('Player'));
    seen = save.updated; foreign = false;
    findHeld();
    user = save.name; loadedState();
    if(!commit()){save=stored||null;throw Error('Armory save could not be stored');}
    return { ok: true, isNew: !save.partner };
  }

  // Halo Google sessions use separate browser storage per server-verified opaque scope.
  // Anonymous local progress is never imported into a Google account automatically.
  function playHaloAccount(scope, remote, preferLocal = false) {
    if (!/^[a-f0-9]{64}$/.test(scope)) throw Error('Invalid account scope');
    invalidateBinding(); mode = 'local'; key = 'halo-pristine-account-' + scope; guest = false; uid = null;
    const stored = protectedCopy(K_SAVE+key,read(K_SAVE + key) || read(K_SAVE + 'halo-account-' + scope));
    const compatible=!(remote?.armoryMigration&&stored&&remote.created===stored.created)||migrationCompatible(remote,stored);
    if(!compatible&&preferLocal&&!backupTabChoice(stored))throw Error('Local storage unavailable');
    const selected = preferLocal && stored && compatible ? stored : remote;
    save = selected ? migrate(JSON.parse(JSON.stringify(selected)), 'Player') : migrate(newSave('Player'));
    seen = save.updated; foreign = false; held = []; wrote = null; user = save.name;
    loadedState();
    if (!write(K_SAVE + key, save, !preferLocal||!compatible)) throw Error('Local storage unavailable');
    findHeld();
    return { ok: true, isNew: !save.partner };
  }

  /* Replace this browser's save with another copy (the cloud save the player chose). */
  function previewLocal(obj, token) {
    const guard = guards.get(token);
    if (!guardValid(guard) || strictBlocked) return false;
    let candidate;
    try { if(!migrationCompatible(save,obj))return false; candidate = migrate(JSON.parse(JSON.stringify(obj)), obj && obj.name || 'Player'); }
    catch (e) { return false; }
    // Preserve the live object's root order: adoption updates it in place after the durable write.
    // Fingerprints and receipt admission must see identical serialized payloads on both sides.
    if (save) {
      const order = [...Object.keys(save).filter(k => Object.hasOwn(candidate, k)), ...Object.keys(candidate).filter(k => !Object.hasOwn(save, k))];
      candidate = Object.fromEntries(order.map(k => [k, candidate[k]]));
    }
    return guard.target === localCopyKey() && guardValid(guard) ? candidate : false;
  }
  function replaceLocal(obj, token) {
    const guard = guards.get(token), candidate = previewLocal(obj, token);
    if (!candidate || !guardValid(guard) || !write(localCopyKey(), candidate)) return false;
    mode = 'local'; key = localCopyKey().slice(K_SAVE.length); guest = false; uid = null;
    if (save) { for (const k of Object.keys(save)) if (!(k in candidate)) delete save[k]; Object.assign(save, candidate); } else save = candidate;
    user = save.name; seen = save.updated; foreign = false; loadedState();
    return save;
  }

  function playAsGuest() {
    if (!G.PROTO.accounts) return playLocal();
    invalidateBinding();
    user = G.L("ui.c065100b65"); key = null; guest = true; uid = null;
    save = migrate(newSave(G.L("ui.c065100b65")));
    if (mode === 'local') remove(K_SES);
    return { ok: true, isNew: true };
  }

  /* Persist the current save unless in guest mode. Browser writes are immediate. urgent=true requests prompt cloud upload; run marks a completed run; false uses the routine interval. */
  const commitHooks = [];
  function commit(urgent = false) {
    if (guest || !key || !save) return false;
    if (strictBlocked || foreign || foreignWrite() || raw(saveKey()) !== expectedRaw) {
      // Another tab wrote the shared save: keep this tab's progress aside until G.Cloud settles it. 'held' is truthy,
      // so callers do not report blocked storage: the progress is kept and the player decides which copy stays.
      save.updated = Date.now();
      const backed = holdCopy(false);
      if (backed) markForeign();
      return backed ? 'held' : false;
    }
    save.updated = Math.max(Date.now(), (save.updated || 0) + 1);
    if (mode === 'local') {
      const ok = write(K_SAVE + key, save);
      if (ok) wrote = save.updated;
      for (const fn of commitHooks) { try { fn(urgent); } catch (e) { /* Ignored. */ } }
      return ok;
    }
    // The upload below is asynchronous; the result reports this browser's copy, as in local mode.
    const ok = write(K_CLOUD + uid, save);
    if (ok) wrote = save.updated;
    pending = true;
    setSync('pending');
    const gap = urgent === 'run' ? PUSH_GAP_RUN : urgent ? PUSH_GAP_URGENT : PUSH_GAP;
    schedulePush(Math.max(1200, gap - (Date.now() - lastPush)));
    return ok;
  }

  /* Callbacks for sign-out and account deletion, including room cleanup. */
  const leaveHooks = [];

  async function logout() {
    invalidateBinding();
    for (const fn of leaveHooks) { try { await fn('logout'); } catch (e) { /* Ignored. */ } }
    if (mode === 'cloud' && !guest && save) {
      if (pending) { try { await pushNow(); } catch (e) { /* Keep the local copy. */ } }
      stopListening();
      try { await auth.signOut(); } catch (e) { /* Ignored. */ }
    } else if (mode === 'local' && !guest) {
      commit();
      remove(K_SES);
    }
    clearTimeout(pushT); clearTimeout(retryT);
    invalidateBinding();
    user = key = save = uid = null; guest = false; pending = false;
    setSync(mode === 'cloud' ? 'ok' : 'local');
  }

  function nameAccount() { return !!(auth && auth.currentUser && (auth.currentUser.email || '').endsWith('@' + NAME_DOMAIN)); }

  /* Optional account recovery links a Google identity to a password-based account, whose synthetic email address cannot receive recovery mail. Authentication handles the link without save-document reads or writes. */
  function hasGoogle() {
    const u = auth && auth.currentUser;
    return !!(u && u.providerData.some(p => p.providerId === 'google.com'));
  }
  async function linkGoogle() {
    if (!auth || !auth.currentUser) return { ok: false, error: G.L("account.6a3e65a612") };
    try {
      await auth.currentUser.linkWithPopup(new firebase.auth.GoogleAuthProvider());
      return { ok: true };
    } catch (e) {
      const c = (e && e.code) || '';
      if (c === 'auth/provider-already-linked') return { ok: true };
      if (c === 'auth/credential-already-in-use' || c === 'auth/email-already-in-use')
        return { ok: false, error: G.L("account.211b05bca9") };
      return { ok: false, error: authError(e) };
    }
  }

  /* Delete the cloud or local account and its save. pass is required for password accounts. */
  async function deleteAccount(pass) {
    if (strictBlocked || foreign || foreignWrite() || raw(saveKey()) !== expectedRaw) return { ok: false, error: G.L('gift.unavailable') };
    const removalGuard = internalGuard(saveKey());
    if (!guardValid(removalGuard)) return { ok: false, error: G.L('gift.unavailable') };
    if (guest || !key) return { ok: false, error: G.L("account.8b0c86a150") };
    if (mode === 'local') {
      const accs = read(K_ACC) || {};
      delete accs[key];
      if (!guardValid(removalGuard)) return { ok: false, error: G.L('gift.unavailable') };
      const removedCopy = read(saveKey());
      if (!removedCopy) return { ok: false, error: G.L('gift.unavailable') };
      if (!write('pt.backup.delete.' + key, { save: removedCopy, account: (read(K_ACC) || {})[key] })) return { ok: false, error: G.L('gift.unavailable') };
      if (!guardValid(removalGuard)) return { ok: false, error: G.L('gift.unavailable') };
      if (!remove(K_SAVE + key)) return { ok: false, error: G.L('gift.unavailable') };
      if (!write(K_ACC, accs)) return { ok: false, error: G.L('gift.unavailable') };
      remove(K_SES); invalidateBinding();
      user = key = save = null;
      return { ok: true };
    }
    const deleting = internalGuard(saveKey()), deletingUid = uid;
    try {
      // Reauthenticate before deleting data: Firebase requires a recent login.
      // Deleting data first could leave an empty but undeletable account
      // whose name remained unavailable
      // after the final authentication step failed.
      const cu = auth.currentUser;
      if (nameAccount()) {
        if (!pass) return { ok: false, error: G.L("account.d851519ea2") };
        await cu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(cu.email, pass));
      } else {
        await cu.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
      }
      clearTimeout(pushT); clearTimeout(retryT); pending = false;
      stopListening();
      for (const fn of leaveHooks) await fn('delete');
      if (!guardValid(deleting) || deletingUid !== uid) return { ok: false, error: G.L('gift.unavailable') };
      await docRef().delete();
      if (!guardValid(deleting) || deletingUid !== uid) return { ok: false, error: G.L('gift.unavailable') };
      if (!remove(K_CLOUD + uid)) return { ok: false, error: G.L('gift.unavailable') };
      await auth.currentUser.delete();
      user = key = save = uid = null;
      return { ok: true };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  // Save helpers.

  function owns(dex) { return !!(save && G.Copies.of(save,dex,false)>0); }

  function grant(dex, from) {
    dex=G.PlayerRoster?.resolve(dex)||dex;
    if (!save.owned[dex]) save.owned[dex] = { at: Date.now(), from };
  }

  function ownsShiny(dex) { return !!(save && G.Copies.of(save,dex,true)>0); }

  /* 1.0 per-species upgrades of dex as stored (not applied since 1.1), mapped from upgrade ID to level. */
  function upgradesOf(dex) {
    if (!save) return {};
    save.pupg = save.pupg || {};
    return save.pupg[dex] || (save.pupg[dex] = {});
  }

  /* 1.15 species upgrades of dex, mapped from upgrade ID to level. */
  function speciesOf(dex) {
    if (!save) return {};
    return G.SpeciesUpgrades.ensureAccount(save);
  }

  /* Buy the next species upgrade level of dex for stardust. Balance and level change together or not at all.
     Returns { ok, level, price } or { ok: false, reason: 'species'|'upgrade'|'max'|'dust' }. */
  const pcPlans = new WeakMap();
  const pcIntents = new WeakMap();
  const clonePC = value => JSON.parse(JSON.stringify(value));
  const freezePC = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freezePC); Object.freeze(value); } return value; };
  const failPC = reason => ({ ok: false, status: reason, reason });
  const quotePC = r => ({ request: r.request, changes: r.changes, dust: r.dust, copies: r.copies });
  function buySpeciesOn(candidate, dex, id) {
    const u = G.SpeciesUpgrades && G.SpeciesUpgrades.BY[id];
    if (!candidate || (dex != null && (!G.DEX_BY[dex] || !candidate.owned[dex]))) return { ok: false, reason: 'species' };
    if (!u) return { ok: false, reason: 'upgrade' };
    const levels = G.SpeciesUpgrades.ensureAccount(candidate);
    const now = G.SpeciesUpgrades.level(levels, id);
    if (now >= u.max) return { ok: false, reason: 'max' };
    const price = G.SpeciesUpgrades.cost(id, now), coins = Math.floor(+candidate.coins || 0);
    if (coins < price) return { ok: false, reason: 'dust' };
    candidate.coins = coins - price; levels[id] = now + 1;
    return { ok: true, level: now + 1, price };
  }
  function publishPC(candidate, result, record) {
    if (guest) { applyInPlace(candidate); return { ...result, ok: true, status: 'committed' }; }
    candidate.updated = Math.max(Date.now(), (save.updated || 0) + 1);
    if (write(saveKey(), candidate) !== true) return failPC('storage');
    applyInPlace(candidate); wrote = save.updated;
    const outcome = { ...result, ok: true, status: 'committed' };
    if (record) record.result = outcome;
    for (const fn of commitHooks) { try { fn(true); } catch (e) { /* The write is authoritative. */ } }
    return outcome;
  }
  function buySpecies(dex, id) {
    const refusal = strictReason(); if (refusal) return failPC(refusal);
    try {
      const candidate = clonePC(save), result = buySpeciesOn(candidate, dex, id);
      return result.ok ? publishPC(candidate, result) : failPC(result.reason);
    } catch (e) { return failPC('serialization'); }
  }
  function previewPCBatch(request) {
    if (!navigator.locks?.request) return failPC('unsupported');
    const refusal = strictReason(); if (refusal) return failPC(refusal);
    try {
      const result = G.PCBulk.simulate(save, clonePC(request), buySpeciesOn);
      if (!result.ok) return failPC(result.reason);
      const token = Object.freeze({}), quote = freezePC(clonePC(quotePC(result)));
      pcPlans.set(token, { guard: internalGuard(saveKey()), quote: JSON.stringify(quote), binding: bindingToken, result: null });
      return Object.freeze({ ok: true, ...quote, token, binding: bindingToken });
    } catch (e) { return failPC('serialization'); }
  }
  const cancelledPC = (options, plan) => options.signal?.aborted || (options.live && !options.live()) || (plan?.live && !plan.live());
  async function commitPCBatch(plan, options = {}) {
    const rec = plan && pcPlans.get(plan.token);
    if (!rec) return failPC('changed');
    if (rec.result) return { ...rec.result, replay: true };
    let request, quoted;
    try { request = clonePC(plan.request); quoted = JSON.stringify(quotePC(plan)); } catch (e) { return failPC('serialization'); }
    if (cancelledPC(options, plan)) return failPC('cancelled');
    if (writer !== 'owned') await acquireWriter();
    if (writer !== 'owned') return failPC(writer === 'busy' ? 'busy' : 'unsupported');
    try {
    if (cancelledPC(options, plan)) return failPC('cancelled');
    if (rec.result) return { ...rec.result, replay: true };
    if ((options.binding && options.binding !== rec.binding) || bindingToken !== rec.binding || quoted !== rec.quote || !guardValid(rec.guard)) return failPC('changed');
    const refusal = strictReason(true); if (refusal) return failPC(refusal);
    try {
      const result = G.PCBulk.simulate(save, request, buySpeciesOn);
      if (!result.ok || JSON.stringify(quotePC(result)) !== rec.quote) return failPC('changed');
      const outcome = publishPC(result.after, { dust: result.dust, copies: result.copies }, rec);
      return outcome;
    } catch (e) { return failPC('serialization'); }
    } finally { releaseWriter(); }
  }
  async function mutatePC(request, options = {}) {
    if (!request || typeof request !== 'object') return failPC('invalid');
    const token = options.intent || request;
    if (!token || typeof token !== 'object') return failPC('invalid');
    let record = pcIntents.get(token);
    if (record?.result) return { ...record.result, replay: true };
    if (record?.pending) return failPC('busy');
    const binding = options.binding;
    let intent; try { intent = clonePC(request); } catch (e) { return failPC('serialization'); }
    if (!record) { record = { guard: internalGuard(saveKey()), binding, result: null }; pcIntents.set(token, record); }
    if (cancelledPC(options)) return failPC('cancelled');
    if (record.result) return { ...record.result, replay: true };
    if (!binding || binding !== bindingToken || binding !== record.binding || !guardValid(record.guard)) return failPC('changed');
    const refusal = strictReason(); if (refusal) return failPC(refusal);
    try {
      const candidate = clonePC(save), dex = intent.dex;
      let result;
      if (intent.kind === 'species') result = buySpeciesOn(candidate, dex, intent.id);
      else if (intent.kind === 'recycle') result = G.Copies.recycle(candidate, intent.plan);
      else if (intent.kind === 'mastery') {
        const n = G.Stars.invest(candidate, dex, !!intent.shiny); result = n === false ? { ok: false, reason: 'copies' } : { ok: true, level: n };
      } else if (!G.DEX_BY[dex] || !candidate.owned[dex]) return failPC('species');
      else if (intent.kind === 'favorite') {
        const fav = candidate.fav ||= {}, old = fav[dex];
        fav[dex] = { on: !!intent.on, at: Math.max(Date.now(), (old?.at || 0) + 1) }; result = { ok: true };
      } else if (intent.kind === 'partner') {
        if (intent.shiny && !candidate.shiny?.[dex]) return failPC('species');
        candidate.partner = dex; candidate.partnerShiny = !!intent.shiny; result = { ok: true };
      } else return failPC('invalid');
      return result.ok ? publishPC(candidate, result, record) : failPC(result.reason);
    } catch (e) { return failPC('serialization'); }
  }


  /* Grant a shiny form and any missing normal form; report whether it was newly owned. */
  function grantShiny(dex, from) {
    dex=G.PlayerRoster?.resolve(dex)||dex;grant(dex, from);
    if (save.shiny[dex]) return false;
    save.shiny[dex] = { at: Date.now(), from };
    return true;
  }

  return {
    binding() { return bindingToken; }, snapshotGuard, localGuard, validSnapshot, sameSession, acquireWriter,
    sameProgress, hasHigherArmorRanks, tabComparison, applyTabComparison, priorTabChoice, retryTabSettlement, adoptHaloComparison, backupTabChoice,
    get writerState() { return writer; },
    previewPCBatch, commitPCBatch, mutatePC,
    ready, register, login, loginWithGoogle, playAsGuest, playLocal, playHaloAccount, replaceLocal, previewLocal, logout, commit,
    onCommit(fn) { commitHooks.push(fn); }, deleteAccount, flush: pushNow,
    /* Another tab of this browser wrote the save since this tab read or wrote it (1.15a). */
    get foreign() { return foreign || foreignWrite(); },
    /* The stored copy another tab wrote, or null. */
    get storedCopy() { const k = saveKey(); return k ? read(k) : null; },
    /* Whether this tab changed its save after the copy it last read or wrote. */
    get tabChanged() { return !!save && save.updated !== seen; },
    /* Another tab replaced this tab's last commit without seeing it (its write did not build on this tab's stamp), D-216. */
    get overwritten() {
      const k = saveKey(), s = k && read(k);
      return !!s && !!save && wrote !== null && wrote === seen && s.updated !== seen && s.base !== seen && !sameProgress(s, save);
    },
    /* 'open', 'settled' or null for the slots holding this copy (another tab may have answered for it). */
    slotState(copy, since = 0) {
      let st = null;
      for (const k of tabSlots()) {
        const b = read(k);
        if (!b || !b.tab || b.key !== saveKey() || !b.save || !sameCopy(b.save, copy)) continue;
        if (open(b)) st = 'open';
        else if (!st && b.settled >= since) st = 'settled';   // Only an answer given after the dialog opened counts.
      }
      return st;
    },
    onForeign(fn) { foreignHooks.push(fn); }, reloadStored, keepThisTab,
    /* An unsettled copy another tab held for this save before it closed (1.15a), or null; settleHeld answers it. */
    get heldTab() { return heldCopy(); }, settleHeld,
    owns, grant, ownsShiny, grantShiny, merge, setName, upgradesOf, speciesOf, buySpecies,
    onSync(fn) { listeners.add(fn); },
    onLeave(fn) { leaveHooks.push(fn); },
    /* Low-level connection access for network modules in cloud mode only. */
    get fb() { return mode === 'cloud' ? { auth, fs, rtdb, uid, emulator: !!(G.FIREBASE_CONFIG || {}).emulator } : null; },
    /* Whether online friends, ranking and cooperative services are available. */
    get online() { return mode === 'cloud' && !guest && !!uid && !!save; },
    /* Whether this is a password account rather than a Google identity. */
    get nameAccount() { return nameAccount(); },
    get hasGoogle() { return hasGoogle(); }, linkGoogle,
    get mode() { return mode; },
    get localReason() { return localReason; },
    get syncState() { return syncState; },
    get user() { return user; },
    get guest() { return guest; },
    get save() { return save; },
    get loggedIn() { return !!save; },
    get storageOk() { return storageOk; },
    START_COINS
  };
})();

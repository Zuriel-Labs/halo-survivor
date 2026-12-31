/* Exact duplicate conversion shared by the active Halo browser and SQLite
 * adapter. The caller owns the acquisition transaction and its existing
 * reward amount; migration uses the otherwise-applicable manual refund. */
(function () {
  const MAX = 4;
  const fields = ['got','out','used','rec'];
  const number = (e,k) => e?.[k] == null ? (k==='got'?1:0) : e[k];
  function entry(e) {
    if(!e||typeof e!=='object'||fields.some(k=>!Number.isSafeInteger(number(e,k))||number(e,k)<0))throw Error('invalid-armor-copy-ledger');
    const v=Object.fromEntries(fields.map(k=>[k,number(e,k)]));
    if(!Number.isSafeInteger(v.out+v.used+v.rec)||v.got<v.out+v.used+v.rec)throw Error('invalid-armor-copy-ledger');
    return v;
  }
  const count=e=>{if(!e)return 0;const v=entry(e);return v.got-v.out-v.used-v.rec;};
  const stars=(s,d)=>Math.min(MAX,(s.owned?.[d]?entry(s.owned[d]).used:0)+(s.shiny?.[d]?entry(s.shiny[d]).used:0));
  function add(s,d,shiny,from,now){
    s.owned??={};s.shiny??={};
    const box=shiny?s.shiny:s.owned, existing=box[d];
    if(shiny&&!s.owned[d])s.owned[d]={at:now,from,got:1,out:0,rec:0};
    if(!existing){box[d]={at:now,from,got:1,out:0,rec:0};return {isNew:true,copies:1,recycled:false};}
    const v=entry(existing),n=v.got-v.out-v.used-v.rec;
    if(n>1&&s.copyMigration)throw Error('armor-copy-reconciliation-required');
    if(v.got>=Number.MAX_SAFE_INTEGER)throw Error('armor-copy-counter-overflow');
    v.got++;
    let recycled=false, invested=false;
    if(n>0){if(stars(s,d)<MAX){v.used++;invested=true;}else{v.rec++;recycled=true;}}
    Object.assign(existing,v);
    return {isNew:false,copies:count(existing),recycled,invested,stars:stars(s,d)};
  }
  function validReceipt(r,profile){
    if(!r||r.version!==1||r.profile!==profile||!Number.isSafeInteger(profile)||profile<0||!Number.isSafeInteger(r.refund)||r.refund<0||!Number.isSafeInteger(r.converted)||r.converted<0||!Array.isArray(r.entries)||r.entries.length>3000)return false;
    let converted=0,dust=0;const keys=new Set();
    for(const x of r.entries){
      if(!Array.isArray(x)||x.length!==7||!/^[1-9][0-9]{0,6}$/.test(x[0])||![0,1].includes(x[1])||x.slice(2).some(n=>!Number.isSafeInteger(n)||n<0)||keys.has(x[0]+':'+x[1]))return false;
      keys.add(x[0]+':'+x[1]);const [d,shiny,got,out,used,rec,credit]=x;
      if(!Number.isSafeInteger(used+rec)||used+rec===0||got<out+used+rec+1)return false;
      converted+=used+rec;dust+=credit;
    }
    return converted===r.converted&&dust===r.refund;
  }
  const key=r=>r?JSON.stringify([r.version,r.profile,r.converted,r.refund,r.entries]):'';
  const sameReceipt=(a,b)=>validReceipt(a?.copyMigration,a?.created)&&validReceipt(b?.copyMigration,b?.created)&&key(a.copyMigration)===key(b.copyMigration);
  function monotonic(a,b){
    if(!sameReceipt(a,b))return false;
    try {
      for(const name of ['owned','shiny'])for(const [d,old] of Object.entries(a[name]||{})){
        const next=b[name]?.[d];if(!next)return false;
        const v=entry(old),w=entry(next);
        if(fields.some(k=>w[k]<v[k])||count(next)<Math.min(1,count(old))||Number.isSafeInteger(old.tin)&&(!Number.isSafeInteger(next.tin)||next.tin<old.tin))return false;
      }
      for(const name of ['owned','shiny'])for(const e of Object.values(b[name]||{}))if(count(e)>1)return false;
      for(const d of new Set([...Object.keys(b.owned||{}),...Object.keys(b.shiny||{})])){
        const used=x=>(x.owned?.[d] ? entry(x.owned[d]).used:0)+(x.shiny?.[d] ? entry(x.shiny[d]).used:0);
        if(used(b)>Math.max(MAX,used(a)))return false;
      }
      return true;
    }catch{return false;}
  }
  const refund=[0,15,30,60,120,300];
  function migrate(s,rarity){
    if(!s||!Number.isSafeInteger(s.created)||s.created<0||(!s.owned&&!s.shiny))return s;
    if(s.copyMigration){if(!validReceipt(s.copyMigration,s.created))throw Error('invalid-copy-migration-receipt');return s;}
    // Use a complete staged copy: unknown rates/invalid ledgers leave the
    // original state untouched, rather than partly awarding a refund.
    const draft=structuredClone(s);let converted=0,dust=0;const entries=[];
    for(const name of ['owned','shiny']){
      for(const [d,e] of Object.entries(draft[name]||{}).sort((a,b)=>Number(a[0])-Number(b[0]))){
        const v=entry(e),spare=Math.max(0,count(e)-1);
        if(!spare)continue;
        const n=Math.min(spare,MAX-stars(draft,d)),remaining=spare-n;
        const rate=refund[rarity(d)]*(name==='shiny'?3:1);
        if(remaining&&(!Number.isSafeInteger(rate)||rate<=0))throw Error('unknown-armor-refund-rate');
        v.used+=n;v.rec+=remaining;converted+=spare;const credit=remaining?rate*remaining:0;dust+=credit;entries.push([d,name==='shiny'?1:0,v.got,v.out,n,remaining,credit]);
        if(!Number.isSafeInteger(converted)||!Number.isSafeInteger(dust))throw Error('armor-copy-counter-overflow');
        Object.assign(e,v);
      }
    }
    if(!Number.isSafeInteger(draft.coins)||draft.coins<0||!Number.isSafeInteger(draft.coins+dust))throw Error('invalid-armor-copy-balance');
    draft.coins+=dust;draft.copyMigration={version:1,profile:draft.created,converted,refund:dust,entries};
    Object.assign(s,draft);return s;
  }
  const hasRefund=s=>!!s?.copyMigration?.refund||['owned','shiny'].some(k=>Object.values(s?.[k]||{}).some(e=>Number(e.rec)>0));
  const api=Object.freeze({add,migrate,count,validReceipt,key,sameReceipt,monotonic,stars,hasRefund});
  if(typeof G!=='undefined')G.CopyEconomy=api;
  if(typeof process!=='undefined'&&process.versions?.node)globalThis[Symbol.for('halo.copy.economy.v1')]=api;
})();
/* Browser collection interface. Retained counter fields are historical
 * ledger identity, not spare-copy inventory. Manual legacy helpers remain
 * available to old source adapters but current acquisition auto-converts. */
if(typeof G!=='undefined')G.Copies = (() => {
  const MAX_GOT = 999;
  const integer = (v, fallback = 0) => Number.isSafeInteger(v) && v >= 0 ? v : fallback;
  const gotOf = e => integer(e && e.got, 1);
  const outOf = e => integer(e && e.out);
  const usedOf = e => integer(e && e.used);
  const recOf = e => integer(e && e.rec);
  function count(e) { return e ? Math.max(0, gotOf(e) - outOf(e) - usedOf(e) - recOf(e)) : 0; }
  function of(save, dex, shiny) { const c = save && (shiny ? save.shiny : save.owned); return count(c && c[dex]); }
  function recycleOn(save) { return !(save && save.settings && save.settings.recycle === false); }
  function setRecycle(save, on) {
    if (!save.settings || typeof save.settings !== 'object') save.settings = {};
    save.settings.recycle = !!on;
  }

  /* Whether add() would keep another copy instead of recycling it: the same rule as below, in one place, so a caller
     that has to decide before spending something (a free banner choice) asks instead of guessing. */
  function canAdd(save, dex, shiny) {
    if(G.PlayerRoster)dex=G.PlayerRoster.acquire(dex);
    const coll = save && (shiny ? save.shiny : save.owned), e = coll && coll[dex];
    if (!e) return true;
    return count(e)===0 || G.Stars.of(save,dex)<G.STARS.max;
  }

  /* Record one copy of dex (shiny or normal). A shiny also grants the normal form when it is missing.
     Returns { isNew, copies, recycled }; the caller pays its usual reward only when recycled. */
  function add(save, dex, shiny, from) {
    if(G.PlayerRoster)dex=G.PlayerRoster.acquire(dex);
    save.owned = save.owned || {};
    save.shiny = save.shiny || {};
    const newSpecies = !save.owned[dex];
    const iv = G.IvEv?.added(save, dex, newSpecies, from) ?? null;
    return { ...G.CopyEconomy.add(save,dex,shiny,from,Date.now()), ...(iv === null ? {} : {iv}) };
  }

  /* Cloud merge: got, out, used and rec take maxima, so spent copies cannot return from another device.
     Entries without counters stay untouched. */
  function mergeEntry(merged, a, b) {
    if (!a || !b) return merged;
    if (['got', 'out', 'used', 'rec'].every(k => a[k] == null && b[k] == null)) return merged;
    const r = Object.assign({}, merged, { got: Math.max(gotOf(a), gotOf(b)), out: Math.max(outOf(a), outOf(b)) });
    const used = Math.max(usedOf(a), usedOf(b));
    if (used) r.used = used;
    if (a.rec != null || b.rec != null) r.rec = Math.max(recOf(a), recOf(b));
    return r;
  }

  /* One id form for every favorite entry: a legacy number (or numeric string) or the picker's { dex, shiny } object. The species is
     favorite regardless of the shiny flag. Anything else (null, other shapes, non-numeric) normalizes to 0 and matches nothing. */
  function favoriteId(entry) {
    const raw = entry !== null && typeof entry === 'object' ? entry.dex : entry;
    const n = typeof raw === 'string' && /^[0-9]{1,9}$/.test(raw) ? Number(raw) : raw;
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  }
  /* Favorite by the PC heart or by a profile slot, either entry shape. Used for trade and recycle; the partner is NOT a favorite here. */
  function isFavorite(save, dex) {
    const id = favoriteId(dex);
    if (!id || !save) return false;
    return !!(save.fav && save.fav[id] && save.fav[id].on) ||
      !!(save.profile && Array.isArray(save.profile.favs) && save.profile.favs.some(f => favoriteId(f) === id));
  }
  function protectedSpecies(save, dex) {
    return !!save && (String(save.partner) === String(dex) || isFavorite(save, dex));
  }
  const recyclable = (save, dex, shiny) => protectedSpecies(save, dex) ? 0 : Math.max(0, of(save, dex, shiny) - 1);
  function mergeFav(a = {}, b = {}) {
    const r = {};
    for (const d of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = a[d], y = b[d];
      // Equal timestamps resolve to off on both devices, including explicit un-favorite tombstones.
      const v = !x ? y : !y ? x : x.at > y.at ? x : y.at > x.at ? y : { on: x.on && y.on, at: x.at };
      if (v && typeof v.on === 'boolean' && Number.isSafeInteger(v.at) && v.at >= 0) r[d] = { on: v.on, at: v.at };
    }
    return r;
  }
  function plan(save, requests) {
    if (!save || !Array.isArray(requests) || !requests.length) return { ok: false, reason: 'empty' };
    const items = [], seen = new Set(); let dust = 0, shiny = 0, total = 0;
    for (const x of requests) {
      const p = x && G.DEX_BY[x.dex], key = x && x.dex + ':' + !!x.shiny;
      if (!p || seen.has(key) || !Number.isSafeInteger(x.qty) || x.qty < 1 || x.qty > recyclable(save, x.dex, !!x.shiny)) return { ok: false, reason: 'copies' };
      const rate = G.Gacha && G.Gacha.REFUND[p.rarity];
      if (!Number.isSafeInteger(rate) || rate < 0) return { ok: false, reason: 'rate' };
      seen.add(key);
      const e = (x.shiny ? save.shiny : save.owned)[x.dex];
      items.push({ dex: +x.dex, shiny: !!x.shiny, qty: x.qty, stamp: JSON.stringify(e) });
      dust += rate * (x.shiny ? 3 : 1) * x.qty; total += x.qty; if (x.shiny) shiny += x.qty;
    }
    return { ok: true, items, dust, total, shiny };
  }
  // The caller stages this plan outside the save during the undo window; apply exactly once afterwards.
  function recycle(save, pending) {
    if (!pending || !pending.ok) return { ok: false, reason: 'empty' };
    const fresh = plan(save, pending.items);
    if (!fresh.ok || JSON.stringify(fresh) !== JSON.stringify(pending)) return { ok: false, reason: 'changed' };
    if (!Number.isSafeInteger(save.coins) || save.coins < 0 || !Number.isSafeInteger(save.coins + fresh.dust)) return { ok: false, reason: 'dust' };
    for (const x of fresh.items) {
      const e = (x.shiny ? save.shiny : save.owned)[x.dex]; e.rec = recOf(e) + x.qty;
    }
    save.coins += fresh.dust;
    save.pcVersion = 1;
    return { ok: true, dust: fresh.dust, total: fresh.total };
  }
  return { MAX_GOT, count, of, add, canAdd, recycleOn, setRecycle, mergeEntry, protectedSpecies, isFavorite, favoriteId, recyclable, mergeFav, plan, recycle };
})();

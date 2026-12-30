/* Armory equipment unlocks and stored ban preferences. Shared by Armor Upgrades. */
G.LabUI = (() => {
  function dust(n) { return `<span class="dust-ic"></span> ${n.toLocaleString('en')}`; }
  // Pre-run move bans for the current partner (save.pban[dex], 1.0 feature kept).
  function banPicker(s, max,onChange) {
    const dex = s.partner, mon = G.DEX_BY[dex], start = G.startMoveOf(dex);
    s.pban = s.pban || {};
    const list = s.pban[dex] || (s.pban[dex] = []);
    const ids = G.Moves.poolFor(mon).filter(id => id !== start);
    // The stored second starting move that the run would use cannot be banned here; the player changes it first.
    // Removing a ban is always allowed.
    const second = G.start2Allowed && G.start2Allowed(s) ? G.startMove2Of(dex, s, start, G.start2Bans(s, dex)) : null;
    const locked = id => id === second && !list.includes(id);
    const el = document.createElement('div');
    el.className = 'panel chips lab-bans';
    el.innerHTML = ids.map(id => `<button class="chip ${list.includes(id) ? 'on ban' : ''}${locked(id) ? ' w3-9-starter-locked' : ''}" data-id="${id}"${locked(id) ? ' disabled aria-disabled="true"' : ''}>${G.Icons.html('move:' + id, 16)} ${G.Moves.BY_ID[id].name}${locked(id) ? ' · ' + G.L('start2.title') : ''}</button>`).join('');
    if (ids.some(locked)) {
      const hint = document.createElement('small');hint.className = 'w3-9-starter-hint';
      hint.textContent = G.L('w3.polish.starterHint');el.appendChild(hint);
    }
    el.querySelectorAll('[data-id]').forEach(b => {
      b.onclick = () => {
        const i = list.indexOf(b.dataset.id);
        if (i < 0 && locked(b.dataset.id)) return;
        if (i >= 0) list.splice(i, 1); else if (list.length < max) list.push(b.dataset.id);
        G.DB.commit(); onChange();
      };
    });
    return el;
  }

  function renderItems(s,box,onChange) {
    box.className = 'lab-items';
    const slots = G.Eco.archiveSlots(s), arch = (s.archive || []).slice(0,slots);
    let html = `<p class="sub lab-note">${G.L('lab.itemsHelp')}${slots ? ' ' + G.L('lab.archiveHelp', arch.length, slots) : ''}</p><div class="lab-grid">`;
    for (const r of G.Items.RARITIES.slice().reverse()) for (const it of G.Items.LIST.filter(x => x.rarity === r)) {
      const u = G.Eco.unlockInfo(s, it.id), inArch = arch.includes(it.id);
      let state;
      if (!u || u.unlocked) state = `<span class="st ok">${G.L('lab.open')}</span>` + (slots ? `<button class="btn tiny ${inArch ? 'gold' : 'ghost'}" data-arch="${it.id}">${G.L(inArch ? 'lab.archived' : 'lab.archive')}</button>` : '');
      else if (u.met) state = `<button class="btn tiny gold" data-unlock="${it.id}" ${s.coins < u.dust ? 'disabled' : ''}>${G.L('lab.unlockFor')} ${dust(u.dust)}</button>`;
      else state = `<span class="st lock">${G.L('lab.cond.' + u.stat, u.need)} · ${u.have}/${u.need}</span>`;
      html += `<div class="panel lab-item ${u && !u.unlocked ? 'locked' : ''} ${inArch ? 'arch' : ''}" style="--rc:${G.Items.color(it.id)}">
        ${G.ItemIcons.html(it.id, 32)}<div class="grow"><b style="color:${G.Items.color(it.id)}">${G.Items.name(it.id)}</b>
        <span class="mx">×${it.max}</span><div class="ds">${G.Items.desc(it.id)}</div>${state}</div></div>`;
    }
    box.innerHTML = html + '</div>';
    box.querySelectorAll('[data-unlock]').forEach(b => b.onclick = () => {
      const s = G.DB.save, id = b.dataset.unlock, coins = s.coins, map = s.itemsUnlocked;
      const had = !!map && Object.prototype.hasOwnProperty.call(map, id), before = had ? map[id] : undefined;
      if (G.Eco.unlock(s, id)) {
        // Same rule as buy(): a stored account whose save could not be written gets its dust back and the item stays locked.
        if (!G.DB.commit(true) && !G.DB.guest) {
          s.coins = coins;
          if (!map) delete s.itemsUnlocked; else if (had) map[id] = before; else delete map[id];
          G.UI.toast(G.L('first.storage'));
        } else { G.Audio.sfx('buy'); G.UI.refreshCoins(); G.UI.toast(G.L('lab.unlocked', G.Items.name(id))); }
      }
      onChange();
    });
    box.querySelectorAll('[data-arch]').forEach(b => b.onclick = () => {
      if (!G.Eco.toggleArchive(G.DB.save, b.dataset.arch)) G.UI.toast(G.L('lab.archiveFull'));
      G.DB.commit(); onChange();
    });
  }


  return {open(){G.UpgradesUI.open();},renderItems,banPicker};
})();

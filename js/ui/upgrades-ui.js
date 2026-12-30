/* Upgrades (1.15): stat upgrades for one species at a time, bought with stardust (G.SpeciesUpgrades, save.pupg).
 * Left: the upgrade grid with level bars and prices. Right: portrait of the selected species, its purchased levels
 * and the second starting move picker. Top: search and a picker over caught species (the partner by default) and
 * the stardust balance. The screen builds its own section, so it needs no markup in dev.html; the menu entry calls
 * G.UpgradesUI.open(). */
G.UpgradesUI = (() => {
  const ID = 'scr-species';
  let built = false, tab="upgrades", showBans=false;
  let onBack = null, generation = 0;
  let purchase = null, intentGeneration = 0, screenActive = false;
  function invalidate() { ++intentGeneration; purchase?.abort.abort(); purchase = null; G.PCBulkUI?.close(); }
  const visible = () => isOpen() && ![...document.querySelectorAll('section.scr')].some(s =>
    s.id !== ID && s.id !== 'scr-menu' && !s.classList.contains('hidden'));
  function back(id = generation) {
    if (id !== generation || !isOpen()) return;
    // Reject stale events even before the external-screen observer has delivered its batch.
    for (const s of document.querySelectorAll('section.scr')) {
      if (s.id !== ID && s.id !== 'scr-menu' && !s.classList.contains('hidden')) { close(); return; }
    }
    const callback = onBack;
    close(); G.Audio.sfx('back');
    if (callback) callback(); else if (G.MenuUI) G.MenuUI.open();
  }

  // Effect of a species upgrade at a level, as text; same per-level values as G.SpeciesUpgrades.perks.
  const EFFECT = {
    hp: l => G.L('lab.unit.hp', l * 8), atk: l => `+${l * 4}%`, spd: l => `+${l * 3}%`, cd: l => `-${l * 3}%`, def: l => `-${l * 2}%`,
    regen: l => G.L('lab.unit.regen', (l * 0.2).toFixed(1)), magnet: l => `+${l * 12}%`, xp: l => `+${l * 5}%`, coins: l => `+${l * 8}%`,
    crit: l => `${l * 3}%`, moves:l=>String(1+l),reroll:l=>String(l),ban:l=>String(l),luck:l=>`+${l*5}`,skip:l=>String(l),choice4:l=>String(3+l),revive:l=>String(l),archive:l=>String(l)
  };
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dust = n => `<span class="dust-ic"></span> ${Math.floor(n).toLocaleString('en')}`;
  const el = id => document.getElementById(id);

  // Layout for this screen only; the shared stylesheet can take it over (see the 1.15 coder 1 report).
  const CSS = `#scr-species .spu-box{max-width:min(1100px,96vw);max-height:100%;display:flex;flex-direction:column;overflow:hidden}
#scr-species .spu-box>.row,#scr-species #spu-tabs{flex:none;flex-wrap:wrap}
#scr-species :is(.spu-main,#spu-items){min-height:0;overflow:auto;overscroll-behavior:contain}
#scr-species .spu-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 10px}
#scr-species .spu-top .field{min-width:0;flex:1 1 180px}
#scr-species .spu-main{display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,280px);gap:12px;align-items:start}
#scr-species .spu-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
#scr-species .spu-card{display:flex;flex-direction:column;gap:4px;padding:8px}
#scr-species .spu-card .hd{display:flex;align-items:center;gap:6px}
#scr-species .spu-bar{display:flex;gap:2px}
#scr-species .spu-bar i{flex:1;height:6px;border-radius:2px;background:rgba(255,255,255,.18)}
#scr-species .spu-bar i.on{background:#ffd23f}
#scr-species .spu-side{display:flex;flex-direction:column;gap:8px;padding:10px;align-items:stretch}
#scr-species .spu-side .who{display:flex;align-items:center;gap:10px}
#scr-species .spu-side ul{margin:0;padding-left:18px}
#scr-species .start2-picker{display:flex;flex-direction:column;gap:4px}
@media (min-height:521px){#scr-species{padding-top:max(66px,var(--spu-top-offset,66px))}}
.ui-v2 #scr-species{padding-top:var(--spu-top-offset,66px)}
@media (max-width:720px){#scr-species .spu-main{grid-template-columns:1fr}#scr-species .spu-side{order:-1}}`;

  function reserveChrome() {
    const sec=el(ID),bar=el('topbar');if(!sec||!bar)return;
    // Existing scale expressions may contain unsupported viewport arithmetic
    // in a browser; measure the rendered chrome and actual computed zoom.
    const zoom=parseFloat(getComputedStyle(sec).zoom)||1;
    const bounds=bar.getBoundingClientRect(),height=window.visualViewport?.height||innerHeight;
    // Short-landscape shell deliberately parks menu chrome below the viewport.
    // Reserve only a top bar actually occupying the upper visible screen.
    const occupiesTop=bounds.bottom>0&&bounds.top<height/2&&bounds.width>0&&bounds.height>0;
    const clearance=occupiesTop?Math.ceil((Math.min(bounds.bottom,height)+8)/zoom):8;
    sec.style.paddingTop=Math.max(innerHeight>520?66:8,clearance)+'px';
  }
  function build() {
    if (built) return;
    built = true;
    const style = document.createElement('style'); style.id = 'species-upgrades-css'; style.textContent = CSS; document.head.appendChild(style);
    const sec = document.createElement('section');
    sec.id = ID; sec.className = 'scr dim hidden';
    sec.innerHTML = `<div class="box wide spu-box">
      <div class="row between"><h2>${esc(G.L('upg.title'))}</h2><b id="spu-dust" class="lab-dust"></b><button class="btn small" id="spu-auto">${esc(G.L('pc.bulk.auto'))}</button><button class="btn small ghost" id="spu-back">${esc(G.L('html.84a715a785'))}</button></div>
      <div class="tabs" id="spu-tabs"><button class="gen-tab on" data-tab="upgrades">${esc(G.L('upg.title'))}</button><button class="gen-tab" data-tab="items">${esc(G.L('lab.tabItems'))}</button></div>
      <div class="spu-main"><div class="spu-grid" id="spu-grid"></div><div class="panel spu-side" id="spu-side"></div></div><div id="spu-items" class="hidden"></div></div>`;
    document.body.appendChild(sec);
    if(typeof ResizeObserver!=='undefined'&&el('topbar'))new ResizeObserver(reserveChrome).observe(el('topbar'));
    addEventListener('resize',reserveChrome);
    sec.querySelectorAll('#spu-tabs button').forEach(b=>b.onclick=()=>{if(purchase)return;tab=b.dataset.tab;render();});

    el('spu-auto').onclick = () => {
      if (purchase) return;
      const id = intentGeneration;
      G.PCBulkUI?.open({ kind: 'auto' }, render, () => visible() && id === intentGeneration);
    };
    // Opening any other screen closes this one, since the shared screen list does not know it.
    new MutationObserver(() => {
      if (sec.classList.contains('hidden')) { if (screenActive) close(); return; }
      for (const s of document.querySelectorAll('section.scr')) if (s !== sec && s.id !== 'scr-menu' && !s.classList.contains('hidden')) { close(); return; }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('keydown', e => {
      if (e.code !== 'Escape' || !isOpen()) return;
      if (G.PCBulkUI?.active) return;
      e.preventDefault(); e.stopImmediatePropagation(); back();
    }, true);
    G.DB.onForeign?.(() => { if (isOpen()) { invalidate(); G.UI.toast(G.PCBulkUI.message('other-tab')); render(); } });
    G.DB.onLeave?.(close);
    addEventListener('pagehide', close);
  }

  /* @param target Species to show; the partner by default. */
  function open(target = null, options = {}) {
    const s = G.DB.save;
    if (!s) return;
    if (G.PCUI?.active) G.PCUI.close();
    build();
    tab="upgrades";showBans=false;invalidate();
    const id = ++generation; onBack = typeof options.onBack === 'function' ? options.onBack : null;
    el('spu-back').onclick = () => back(id);
    // Same layering as the Lab: the menu stays underneath.
    for (const sc of document.querySelectorAll('section.scr')) if (sc.id !== 'scr-menu') sc.classList.add('hidden');
    el(ID).classList.remove('hidden');reserveChrome();
    screenActive = true;
    render();
    el('spu-back').focus({ preventScroll: true });
  }

  function close() { screenActive = false; invalidate(); ++generation; onBack = null; const sec = el(ID); if (sec && !sec.classList.contains('hidden')) sec.classList.add('hidden'); }
  const isOpen = () => !!el(ID) && !el(ID).classList.contains('hidden');

  function render() {
    const s = G.DB.save;
    if (!s || !built) return;
    el('spu-auto').disabled = !!purchase;
    el('spu-grid').setAttribute('aria-busy', String(!!purchase));
    el('spu-dust').innerHTML = dust(s.coins || 0);
    const grid = el('spu-grid'), side = el('spu-side');
    const items=el('spu-items');
    el('spu-auto').classList.toggle('hidden',tab==='items');
    grid.parentElement.classList.toggle('hidden',tab==='items');
    items.classList.toggle('hidden',tab!=='items');
    document.querySelectorAll('#spu-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
    if(tab==='items'){G.LabUI.renderItems(s,items,render);return;}

    const levels = G.SpeciesUpgrades.accountLevels(s);
    grid.innerHTML = '';
    for (const u of G.SpeciesUpgrades.LIST) {
      const lvl = G.SpeciesUpgrades.level(levels, u.id), maxed = lvl >= u.max, price = maxed ? 0 : G.SpeciesUpgrades.cost(u.id, lvl);
      const card = document.createElement('div');
      card.className = 'panel spu-card'; card.dataset.upg = u.id;
      card.innerHTML = `<div class="hd">${G.Icons.html(u.icon, 28)}<b>${u.name}</b></div>
        <div class="sub">${u.unit}</div>
        <div class="spu-bar" aria-label="${esc(G.L('lab.level', lvl, u.max))}">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
        <div class="eff">${G.L('lab.now')} <b>${EFFECT[u.id](lvl)}</b>${maxed ? '' : ` → <b class="to">${EFFECT[u.id](lvl + 1)}</b>`}</div>
        <button class="btn small ${maxed ? '' : 'gold'}" data-buy="${u.id}" data-sfx="none" ${maxed || (s.coins || 0) < price ? 'disabled' : ''}>${maxed ? G.L('lab.max') : dust(price)}</button>`;
      if (purchase) card.querySelector('[data-buy]').disabled = true;
      card.querySelector('[data-buy]').onclick = () => buy(u.id);
      if(u.id==='ban'&&lvl>0){
        const b=document.createElement('button');b.className='btn small ghost';b.textContent=G.L('lab.banMoves',Math.min(lvl,(s.pban?.[s.partner]||[]).length),lvl);
        b.onclick=()=>{showBans=!showBans;render();};card.appendChild(b);
        if(showBans&&G.DEX_BY[s.partner])card.appendChild(G.LabUI.banPicker(s,lvl,render));
      }
      grid.appendChild(card);
    }
    const bought = G.SpeciesUpgrades.LIST.filter(u => G.SpeciesUpgrades.level(levels, u.id) > 0);
    side.innerHTML = `<b>${esc(G.L('halo.upg.global'))}</b>${s.armoryMigration?.refund>0?`<p class="sub">${esc(G.L('halo.upg.refunded'))}: <b>${dust(s.armoryMigration.refund)}</b></p>`:''}
      ${bought.length ? `<ul>${bought.map(u => { const l = G.SpeciesUpgrades.level(levels, u.id); return `<li>${u.name} · ${G.L('lab.level', l, u.max)} · <b>${EFFECT[u.id](l)}</b></li>`; }).join('')}</ul>`
        : `<p class="sub">${esc(G.L('upg.none'))}</p>`}`;
  }

  async function buy(id) {
    if (purchase || !visible() || G.PCBulkUI?.active) return;
    const binding = G.DB.binding?.(), epoch = intentGeneration;
    const token = purchase = { abort: new AbortController() };
    const live = () => purchase === token && visible() && epoch === intentGeneration && binding === G.DB.binding?.();
    const request = Object.freeze({ kind: 'species', id });
    render();
    try {
      const r = G.DB.mutatePC ? await G.DB.mutatePC(request, { binding, live, signal: token.abort.signal }) : { reason: 'unsupported' };
      if (!live()) return;
      if (r.ok && r.status === 'committed') {
        if (!r.replay) { G.Audio.sfx('buy'); G.UI.refreshCoins(); G.UI.toast(G.L('lab.bought', G.SpeciesUpgrades.BY[id].name, r.level)); }
      } else G.UI.toast(r.reason === 'dust' ? G.L('upg.noDust') : G.PCBulkUI.message(r.reason));
    } catch (e) { if (live()) G.UI.toast(G.PCBulkUI.message('changed')); }
    finally { if (purchase === token) { purchase = null; if (visible() && binding === G.DB.binding?.()) render(); } }
  }

  return { open, close, render, get isOpen() { return isOpen(); }, get dex() { return null; } };
})();

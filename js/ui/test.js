/* Persistent first-partner encounter. No personality test or roster replacement path. */
G.TestUI = (() => {
  const $ = G.UI.$;
  let saving = false;
  function persist() {
    const ok = G.DB.commit();
    $('first-error').textContent = ok ? '' : G.L('first.storage');
    return ok;
  }
  function init() {
    $('first-begin').onclick = () => {
      if (G.DB.save.partner) return;
      const o = G.FirstPartner.ensure(G.DB.save);
      o.begun = true;
      if (persist()) render();
    };
    $('first-confirm').onclick = () => {
      const s = G.DB.save;
      if (saving || s.partner) return;
      saving = true;
      const before = { partner: s.partner, starter: s.starter,legacyStarter:s.legacyStarter, owned: Object.assign({}, s.owned) };
      if (!G.FirstPartner.confirm(s)) { saving = false; return; }
      if (!persist()) { Object.assign(s, before); saving = false; return; }
      $('first-confirm').disabled = true;
      G.Audio.sfx('confirm');
      G.Flow.goMenu();
      saving = false;
    };
  }
  function start() {
    if (G.DB.save.partner) { G.Flow.goMenu(); return; }
    G.FirstPartner.ensure(G.DB.save);
    G.UI.chrome(false);
    G.UI.show('scr-test');
    render();
    if (!persist()) $('first-begin').disabled = true;
  }
  // Original shell geometry; no artwork from the rejected icon pilot.
  function shell(n) {
    return `<svg viewBox="0 0 64 76" aria-hidden="true" shape-rendering="crispEdges"><path fill="#17203b" d="M25 2h14v4h7v7h5v10h5v13h4v23h-4v8h-8v6H16v-6H8v-8H4V36h4V23h5V13h5V6h7z"/><path fill="#fff3d1" d="M25 7h14v4h6v8h5v13h4v25h-4v8h-9v3H23v-3h-9v-8h-4V32h4V19h5v-8h6z"/><path fill="#cbbd94" d="M45 24h5v8h4v25h-4v8h-9v3H23v-4h17v-8h5z"/><path fill="currentColor" d="M19 25h9v8h-9zM35 43h11v9H35zM17 51h7v7h-7z"/><path fill="#fffdf2" d="M23 13h5v8h-5z"/>${n>0?'<path d="M32 7v12h-5v11h9v10" fill="none" stroke="#17203b" stroke-width="3"/>':''}${n>1?'<path d="M36 40H21v8H11" fill="none" stroke="#17203b" stroke-width="3"/>':''}${n>2?'<path d="M36 40h11v-7h7" fill="none" stroke="#17203b" stroke-width="3"/>':''}${n>3?'<path d="M36 40v14h-5v12" fill="none" stroke="#17203b" stroke-width="3"/>':''}</svg>`;
  }
  function render() {
    const o = G.FirstPartner.ensure(G.DB.save);
    $('first-ready').classList.toggle('hidden', !!o.begun);
    $('first-offer').classList.toggle('hidden', !o.begun);
    const grid = $('first-grid');G.UI.disposeSprites?.(grid);grid.replaceChildren();
    o.ids.forEach((dex, i) => {
      const issued=G.PlayerRoster?.resolve(dex)||dex;
      const open = o.cracks[i] === G.FIRST_PARTNER.taps, mon = G.DEX_BY[issued];
      const type = G.FirstPartner.typeOf(dex); // Original offer type and selection rules stay unchanged.
      const pod=String(i+1).padStart(2,'0');
      const selected=o.selected===i;
      const name=G.HaloVisuals?.label(issued)||mon.name;
      const typeNames=mon.types.map(t=>G.U.TYPE_NAME[t]||G.L('type.'+t));
      const b = document.createElement('button');
      b.type = 'button';b.className = 'first-egg' + (open ? ' hatched' : '') + (selected ? ' selected' : '');
      b.dataset.egg = i;b.dataset.sfx = 'none';b.style.setProperty('--egg-color', G.U.TYPE_COLOR[type]);
      b.setAttribute('aria-pressed', String(selected));
      const action=open ? (selected ? G.L('first.selected') : G.L('first.select',name)) : G.L('first.crack', pod, o.cracks[i], G.FIRST_PARTNER.taps);
      b.setAttribute('aria-label',[name,typeNames.join(', '),action].join(' · '));
      const art = document.createElement('div');art.className = 'first-art halo-cryo-art';
      const locked=G.UI.armorLocked(issued,G.DB.save);
      if(selected && open){
        const actor=G.UI.spriteCanvas(issued,84,100,{lively:true,fitContent:true,targetHeight:92,steady:true,fitAliasInk:true,silhouette:locked});
        actor.classList.add('halo-cryo-selected-actor');actor.setAttribute('aria-hidden','true');art.append(actor);
      }else{
        const chamber=document.createElement('div');chamber.className='halo-cryo-pod'+(open?' revealed':'');
        const podArt=document.createElement('img');const stage=Math.round(4*o.cracks[i]/G.FIRST_PARTNER.taps);podArt.src='assets/halo/cryo/'+(stage===2?'pod-2-silhouette.png':'pod-'+stage+'.png');podArt.alt='';podArt.className='halo-cryo-frame';chamber.append(podArt);
        if(open){const actor=G.UI.spriteCanvas(issued,64,88,{lively:true,fitContent:true,targetHeight:72,steady:true,silhouette:locked});actor.classList.add('halo-cryo-actor');actor.setAttribute('aria-hidden','true');chamber.append(actor);}
        art.append(chamber);
      }
      if(open&&locked)art.insertAdjacentHTML('beforeend',G.UI.armorLock());
      b.appendChild(art);
      const title=document.createElement('b');title.textContent=name;b.append(title);
      const sub=document.createElement('span');sub.className='first-egg-sub halo-cryo-type-tags';sub.innerHTML=G.UI.typeChips(mon.types);b.append(sub);
      b.onclick = e => {
        if (G.DB.save.partner || saving) return;
        if (!open) {
          o.cracks[i]++;
          G.Audio.sfx(o.cracks[i] === G.FIRST_PARTNER.taps ? 'reveal' : 'break');
        } else o.selected = i;
        const ok = persist();render();
        if (!ok) $('first-confirm').disabled = true;
        const next = grid.querySelector(`[data-egg="${i}"]`);
        next.classList.add('tapped');
        if (e.detail === 0) next.focus({ preventScroll: true });
      };
      grid.appendChild(b);
    });
    $('first-status').textContent = o.selected == null ? G.L('first.choose') : G.L('first.chosen', (G.DEX_BY[G.PlayerRoster?.resolve(o.ids[o.selected])||o.ids[o.selected]].name));
    $('first-confirm').disabled = o.selected == null;
    G.SelectionKeys?.schedule();
  }
  return { init, start };
})();

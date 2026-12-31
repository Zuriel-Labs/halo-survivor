/* Local egg rewards. Pure operations accept a save and RNG for headless tests. */
G.Eggs = (() => {
  let rolled = 0, cargo = [], judgment = false;
  function ensure(save) {
    if (!save.eggs) save.eggs = { slots: [], hatched: [], waiting: [] };
    const state = save.eggs;
    // Format migration is per pod: preserve the exact legacy fraction, even if a
    // mixed-version server already deposited a legacy gift in a migrated save.
    // Existing kills always win, and pending revealed rewards are never re-granted.
    for (const queue of ['slots', 'ready', 'waiting']) {
      if (!Array.isArray(state[queue])) state[queue] = [];
      for (const egg of state[queue]) {
        if (!egg || !Object.hasOwn(G.EGG_TIERS, egg.tier)) continue;
        const def = G.EGG_TIERS[egg.tier];
        const value = Number.isFinite(egg.kills) ? egg.kills
          : Number.isFinite(egg.steps) ? egg.steps / def.legacySteps * def.kills : 0;
        egg.kills = Math.max(0, Math.min(def.kills, value));
        delete egg.steps;
      }
    }
    if (!Array.isArray(state.hatched)) state.hatched = [];
    return state;
  }
  // The tier whose rarity pool contains this species, so a gift egg takes as long as any egg of that rarity.
  const tierFor = dex => Object.keys(G.EGG_RARITIES).find(t => G.EGG_RARITIES[t].includes((G.DEX_BY[dex] || {}).rarity)) || 'rare';
  /* Gift egg (1.2 mail): it hatches exactly fixedDex, shiny when asked and possible. Goes to a free slot or waits for one. */
  function gift(save, dex, shiny = false) {
    if (!G.DEX_BY[dex]) return false;
    const state = ensure(save), egg = { tier: tierFor(dex), kills: 0, fixedDex: dex, fixedShiny: !!shiny };
    if (state.slots.length < G.EGGS.slots) state.slots.push(egg); else state.waiting.push(egg);
    return true;
  }
  /* Ghost Night Dark Egg: like a gift egg it takes a free slot or waits in the queue, so a full incubator never loses it. */
  function giftDark(save, shinyX = 1) {
    const state = ensure(save), egg = { tier: G.EGG_DARK.tier, kills: 0, kind: 'dark', shinyX: Math.max(1, Number(shinyX) || 1) };
    if (state.slots.length < G.EGGS.slots) state.slots.push(egg); else state.waiting.push(egg);
    return true;
  }
  function weighted(entries, rng) {
    let n = rng() * entries.reduce((sum, [,w]) => sum + w, 0);
    for (const [value, weight] of entries) { n -= weight; if (n < 0) return value; }
    return entries[entries.length - 1][0];
  }
  function begin() { rolled = 0; cargo = []; judgment = false; }
  function rollEgg(source, rng = Math.random) {
    const rule = G.EGG_SOURCES[source];
    if (!rule || rolled >= G.EGGS.perRun || rng() >= rule.chance) return null;
    rolled++;
    return { tier: weighted(Object.entries(rule.odds), rng), kills: 0 };
  }
  function drop(source, x, y) {
    const egg = rollEgg(source);
    if (egg) G.Pickups.drop('egg', x, y, egg.tier);
    return egg;
  }
  function collect(tier) {
    if (G.EGG_TIERS[tier] && cargo.length < G.EGGS.perRun) cargo.push({ tier, kills: 0 });
  }
  function deposit(save, egg) {
    const state = ensure(save);
    if (state.slots.length < G.EGGS.slots) { state.slots.push({ tier: egg.tier, kills: 0 }); return 0; }
    const refund = G.EGG_TIERS[egg.tier].refund;
    save.coins += refund;
    return refund;
  }
  function finish(save, earned) {
    let refund = 0;
    for (const egg of earned || cargo) refund += deposit(save, egg);
    if (!earned) cargo = [];
    return refund;
  }
  function hatch(save, tier, rng = Math.random, egg = null) {
    save.owned ||= {}; save.shiny ||= {};
    if (egg && egg.fixedDex && G.DEX_BY[egg.fixedDex]) {const d=G.PlayerRoster?.resolve(egg.fixedDex)||egg.fixedDex;return grant(save,G.DEX_BY[d],!!egg.fixedShiny&&G.Sprites.hasShiny(d));}
    const dark = egg && egg.kind === 'dark';
    const roster=G.PlayerRoster?.records||G.DEX;
    const pool = dark ? roster.filter(p => !p.leg && (p.types || []).some(t => G.EGG_DARK.types.includes(t)) && G.SPRITE_META[p.dex])
      : roster.filter(p => G.EGG_RARITIES[tier].includes(p.rarity) && G.SPRITE_META[p.dex]);
    const mon = weighted(pool.map(p => [p, save.owned[p.dex] ? 1 : G.EGGS.newWeight]), rng);
    let shiny = rng() < G.EGGS.shinyOdds * (dark ? egg.shinyX || 1 : 1) && G.Sprites.hasShiny(mon.dex);
    // Match gacha's duplicate-shiny reroll within the permitted rarity pool.
    if (shiny && save.shiny[mon.dex]) {
      const missing = pool.filter(p => G.Sprites.hasShiny(p.dex) && !save.shiny[p.dex]);
      if (missing.length) return grant(save, missing[Math.floor(rng()*missing.length)], true);
      shiny = false;
    }
    return grant(save, mon, shiny);
  }
  function grant(save, mon, shiny) {
    const copy = G.Copies.add(save, mon.dex, shiny, 'egg');
    const refund = copy.recycled ? G.Gacha.REFUND[mon.rarity] * (shiny ? 3 : 1) : 0;
    save.coins += refund;
    return { dex: mon.dex, rarity: mon.rarity, shiny, isNew: copy.isNew, refund, copies: copy.copies, recycled: copy.recycled, invested:copy.invested===true, stars:copy.stars };
  }
  // Only the existing reward settlement calls this. All pods active at a
  // credited kill receive that kill; queued pods take newly freed slots before
  // subsequent kills, never the kill which completed the preceding pod.
  function advance(save, kills, rng = Math.random) {
    if (!Number.isFinite(kills) || Math.floor(kills) <= 0) return [];
    const state = ensure(save), results = [];
    let remaining = Math.floor(kills);
    function refill() {
      for (const queue of [state.ready, state.waiting]) {
        while (queue.length && state.slots.length < G.EGGS.slots) state.slots.push(queue.shift());
      }
    }
    refill();
    while (true) {
      const active = state.slots.filter(e => e && Object.hasOwn(G.EGG_TIERS, e.tier));
      if (!active.length) break;
      const next = Math.min(...active.map(e => Math.max(0, Math.ceil(G.EGG_TIERS[e.tier].kills - e.kills - 1e-9))));
      const credit = Math.min(remaining, next);
      for (const egg of active) egg.kills += credit;
      remaining -= credit;
      const completed = active.filter(e => e.kills + 1e-9 >= G.EGG_TIERS[e.tier].kills);
      if (!completed.length) break;
      for (const egg of completed) {
        // Research pods always recover their species and are never variant;
        // mail gifts carry fixedShiny and otherwise use the native hatch pool.
        const research = egg.fixedDex && egg.fixedShiny === undefined && G.DEX_BY[egg.fixedDex];
        results.push(research ? Object.assign(grant(save, research, false), { research: true }) : hatch(save, egg.tier, rng, egg));
      }
      state.slots = state.slots.filter(e => !completed.includes(e));
      refill();
    }
    state.hatched.push(...results);
    return results;
  }
  function noteJudgment(pl) {
    // The cinematic teleports the hero and clears pickups. Reward at the destination.
    if (!judgment && G.Judgment.active && !G.Judgment.cinematic) { judgment = true; drop('judgment', pl.x, pl.y); }
  }
  return {
    captureSolo() { return {rolled,cargo,judgment}; },
    restoreSolo(s) { ({rolled,cargo,judgment}=s); },
     gift, giftDark, ensure, begin, rollEgg, drop, collect, deposit, finish, hatch, advance, noteJudgment,
    get rolled() { return rolled; }, get cargo() { return cargo.slice(); } };
})();

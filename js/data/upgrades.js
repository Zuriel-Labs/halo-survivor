/* Lab upgrades (1.1): permanent, account-wide, bought with stardust between runs (save.lab). The first 13 keep
 * the ids and maximums of 1.0 and its prices, except Repertoire (raised after the owner's playtest; the 1.0 price
 * is in PRICE_10); perks() returns the lab group for systems/stats.js plus run allowances. */
G.Upgrades = (() => {
  const LIST = [
    { id: 'hp',     icon: 'heart', name: G.L('text.ef2e3da5a9'),      unit: G.L('text.7e2fcfe509') },
    { id: 'atk',    icon: 'fist', name: G.L('text.4ab4a49638'),         unit: G.L('text.dfa0629ef3') },
    { id: 'spd',    icon: 'boot', name: G.L('text.d99004fc40'),        unit: G.L('text.53747fb88b') },
    { id: 'cd',     icon: 'clock', name: G.L('text.f039761754'),       unit: G.L('text.0be100e8ca') },
    { id: 'def',    icon: 'shield', name: G.L('text.3b757df763'),         unit: G.L('text.67a7295531') },
    { id: 'regen',  icon: 'sprout', name: G.L('text.772f39cdc8'),       unit: G.L('text.9f13d16726') },
    { id: 'magnet', icon: 'magnet', name: G.L('text.0ef25ed531'),           unit: G.L('text.0bee89a801') },
    { id: 'xp',     icon: 'book', name: G.L('text.d7158d1ecf'),      unit: G.L('text.e2a8a80be7') },
    { id: 'coins',  icon: 'coin', name: G.L('text.ee6b121d47'),        unit: G.L('lab.goldUnit') },
    { id: 'moves',  icon: 'cards', name: G.L('text.83a4e8efdf'),     unit: G.L('text.50c3a2ab56') },
    { id: 'crit',   icon: 'star', name: G.L('text.3f86719031'),  unit: G.L('lab.critUnit') },
    { id: 'reroll', icon: 'up', name: G.L('text.6835ec26f4'), unit: G.L('text.dc4d7cfdba') },
    { id: 'ban',    icon: 'ban', name: G.L('text.aebf26bacd'),           unit: G.L('text.0cda79e45f') },
    // Added in 1.1.
    { id: 'luck',    icon: 'shiny', name: G.L('lab.luck'),    unit: G.L('lab.luckUnit') },
    { id: 'skip',    icon: 'flag',  name: G.L('lab.skip'),    unit: G.L('lab.skipUnit') },
    { id: 'choice4', icon: 'cards', name: G.L('lab.choice4'), unit: G.L('lab.choice4Unit') },
    { id: 'revive',  icon: 'berry', name: G.L('lab.revive'),  unit: G.L('lab.reviveUnit') },
    { id: 'archive', icon: 'ball',  name: G.L('lab.archive'), unit: G.L('lab.archiveUnit') }
  ];
  const BY = {};
  for (const u of LIST) { Object.assign(u,G.ArmoryEconomy.by[u.id]); BY[u.id] = u; }

  /* Base prices that changed after 1.0. The one-time 1.1 migration of per-species levels (Eco.migrate) counts the
     dust a 1.0 save really paid, so its refund does not grow with a later price. */
  const cost=G.ArmoryEconomy.cost, spent=G.ArmoryEconomy.spent;

  /* Convert purchased levels into the lab group and run allowances. Same per-level effects as 1.0. */
  function perks(levels = {}) {
    // Clamp to the configured maximum even if a browser save was edited.
    const L = id => Math.max(0, Math.min(BY[id].max, Math.floor(+levels[id] || 0)));
    return {
      lab: {
        hp: L('hp') * 8,
        dmg: L('atk') * 0.04,
        spd: L('spd') * 0.03,
        cdr: L('cd') * 0.03,
        reduce: L('def') * 0.02,
        regen: L('regen') * 0.2,
        pickup: L('magnet') * 0.12,
        xp: L('xp') * 0.05,
        gold: L('coins') * 0.08,
        crit: L('crit') * 0.03,
        luck: L('luck') * 5
      },
      startMoves: 1 + L('moves'),
      rerolls: L('reroll'),
      bans: L('ban'),
      skips: L('skip'),
      choices: L('choice4'),
      revive: L('revive'),
      archive: L('archive')
    };
  }

  return { LIST, BY, cost, spent, perks };
})();

/* Unified Armor Upgrade catalog: all paid ranks share one map. The ten stat
 * effects stay in the species group; former Lab-exclusive run perks are applied
 * separately through Economy. Historical per-armor records remain read-only. */
G.SpeciesUpgrades = (() => {
  const A=G.ArmoryEconomy, LIST=A.ids.map(id=>G.Upgrades.BY[id]), BY=G.Upgrades.BY;
  const {cost,spent,level,accountLevels}=A;
  function ensureAccount(save){return save.armorUpg=accountLevels(save);}

  /* Convert levels into the species stats group; same per-level effects as the Lab's stat upgrades. */
  function perks(levels = {}) {
    const L = id => level(levels, id);
    return {
      species: {
        hp: L('hp') * 8,
        dmg: L('atk') * 0.04,
        spd: L('spd') * 0.03,
        cdr: L('cd') * 0.03,
        reduce: L('def') * 0.02,
        regen: L('regen') * 0.2,
        pickup: L('magnet') * 0.12,
        xp: L('xp') * 0.05,
        gold: L('coins') * 0.08,
        crit: L('crit') * 0.03
      }
    };
  }

  return { LIST, BY, cost, spent, level, perks, accountLevels, ensureAccount };
})();

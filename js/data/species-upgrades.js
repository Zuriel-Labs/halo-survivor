/* Species upgrades (1.15): permanent stat levels for one species, bought with stardust on the Upgrades screen and
 * stored in save.speciesUpg[dex]. Everyone starts at zero: the 1.0 levels in save.pupg stay in the save unapplied. They stack with the account Lab as the separate `species` group of systems/stats.js.
 * The ten stat upgrades keep the 1.0 maximums, prices and per-level effects; only the currency is stardust.
 * Account upgrades (moves, reroll, ban and the 1.1 additions) stay in the Lab. Names and icons are the Lab's. */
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

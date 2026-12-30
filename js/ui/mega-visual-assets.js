// Approved transparent icon URLs shared by menu, HUD and presentation. No entitlement or effect logic.
G.MegaVisualAssets = (() => {
  const kinds = Object.freeze({ universal: 'universal', 'regional:kanto': 'forerunner-outpost', 'regional:johto': 'installation-04', 'regional:hoenn': 'reach', 'regional:sinnoh': 'silent-cartographer', 'regional:unova': 'new-mombasa', 'regional:kalos': 'high-charity', 'regional:alola': 'delta-halo', 'regional:paldea': 'requiem' });
  const sizes = new Set([24, 32, 48]);
  const stone = (type, size = 32) => Object.hasOwn(kinds, type) && sizes.has(size) ? `assets/mega/modules/${kinds[type]}-${size}.png` : null;
  return Object.freeze({ stone, universal: (size = 32) => stone('universal', size), arrow: 'assets/ui/mega-evolution-arrow.png' });
})();

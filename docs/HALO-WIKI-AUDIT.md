# Halo Survivor Field Manual audit

Baseline: deployed pristine-reskin commit `772dda6e`. The 88 existing English static wiki pages remain the original source structure; the new chart repairs original navigation to a previously absent type chart route. No changes to gameplay, saves, combat, account APIs, or routes outside the wiki were made by this work.

## Visible terminology and assets

- Field Manual navigation, headings, help, guide content, descriptions and search use Halo presentation: combatants/Spartans, armor refits, requisitions, service variants, equipped modules, field credits, requisition credits, and MJOLNIR Overcharge. Source-specific identities use stable numeric display designators; 966 source identities remain. Combat class and rarity names match the runtime's explicit alias catalog, and all mapped weapon names, Mk II upgrades and equipment labels derive from the same runtime alias keys and original English locale—not independently invented names.
- Original HTML IDs, filters, query/route identifiers and link anchors remain. The artifact generation script operates on text nodes and semantic display attributes, not source scripts, original IDs or numeric gameplay values.
- All 1,225 originally themed portrait/icon assets were redirected to generated Halo art already checked into the project; 2,970 navigation icons likewise use supplied Halo images. Art is provisional: repeated visual families do not imply each roster entry has unique original character art yet. Core guide layout and controls remain native.
- 37 individual historical updates and their source archive/index remain as clearly labeled original-engine history. They are not published as Halo release notes or a promise of service availability. Credits accurately reference PokéTide and Mnilax as upstream source; copyright/fan project attribution remains separate.
- Hosted guides have explicit availability warnings. The local wiki's original source is English; no original localized static wiki pages were found. Runtime locale/menu changes are handled separately.
- The type chart was linked by the original Field Manual but absent from this checkout. The new `/wiki/types/` route renders all 18 class interactions plus five weather kinds directly from unchanged G.Types and G.Weather runtime constants; it supplies exact multiplier data, not a new combat model.

## Verification

Regeneration: `python3 wiki/.build/retarget.py && python3 wiki/.build/type-chart.py` after the runtime theme dictionary is available. Audit: `python3 wiki/.build/audit.py`.

- 88 existing HTML pages, 46 existing tables, 1,765 table rows; 645 search index records; 37 archive articles. Source-to-output control/filter/anchor structure and numeric cell comparison: no differences. No unresolved internal wiki path or missing local image files.
- Visible main-text scan across all non-archive pages: zero occurrences of the audited source vocabulary (Pokémon, PokéTide, Pokédex, Mega, shiny, egg, hatch, gacha, species, trainer, stardust, evolution, partner, Poké Ball variants). The archive and source-credit footer are deliberate exceptions.
- Real Chromium, isolated loopback static server on Totodile: 11 pages loaded successfully (home, roster, Overcharge, combat classes, archive, weapons, equipment, missions, selection/refits, requisitions, profile). Search “Overcharge” returned 19 matching visible anchors; desktop 1280×760 and mobile 390×844 chart screenshots captured. Zero browser page errors or HTTP errors from local assets. This was not the production deployment.
- The Node artifact host must serve nested directory indexes under /wiki/ and include the new chart in its static allowlist/build. Deployment worker owns that integration and live verification; no public deployment or push was made here.

## Contextual description follow-up (baseline 261febb1)

The first audit checked franchise terminology, but original elemental damage phrases and some static display names were missed. This pass re-resolves original weapon row IDs, upgrade row links and normalized equipment keys against the runtime map instead of relying only on localized source labels. All 18 booster classes and weapon filter choices now match runtime labels (including Air support and Cryogenic), all 11 guide signature weapons match the shared explicit signature registry, and weapon/class terminology replaces legacy contextual move/type labels in the affected guides. Numeric damage, unlock, timing, counters, filters and links are preserved. Ground Pound is a deliberate canonical Halo weapon name, not a former-class leak.

Repeated real Chromium smoke test of the same 11 desktop routes and mobile chart passed; search returned 19 matching anchors; no JS or HTTP errors. Source-to-output structure/number checks remain unchanged. Dedicated contextual assertions in audit.py check all 18 booster descriptions, 18 weapon filter names, 11 signature names and old class tokens in visible article text and accessibility attributes (except clearly labeled upstream history and the valid Ground Pound name).

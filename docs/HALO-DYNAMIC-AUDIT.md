# Halo dynamic presentation audit
Baseline: pristine 772dda6e; presentation overlay loads after original catalogs and before the main game.

| Route/source | Coverage |
|---|---|
| Armory / selection / atlas / combat | All 18 native type IDs; 114 weapon names and Mk II evolution names. Direct descriptions of themed base moves retain native behaviors. Native level/evolution handlers keep original numbers and state. |
| Run items / laboratory | All 70 item IDs explicitly aliased. 18 original permanent upgrade labels. Descriptions and parameters remain native, with localization overlay. |
| Missions | Sixteen exact text-key fallbacks; type token uses the same display taxonomy; no changes to generation/claim/reward functions. |
| Achievements | Original categories and 44 fixed achievement-name mappings; dynamically named per-commander records. Collection, service variant, weapon upgrade and Overcharge descriptions use original goals. |
| Requisition | Five numeric rarity labels and nine banner names use mission/region presentation; original rates/pity/rules untouched. |
| Profile / legacy titles | Exact English legacy achievement-title aliases exposed via G.HaloDynamic.titleLabel. Existing saved values are not rewritten. Callers must use this helper where older saved/raw remote strings are displayed; other localized legacy titles may require aliases. |
| Rewards and supply caches | Reuse generated Halo PNGs for ticket, credit, variant, cache and revival icons. Items select generated art by rarity category. Map/canvas images only returned once decoded. Existing classes and dimensions retained. |
| Rift / Overcharge boss messages | Exact two original display-only role references use boss presentation name with original fallback. |

No ID, numerical rule, storage or save changes. Rarity-category equipment artwork is reused across entries; individually generated item illustrations remain a visual refinement. Companion overlays cover asset/localization changes. Hosted and historical profiles, freely authored user text, and event content may include historical wording; these should not be blindly rewritten. Internal identifiers and attribution remain intact.

Validation: dynamic-theme and both system display edits passed Node syntax checks. Static inventory confirms all 70 original item IDs and all 64 original base move IDs covered, with a 114-entry weapon alias map. Combined browser and gameplay verification belongs to the integration owner.

# Halo presentation localization audit

This reskin layers literal stable-key display copy over the existing catalog registry. It never changes gameplay identifiers, underlying recruitment/evolution/equipment logic, source dictionaries, or locale selection. Source attribution stays precise.

- Scope: 652 reviewed franchise-bearing keys across 12 supported catalogs, 7,824 literal values. Includes title/onboarding, home and navigation, role labels, recruitment, rarities, service variants, missions, collection, achievements, profile, trading, upgrade/equipment, settings and help labels.
- Roles are display-only; the 18 original internal type IDs and effectiveness relationships are retained.
- MJOLNIR Overcharge is the display name for the original temporary/permanent upgrade form mechanics. Names and variant suffixes are display-only.
- Non-English catalogs contain native role/navigation translations and selected native mission/profile phrases alongside themed English fallbacks where localized replacement was not confidently authored. This is not a complete professional localization of the entire 5,805-key upstream English catalog.
- Original release archive and upstream credit are distinct from Halo-specific release notes and first-launch cryo copy, which are supplied separately.
- Runtime-generated creature/equipment/mission identifiers and any literal markup outside the locale registry require the separate dynamic and DOM audits; this catalog alone does not guarantee zero original theme leaks.
- Validation: all 7,824 supplied values matched placeholder counts of their corresponding upstream keys; Node syntax and registry tests in all 12 locales passed, covering later registration precedence, late explicit extension, unchanged key preservation, and interpolation.

Load `js/data/halo-locales.js` immediately after `js/core/i18n.js`, before stable-key data modules. Use `G.HaloLocales.extend(language, values)` for deliberate late display overrides; downstream modules may detect authored keys through `G.HaloLocales.has(key)`.

# Pristine upstream reskin: alpha boundary and evidence

## Source and retained mechanics

The candidate branch starts at exactly 9148ca1c4bf37b126839cf6bd6e33936bdfe0d55 (also the inspected latest upstream HEAD). It does not merge the earlier reduced alpha. No upstream tracked files are deleted. The original UI markup, CSS layouts, native screen controllers, game flow, core simulation, original data IDs, region progression, all moves, original starter pools, maps, environment, gacha, upgrades, Lab, storage, research, events, rifts, map objects, supported modes, social modules and original feature flags remain. Changes are explicit presentation, hosting, own-account and safety boundaries.

The baseline versus candidate audit in real Chromium compares:
- **966** base Dex records and IDs with identical data excluding display name.
- **114** moves with identical data excluding display name.
- **966** original base sprite metadata records and **43** runtime form entries with byte-identical serialized content; original dimensions, frame durations, direction counts, foot anchors, collision and hover behavior are unchanged.
- **9** original region records with identical nonvisual fields, and exactly the same unlock gates (two initial regions, same progression thresholds and same original soon list).
- Original G.PROTO flags, full STARTERS and FIRST_PARTNER definitions, boss slots, MapObj.update, HudEco.price, Events.update and Ping.send function hashes match.
- Native menu structure and three groups (10 / 4 / 16 tiles) are retained. Same old default UI mode at 1280×800 and 844×390; original V2 UI setting still available. Labels may naturally reflow in the original responsive geometry.

## Visual aliases

All original source art stays in place. Four generated Spartan skins and one generated scout skin are used at rendering time as provisional replacements, preserving the original animation geometry by packing into the original cell. Six first-partner slots use four cosmetic skin families and retain their distinct original IDs, stats, traits, starting moves and reveal/confirm flow. The label suffix preserves a unique visual identity; full unique art has not been created for all 966 units. Special direct-path previews, historical upstream release notes, and the original wiki may contain upstream artwork/terminology until their independent re-theme is complete. All map slots and original gameplay are retained; the one generated card illustration is reused provisionally. Original color tokens are adapted without replacing map geometry or prop roles.

Initial original move display names are re-themed (e.g. ember appears as Plasma Rifle, water-gun as MA5 Assault Rifle). Original move IDs, projectile behavior, tuning, cooldowns, effects, upgrade ladders and the complete move catalog are intact; additional effects/labels and unique assets remain future artwork work. No new gameplay mechanic or balance change is implied.

## Local journey and hosted boundaries

The original local gameplay, collection, upgrades, gacha, progression, map objects and native menu screens run without the source author's live service. Original first-boss timing is 03:00. Test acceleration is isolated in browser tests, not production code. Native guest entry and native Google sign-in row are routed to this instance's independent Google/SQLite account service; separate local/account saves, revision fencing and explicit logout remain. Legacy reduced-alpha browser saves stay intact in the old storage keys; the pristine browser namespace copies and migrates on first use. Legacy reduced-alpha saves using synthetic player ID 2001 are migrated to original starter ID 4 while retaining existing compatible stats and any stored armor preference. Old synthetic equipment IDs are not silently presented as valid original weapons.

Original hosted-only functionality remains in source and follows its original local availability flags; it is not falsely wired to upstream services. Full co-op, ranking, matchmaking, social, hosted events, gifts, external linking and account deletion require their own implementation/configuration. The independent instance blocks unrelated API destinations and hosted service connections; no claim of live multiplayer or sign-in without appropriate credentials. Privacy copy describes actual alpha behavior, not the original service.

Native audio UI/trigger contracts remain silent pending authorized assets. No generated or protected soundtrack is loaded or played.

## Validation

Run node --test tests/halo-accounts.test.mjs for synthetic signed identities, Google protocol checks, revision and session fencing, separate saves and SQLite reopen. For real Chromium (synthetic account fixture only, never a Google login), from the repository:

    UPSTREAM_REF=9148ca1c4bf37b126839cf6bd6e33936bdfe0d55 SCREENSHOT_DIR=/tmp/halo-evidence CHROMIUM_PATH=/path/to/chromium node tests/halo-pristine-browser.mjs

The browser checks matched source/catalog hashes, native desktop/mobile UI, six original offers, account separation, native setting modes and original game path. Normal start is at 1×; only test time scaling and periodic health protection are used for the first boss, with actual earned upgrade choices and original boss scheduling, defeat/drop and result flow. No direct boss spawn, clock jump or production timing modification is used in this acceptance test. A separate real HTTP smoke verifies the self-hosted static and PWA paths, account settings and normal entry.

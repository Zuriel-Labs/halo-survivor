# Damage Boost — 0.3.30-alpha

Scope: issue #21, the Damage Boost effect-only entry, WPN005-E (`swords-dance`). The chosen V-0028 Standard Arrow uses the exact original 15×15 transparent pixel raster, SHA-256 `2e2e2b342b233297358fa75f443499cbbc8c05c0b4bfdaffa52259e40d602f3b`. The five visual options were privately reviewed separately; the selected correction places arrows at the armor ground origin rather than the body center.

The old generic ring and three generic sprites are replaced only for this move (not inherited Overcharge signatures). Native buff application and the six previous presentation RNG draws are retained. The five arrow positions preserve the approved horizontal, size and alpha pattern, with vertical starting offsets compressed to 0–4 world pixels near the feet. Each arrow rises 58 world pixels/sec and fades over 0.46 sec with the existing restorative ease. An independent 0.70 sec visual throttle keeps rapid casts readable without modifying buff timers. When a restorative stream is active, an extra 0.44 sec visual phase follows the ordinary and Repair Field offsets. A boost-first cast starts immediately at the feet; separate ground/body positions preserve the later restorative cues. Arrow particles are not part of player or saved-run state. Settings for hiding local attacks and friendly opacities remain applicable; the restorative particle pool is unchanged.

## Verification

- `tests/halo-damage-boost-vfx-browser.mjs`: actual game entry, synthetic guest, desktop and landscape touchscreen; exact earlier/candidate native buff mechanics, stack count, cooldown, attack multiplier, six RNG draws, saved-run codec, unrelated buff renders, green and Repair Field raster parity, ground origin/rise/fade, concurrent channels in both orders, hidden local attacks, repeated bounded arrows, and native automatic cast sequence.
- `tests/halo-damage-boost-release-browser.mjs`: release notes and unchanged Damage Boost Atlas entry at Full, Tablet Landscape, Tablet Portrait, Mobile Landscape, and the actual Mobile Portrait rotation gate.
- No player account, production save, combat stat change, or unrelated weapon changes.

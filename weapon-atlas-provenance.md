# Player Weapon Atlas · Guide 0.3.40

## Current Evidence
Production and Canary: 0.3.26-alpha, source `2a9eadf26ff91de19b8f1178c6efa57b5127b9e0`, source tree `b329db87cbe1931803ae7aa7051315fefe6fd826`, immutable live image `sha256:88f522fcdc1db87d143905c3b4598b0aa876cc2f3383fb776725587a1389d8a5` (built 2026-12-28T01:10:33Z). Both current environments share exact evidence; their selector context remains distinct. No game source, live saves, or deployment was changed for this Guide-only update.

## Exact Coverage
`G.Atlas.entries()` from the exact initialized runtime reconciles 114 base weapons, 109 refits and 35 visible player Overcharge signatures. The 36th raw signature is deliberately absent from the native Atlas because its form is preview/hidden; it is not relabelled playable. Four additional source-available direct damaging equipment effects are identified by the real RunItems and Combat hooks (contact thorns, periodic barb, burning knockout and slowed knockout). The remaining 66 run items modify stats, status, rewards, healing or other conditions, not independent slotted weapon motion. Enemy weapons are deferred.

Actual native selection PNGs are byte-identical to source assets (122 distinct PNGs across 262 items). Only observed engine projectile instances provide standalone projectile samples. Source effects rendered directly by special modules are represented by actual native effect still and motion rather than a guessed bullet or sprite. The original source move kind is retained; Overcharge displays the actual committed signature effect rather than treating its inherited base kind as independent firing evidence.

## Capture Method
In disposable synthetic browser contexts, the exact initialized game code drives the actual Player, Enemy, World, Combat, Projectiles, FX, and signature render paths. Native simulation advances at 60 Hz and a 640×384 canvas is sampled at 24 fps, then encoded as silent H.264 with native playback duration. Native real source actor assets, animation scheduling, directional projectile rendering and terrain are used. Manual-only dashes trigger the source manual cast function; Overcharge uses exact committed form binding, native target prerequisites, and lazy asset warm-up before recording. No gameplay rule is edited: controlled synthetic fixture positions and item trigger conditions establish isolated evidence.

The clips are representative recorded intervals at original speed; playback loops the recording rather than claiming every persistent effect is a seamless animation asset. Each starts paused. One selected motion at a time, accessible play/pause and position controls, reduced-motion support, and no autostart. All 262 video streams fully decode, with 21,059 decoded frames and at least 67 distinct frames per clip; native effect pixels verified on every row. There is no audio track.

## Stable References
The source key and WPN identifier mapping in weapon-atlas.json is append-only. Future captures must retain existing WPN identities for the same semantic weapon/form and allocate new IDs for newly available forms; do not renumber the list. The suffixes -S (weapon sprite), -P (observed standalone projectile), -E (actual rendered effect where no standalone sample was extracted), and -M (native motion) resolve to their exact visual panels. Search and clipboard support the weapon and qualified media reference; copying includes environment, game version, Guide version and source identity.

The original full Development Field Guide continues to use its exact existing current/legacy manifest, screenshot and reference records. Only the Guide version and entry link change; every previous capture, release and reference remains intact.

# Original Halo enemy animation art (36 families)

This review candidate preserves the user's approved 36 static four-view designs. It contains 252 original generated enemy animation sheets: Idle, Walk, Attack, Shoot, Charge, Hurt and Faint. The authored directional rows run Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft. All cells are 80×80 at anchor (40,64); actual ink heights range from 13 to 48 pixels, respecting the approved relative sizes. The Infection Form front approved still has ink ending at y63; its original pixels are preserved rather than shifted. All other final cells are foot/ground aligned at y64. 5 families have two genuine distinct idle poses in all eight directions; 31 use one stable Idle frame. Non-idle sequences have multiple genuine, distinct authored poses in all eight directions, including reused neutral poses where natural for strides and recovery. These are discrete generated key poses, not hand-rigged interpolation.

Static reference review remains unchanged. All 144 approved cardinal Idle frames match the accepted original pixels exactly. New directional and action pixels were generated using the approved references, with native nearest-pixel normalization, palette matching, adaptive cutout gutters and targeted actual generated corrections for malformed or reversed poses. Correctly generated poses may be reorganized into their actual facing row, never mirrored for asymmetric gear. Final full native manifest is in `docs/halo-enemy-animation-manifest.json`, with frame counts and SHA-256 for every sheet. The independent native sprite review ZIP and animated gallery contain the exact same images.

## Preserved mechanics

The renderer uses presentation-only alias metadata, separate from original SpriteCollab/native simulation metadata. Original 966 IDs, all gameplay stats, enemy role selection, native animation timing, hit radii, hover/terrain flags, wave/boss timing, nine region pools and unlock rules, 114 weapon slots, save and account identities remain intact. Original species and encounter mechanics are not removed, rewritten, or collapsed into a smaller gameplay catalog. Original faction generation mapping and actual runtime role select visual aliases deterministically; all original bodies remain mechanically distinct even when art is shared. Roles use matching visual families as far as the unchanged original behavior allows (some support roles use Engineer or Watcher equivalents). Monitor/Harbinger are special-encounter presentations, not added regular spawn mechanics. Monitor uses the original thirty-minute Judgment actor, retaining its collision radius, body height, damage and timing.

## Validation

- 36 actual native art families; 252 eight-direction sheets, 2,016 directional rows, 5,224 actual nonempty frame cells.
- 144 original approved cardinal stills pixel-exact; no clipping or duplicate-only action rows; all original approved height targets are retained.
- 25,116 deterministic identity/role/boss combination checks, all 36 aliases reached and no generic fallback.
- Six native randomized casts in each of all nine original missions: 2,268 existing encounter definitions and 270 existing bosses; all have an animated visual family.
- All 213 original first-boss eligible identities have a mapped animated family.
- Exact non-presentation gameplay/catalog hashes matched the pre-enemy 0.3 candidate on an isolated browser.
- Existing Monitor cinematic and arena actor confirmed using the original explicit test hook; original collision/body metadata verified. This is not a natural thirty-minute playthrough.
- Native first-boss scheduler and regular combat, original earned level-up, pause/results, and separate synthetic saves have passed local playthroughs; public rollout remains separate.

Original game audio remains silent pending authorized audio assets. This is unofficial generated fan artwork, not extracted Halo assets.

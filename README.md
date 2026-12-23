# Halo Survivor — alpha
PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide

Unofficial, non-commercial Halo fan game proof of concept on PokéTide's existing JavaScript engine, pinned to upstream commit 9148ca1c4bf37b126839cf6bd6e33936bdfe0d55. Original generated pixel-art hero and alien scout walk poses, sci-fi biome palette, local entry and four weapon behaviors and the original armor stat upgrades. No new simulation or combat engine. No monetization, franchise asset extraction or endorsement. Optional self-hosted Google account saves retain the local-only guest mode.

Download and unzip, then from this folder run **python3 -m http.server 8000 --bind 127.0.0.1**, open http://127.0.0.1:8000/ and press Deploy. WASD/arrows move, space dashes, escape pauses. On landscape mobile, use the original touch controls. Automatic attacks, waves, XP, upgrades, and original gameplay loop are retained. In this narrow alpha collection, rifts, map-object interactions, ranking, co-op, and unrelated events are disabled. All enemy variants share one original scout sprite family. This is a visual/gameplay test, not a complete game or release.

For self-hosted sign-in and durable, isolated account saves, see [Halo account deployment](docs/HALO-ACCOUNTS.md).

Halo © Microsoft Corporation. Halo Survivor was created under Microsoft's Game Content Usage Rules (https://www.xbox.com/en-US/developers/rules) and is not endorsed by or affiliated with Microsoft. Names and designs belong to their respective rights holders. The upstream license and notices are retained; this fan prototype is noncommercial.

The generated source atlas is assets/halo/generated-source-atlas.png, original fan-inspired art generated for this prototype, normalized to the eight-direction upstream grid. No upstream creature image files were copied into the alpha roster. Action frames are short derived versions of the three original poses; unique bespoke shooting/impact animation is future art work.

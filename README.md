# Halo Survivor

**[Play Halo Survivor](https://halo.eaglepass.io)** · **[Development Field Guide](https://zuriel-labs.github.io/halo-survivor/)**

PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide

Halo Survivor is an unofficial, noncommercial, Halo-inspired browser survival game built on a modified PokéTide engine. Choose your Spartan armor, survive enemy waves, automatically attack nearby threats, collect upgrades and equipment, and build stronger loadouts between runs.

## Play

- Solo missions and Endless mode are available in public Production.
- Move with keyboard or touch controls and dodge incoming attacks while weapons fire automatically.
- Guest progress is stored locally in the browser. Optional Google sign-in supports separate account saves that sync across devices.
- Co-op is in private Canary testing; it is not enabled in public Production. PvP is disabled.

The Development Field Guide identifies the current Production and Canary builds separately, with actual screenshots, searchable references, and copyable feedback context. The public game is the source of truth for play availability; the project is still in alpha.

## Source and development

This repository is a fork of PokéTide, with downstream Halo Survivor changes tracked separately from the original engine baseline.

| Branch | Purpose |
| --- | --- |
| [main](https://github.com/Zuriel-Labs/halo-survivor/tree/main) | Original engine baseline, plus this project landing page. |
| [alpha/pristine-reskin](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/pristine-reskin) | Halo Survivor reskin and independent account/backend source. |
| [alpha/halo-survivor](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/halo-survivor) | Earlier prototype. |
| [gh-pages](https://github.com/Zuriel-Labs/halo-survivor/tree/gh-pages) | Static Development Field Guide. |

The hosted game has its own release and deployment process; a public source branch's version file is not a guarantee of a matching live release. See the [Halo source documentation](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/pristine-reskin/docs) for branch-specific implementation and account-service notes. The [original engine documentation](docs/MAKE-YOUR-OWN-GAME.md) describes the upstream baseline, not current Halo Survivor gameplay.

## Attribution and licensing

The upstream credit above is required by [LICENSE](LICENSE) section 2 and must stay visible in every fork's README and in the About or Credits screen of every build. See [NOTICE](NOTICE). Keep all applicable component notices, including [CREDITS.md](CREDITS.md), [THIRD_PARTY/](THIRD_PARTY/), and [font licenses](assets/fonts/). Third-party licenses govern their respective files, including the [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) artists' CC BY-NC 4.0 sprites and portraits (noncommercial use only; credit the artists). Fonts are under the OFL. Pokémon is © Nintendo / Creatures Inc. / GAME FREAK inc.

Halo © Microsoft Corporation. This is an unofficial, noncommercial fan project, not endorsed by or affiliated with Microsoft. See Microsoft's [Game Content Usage Rules](https://www.xbox.com/en-US/developers/rules). Names and designs belong to their respective rights holders.

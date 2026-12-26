# Halo Survivor

**[Development Field Guide](https://zuriel-labs.github.io/halo-survivor/)**

PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide

Halo Survivor is an unofficial, noncommercial, Halo-inspired browser survival game built on a modified PokéTide engine. Choose your Spartan armor, survive enemy waves, automatically attack nearby threats, and collect equipment and upgrades between runs.

## Try the source locally

The Halo Survivor client is plain JavaScript, HTML and CSS. The documented alpha source supports anonymous play from a local static server without a hosted account service. To try the current public reskin source, use Git and Python 3:

```sh
git clone --branch alpha/pristine-reskin --single-branch https://github.com/Zuriel-Labs/halo-survivor.git
cd halo-survivor
python3 -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000/** on your own computer. This is the source snapshot, not a guarantee of the latest deployed release. Guest progress is stored locally in your browser. For self-hosted account sync, the independent same-origin Node 24 service is optional and needs your own Google OAuth client, separate secrets and persistent storage. No shared deployment or OAuth credentials are provided.

The [Development Field Guide](https://zuriel-labs.github.io/halo-survivor/) is documentation only: verified screenshots, release-specific terminology, searchable references and copyable feedback context. Features and availability vary by build; co-op is experimental, and PvP is disabled.

## Source and development

This repository is a fork of PokéTide, with downstream Halo Survivor changes tracked separately from the original engine baseline.

| Branch | Purpose |
| --- | --- |
| [main](https://github.com/Zuriel-Labs/halo-survivor/tree/main) | Original engine baseline, plus this project landing page. |
| [alpha/pristine-reskin](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/pristine-reskin) | Halo Survivor reskin and independent account/backend source. |
| [alpha/halo-survivor](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/halo-survivor) | Earlier prototype. |
| [gh-pages](https://github.com/Zuriel-Labs/halo-survivor/tree/gh-pages) | Static Development Field Guide. |

The [original engine documentation](docs/MAKE-YOUR-OWN-GAME.md) describes the upstream baseline, not current Halo Survivor gameplay.

## Attribution and licensing

The upstream credit above is required by [LICENSE](LICENSE) section 2 and must stay visible in every fork's README and in the About or Credits screen of every build. See [NOTICE](NOTICE). Keep all applicable component notices, including [CREDITS.md](CREDITS.md), [THIRD_PARTY/](THIRD_PARTY/), and [font licenses](assets/fonts/). Third-party licenses govern their respective files, including the [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) artists' CC BY-NC 4.0 sprites and portraits (noncommercial use only; credit the artists). Fonts are under the OFL. Pokémon is © Nintendo / Creatures Inc. / GAME FREAK inc.

Halo © Microsoft Corporation. This is an unofficial, noncommercial fan project, not endorsed by or affiliated with Microsoft. See Microsoft's [Game Content Usage Rules](https://www.xbox.com/en-US/developers/rules). Names and designs belong to their respective rights holders.

<h1 align="center">Halo Survivor</h1>

<p align="center"><strong>Awaken. Deploy. Survive.</strong></p>

<p align="center"><a href="https://zuriel-labs.github.io/halo-survivor/"><strong>Development Field Guide</strong></a> · <a href="#try-the-game-locally">Run locally</a> · <a href="#self-hosted-accounts">Self-host</a></p>

PokéTide by Mnilax (https://x.com/Mnilax). Original repository: https://github.com/Mnilax/poketide

Halo Survivor is an unofficial, noncommercial, Halo-inspired browser survival game. Equip your Spartan, deploy to the battlefield, dodge enemy waves, and strengthen your armor and weapons as the fight intensifies.

![A Spartan on a fully rendered Forerunner Outpost battlefield with enemies, glowing pickups, radar, weapon slots, and dash control.](docs/readme-media/battlefield.png)

*Actual native 0.3.23-alpha desktop guest gameplay, with the entire visible terrain settled.*

## Survive the field

- **Move and dodge:** navigate with the keyboard or landscape touch controls while your weapons attack automatically.
- **Level up:** collect experience, select new weapons and upgrades, and adapt your build to the enemies you encounter.
- **Pick your mission:** fight through mission regions or choose Endless survival.
- **Grow between runs:** collect armor variants and equipment, and spend persistent upgrades in the Armory and Lab.

![Animated gameplay: the Spartan moves around obstacles, attacks approaching enemies, collects drops and continues fighting.](docs/readme-media/combat.gif)

*Native gameplay recording, 6.5 seconds at normal game speed, captured from an isolated guest run. Setup was advanced before recording; no audio.*

## Command Deck and missions

The Command Deck brings together your equipped Spartan, mission selection, Armory, Requisition and records. Mission regions unlock as you progress.

![Command Deck showing the Spartan armor preview, amber Play button, Armory panels and service navigation.](https://zuriel-labs.github.io/halo-survivor/assets/Halo-0323-Production-desktop-deck.png)

![Choose a mission screen with selectable region cards, unlock requirements and a Start run button.](https://zuriel-labs.github.io/halo-survivor/assets/current-0323/core/mission.png)

## Build your loadout

Select rewards during a run to improve your offensive and defensive capabilities. The Armory lets you review your armor collection and passive characteristics; account-wide upgrades and the Lab improve future runs.

![Animated level-up: select an earned weapon reward, return to combat, and see the level-up effect.](docs/readme-media/level-up.gif)

*An actual earned level-up and return to combat, 4.8 seconds at normal speed.*

![Level-up choice cards showing weapon names, effects and selection controls.](https://zuriel-labs.github.io/halo-survivor/assets/current-0323/choices/desktop-levelup.png)

![Armory collection with armor tiles, rarity filters and a selected Spartan preview with statistics.](https://zuriel-labs.github.io/halo-survivor/assets/current-0323/core/armory.png)

### Unlock equipment

The UNSC Armory Terminal presents requisition results, with rarity and armor cards. Recover gear through play and strengthen your collection over time.

![UNSC Armory Terminal after a ten-requisition result, with ten distinct armor cards and rarity treatments.](https://zuriel-labs.github.io/halo-survivor/assets/current-0323/req/desktop-guest-ten-results.png)

### Explore the arsenal

The Field Atlas describes weapons, equipment and Combat Types to help you understand your build.

![Field Atlas Weapons screen with weapon icons, rarity filters and a detail pane.](https://zuriel-labs.github.io/halo-survivor/assets/current-0323/extras2/atlas-weapons.png)

*Menu and reward examples above are actual native 0.3.23-alpha isolated guest fixtures from the Development Field Guide, not speculative mockups. The guide separates Production and Canary and documents current and historical releases. Co-op is experimental; PvP is disabled.*

## Try the game locally

The Halo Survivor source uses JavaScript, HTML and CSS. The documented alpha branch supports anonymous play using a local static server. It is not a guarantee of the latest deployed build. Use Git and Python 3:

```sh
git clone --branch alpha/pristine-reskin --single-branch https://github.com/Zuriel-Labs/halo-survivor.git
cd halo-survivor
python3 -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000/** on your own computer. Move with the keyboard or use landscape touch controls. Guest progress remains in your browser.

## Self-hosted accounts

For optional Google sign-in and independent account progress, use the same-origin Node 24 backend in the Halo source branch. It requires your own OAuth client, secrets, persistent storage and HTTPS configuration. Install the locked server dependencies and configure your instance according to the [account-service documentation](https://github.com/Zuriel-Labs/halo-survivor/blob/alpha/pristine-reskin/docs/HALO-ACCOUNTS.md):

```sh
npm ci --prefix server
node server/halo-server.mjs
```

No shared deployment details or credentials are provided.

## Project structure

| Branch | Purpose |
| --- | --- |
| [main](https://github.com/Zuriel-Labs/halo-survivor/tree/main) | Original engine baseline with this project landing page. |
| [alpha/pristine-reskin](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/pristine-reskin) | Halo Survivor reskin and independent backend source. |
| [alpha/halo-survivor](https://github.com/Zuriel-Labs/halo-survivor/tree/alpha/halo-survivor) | Earlier prototype. |
| [gh-pages](https://github.com/Zuriel-Labs/halo-survivor/tree/gh-pages) | Static Development Field Guide. |


## Attribution and licensing

The credit above is required by [LICENSE](LICENSE) section 2. Keep the applicable notices in [NOTICE](NOTICE), [CREDITS.md](CREDITS.md), [THIRD_PARTY/](THIRD_PARTY/), and [font licenses](assets/fonts/). Third-party licenses control their respective files, including the [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) artists' CC BY-NC 4.0 sprites and portraits (noncommercial use only; credit the artists). Fonts are under the OFL. Pokémon is © Nintendo / Creatures Inc. / GAME FREAK inc.

Halo © Microsoft Corporation. This is an unofficial, noncommercial fan project, not endorsed by or affiliated with Microsoft. See Microsoft's [Game Content Usage Rules](https://www.xbox.com/en-US/developers/rules). Names and designs belong to their respective rights holders.

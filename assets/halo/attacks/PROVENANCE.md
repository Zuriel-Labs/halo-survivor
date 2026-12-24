# Attack art – original Halo fan-project assets

Generated with OpenAI ImageGen as one original, transparent 4×4 sprite atlas:
gold ballistic tracer, green plasma bolt, pink Needler crystal, cyan shock bolt,
olive fragmentation grenade, rocket, energy blade, hammer impact, red-hot laser,
cryo shard, toxin capsule, purple hardlight orb, EMP ring, explosive impact,
segmented shield, and deployable beacon. The prompt specified right-facing,
isolated silhouettes, crisp pixel-art clusters and no logos, no extracted
franchise art, no characters or scenery. Each cell was cropped to meaningful
alpha bounds and area-resampled into a 12–19 pixel image, with quantized color
and transparency, retaining the generated silhouette. Transparent data is RGBA.

The native rendering/shader and asset licenses retain upstream notices. These
new original fan-art files are not ripped Halo assets and are for the
noncommercial unofficial fan project. Gameplay, metadata, timing, casts,
hitboxes and ability definitions are not changed by the sprite adapter.
The independent Overcharge cinematics were inspected. Creature jaws in 248
and 319 baked frame packs were replaced by generated hardlight/hammer and cryo
sprites at the existing visual anchors (80 and 90 original frames; unchanged
timebase, dimensions, origin, and timing). Original assets remain preserved.
The 303 and 310 jaw pictures use hammer/shock effects; 303 hearts/stars use
shield/impact; 334 notes/plumes use EMP/shock; 354 talons and mouth use energy
blades and a beacon. The 530 actor uses adapted original generated Spartan
poses in its eleven native frame slots; 978 companion sprites use a beacon.
Native recipe timelines and 310 bite collision rectangles are preserved.
Neutral ordnance, streaks, debris, rings, light beams, ice sparkles, sonic
waves, lightning, portals, toxin clouds, tornadoes, and impact fields in
115, 142, 150, 208, 227, 229, 254, 282, 302, 362, 428, 448, 475, 491, 691,
701, 719, 780, 807, 94, and 978 were retained as readable sci-fi attack
telegraphs. Native warning geometry, range indicators, damage text, and all
accessibility settings remain. Some fallback art remains in the upstream
source, not removed or reconstructed. No audio was added.

Second ImageGen two-cell atlas: straight angular plasma sword and compact
blue plasma grenade; each cropped and alpha-area-resampled to 24×10 and
13×13 respectively. Pink Needler burst is a palette variant of the
original generated explosion sprite. The two specifically requested gameplay
variants are scoped to stable IDs bubble and mud-shot only: Needler impact
uses 40% of existing hit damage and embedded burst 60%; sticky grenades
reserve the original damage/pierce budget for detonation. Other IDs,
base data, status types, cooldown and unlock ladders are unchanged.

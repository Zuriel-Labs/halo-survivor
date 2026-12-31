# Curated Armor Art: Original Raster Pipeline

The 63 original sprite rigs interpret owner-selected silhouettes and palette details at the released native 32-pixel scale. No reference-board pixels or third-party game art were sampled. The original concept boards are not included.

The editable, 13-part voxel rig for every V-ID is under rigs/. Design specs, sculpting, pose animation and packing are included. The authoring pipeline uses MIT Ply2D at exact commit d375859b6950fd9b33c91dbf69a991bbf1e4a784, real VoxelVolume/export_part, hierarchy composition, shared depth-buffer volume rendering and outline passes. Its license is retained separately; the runtime does not load Ply2D.

In this folder, clone the public authoring tool and check out the pinned commit; Python requires NumPy, Pillow and the Ply2D tool's documented dependencies; Node 20+ is needed.

```sh
git clone https://github.com/danielwh2/ply2d.git ply2d
git -C ply2d checkout --detach d375859b6950fd9b33c91dbf69a991bbf1e4a784
python sculpt.py
node bake.mjs
python pack.py
```

These commands recreate the runtime output under output/assets/halo/sprites. The disposable raw intermediates are ignored. Each family contains 144 action/direction cells: 8 rows (Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft), Idle 1, Walk 4, Attack 3, Shoot 3, Charge 3, Hurt 2 and Faint 2 frames; separate 40x40 portrait. Canonical foot anchor is 16,31. The complete final verification checked all 9,072 cells, 504 PNGs and 819 linked parts across 63 distinct rigs. See manifest.json for exact runtime hashes.

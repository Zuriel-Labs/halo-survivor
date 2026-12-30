# Development Field Guide 0.3.50

Guide-only update for Issue #28. Game release 0.3.34-alpha is unchanged.

- Current navigation groups logical screens by actual in-game parent panel, then view/tab. Alternate historical/native captures remain discoverable rather than masquerading as separate controls.
- Verified related-view controls retain their original feedback IDs and open the applicable native capture separately, without changing the selected feedback reference.
- Exact phone-portrait rotation gate is an explicit fallback when a menu cannot be captured in that orientation.
- Seven previously omitted current views are now represented: Achievements, Profile, Equipment Storage empty/owned Service Variants and Armor Details, and Overcharge By Mission and Selected Mission Form.
- 150 original PNGs were captured in isolated synthetic guest Chromium fixtures on exact game commit 3e68c932f0d7807eb79adb8b16e0a1a7a38e0a61. Full, both Tablet orientations, and Mobile Landscape are represented; physical devices were not tested. No real accounts, player saves, or live game changes were involved. Production co-op and PvP remain disabled; independent non-co-op native UI is source-equivalent between current environments.
- Prior Guide 0.3.49 reviewed capture records, release evidence, screen IDs, and reference IDs remain unchanged. New guide-only reviewed sets retain the exact prior current sets as separate historical entries. The new manifest is verified by decoded SHA-256 before rendering.
- The hierarchy is supplemental navigation, not a claim that every possible interactive game-data permutation, external linked site, or unmeasured historical reference is captured.

Validation: stable catalog, prior capture byte/identity parity, reviewed release provenance, native profile applicability, and measured geometry. Browser tests cover exact current and legacy selection, panel/tab navigation, original and new image decoding, forward/reverse selection, feedback ID/capture copying and no page overflow at five representative viewport profiles.

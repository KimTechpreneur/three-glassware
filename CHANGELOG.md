# Changelog

Versions follow [semantic versioning](https://semver.org). Before 1.0, a minor version may change names. This page will say so when it does.

## Unreleased

- White numbers stay white where the surface of a dark liquid crosses them, also in narrow tubes

## 0.1.1, 31 December 2026

- Numbers stay readable on tilted glass when the liquid ends between a line and its number
- Liquid seen at eye level ends in one quiet line, without dots
- No stray dots of liquid along the mouth and in the lip of a tipped beaker
- Small numbers stand out better from salmon, green, orange and light blue liquid, also on a dark page, and where they stand half above the surface
- The upper rim of a curved surface is a clear line

## 0.1.0, 31 December 2026

- 14 items in real sizes, from a 1.5 mL dropper to a 2 litre round bottom flask, with marks in mL
- `OpenVessel`, for glassware from your own outlines
- `volume`, with the right height for the shape at any tilt
- `Pour`, which carries liquid as a stream or as drops, counts what misses in `spilled`, and starts over with `reset`
- The same pace of pouring on slow and quick computers, down to 2 frames a second
- Colours that mix as light through both liquids: yellow and blue give green
- `update`, which lets the surface swing when a vessel moves
- `Solution` and `contents`, for pH, indicators, solids and gas from what is dissolved
- `studio` light for glass and `Shade` for the bench, with coloured light through the liquid
- Components for React Three Fiber in `three-glassware/react`
- `Stand` with clamps, `TestTubeRack`, `Tripod`, `BunsenBurner` and `Hotplate`
- `Bubbles`, `Steam`, `Flame`, `Plume` and `Precipitate`
- `Hands`, to pick up, carry and pour with a mouse, a finger or the keyboard. Screen readers hear what happens, and `describe` adds your own words
- Errors that help: `new Beaker(300)` names the sizes there are

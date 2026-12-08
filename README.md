# Chromatic Dash

A rhythm-action Geometry Dash clone built with **ThemeCAD** perceptual OKLab color graphs and **Tartlet** adaptive procedural audio.

## Features

- **4 Classic Vehicle Modes**: Switch seamlessly via portals between **Cube** (rotational jump), **Ship** (hold-to-thrust flight), **Ball** (instant floor/ceiling gravity flip), and **Wave** (45° diagonal laser zig-zag).
- **Interactive Rhythm Obstacles**: Solid beveled platforms, spikes, spinning sawblades, Yellow/Pink Jump Pads, Yellow/Pink/Blue Gravity Jump Orbs, Gravity & Speed Portals (`0.8×`–`1.5×`), and 3 optional Prism Coins per level.
- **6 Hand-Crafted Levels**: *Stereo Prism*, *Chromatic Pulse*, *Gravity Flux*, *Hyper Wave*, *Polychrome Core*, and *Spectrum Finale*.
- **Practice Mode**: Toggle Practice Mode for automatic checkpoints (plus `Z` to drop / `X` to remove manual checkpoints).
- **ThemeCAD Live Color Graph**: 9 constraint-solved OKLab/OKLCH themes (`tokens.css` + `themes.js` + `theme-paths.js`) that morph smoothly across portals and speed changes while preserving WCAG contrast, with a **Lock Theme** accessibility toggle.
- **Tartlet Adaptive Soundtrack & Zero-Asset SFX**: 128 BPM electro-house Tartlet composition (`audio/soundtrack.tartlet`) whose foreground lead voice switches live with Cube/Ship/Ball/Wave modes, paired with procedural Web Audio SFX.

## Controls

- **Jump / Fly / Flip**: `Space`, `↑`, `W`, or Click/Touch (hold for continuous jumps, Ship thrust, or Wave ascent)
- **Pause**: `P` or `Escape`
- **Restart Attempt**: `R`
- **Practice Checkpoints**: `Z` (place) / `X` (remove)
- **Mute**: `M`

## Development & Verification

```bash
npm run solve:theme   # Re-solve ThemeCAD palettes -> tokens.css & themes.js
npm run solve:paths   # Re-generate ThemeCAD interpolation paths -> theme-paths.js
npm run check:audio   # Validate audio/soundtrack.tartlet (check + sanity)
npm test              # Run Playwright E2E test suite
```

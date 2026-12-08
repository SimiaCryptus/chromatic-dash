# Chromatic Dash

**A one-button rhythm platformer where the palette and synth soundtrack morph live with every portal you cross.**

## What is this?

Chromatic Dash is a side-scrolling precision platformer inspired by classic rhythm-action runners. Your icon races forward automatically through six hand-crafted gauntlets of spikes, beveled platforms, spinning sawblades, jump pads, mid-air orbs, and shimmering portals. With a single input—tap or hold—you leap gaps, boost off pads, fly through narrow corridors, flip between floor and ceiling, and thread diagonal laser tunnels.

Each level tracks your progress percentage, best run, attempt count, and three optional Prism Coins tucked along riskier lines. Crossing the finish beam clears the stage, while clipping any hazard shatters your icon and snaps you right back into the rhythm for the next attempt.

## The idea in brief

Rhythm platformers live on instant readability: at high speed you have fractions of a second to tell a safe ledge from a spike, a jump orb from a gravity portal, or a floor from a ceiling. Chromatic Dash treats color and sound as live instruments of that readability. Its palette drifts smoothly through a perceptual OKLab color graph as you pass through speed and mode portals, yet every intermediate hue is mathematically constrained to preserve crisp contrast between your icon, platforms, hazards, and background.

At the same time, its procedural 128 BPM soundtrack adapts to your current vehicle and speed—swapping foreground synth timbres when you shift from Cube to Ship, Ball, or Wave, and opening filters as you enter high-velocity stretches.

## Why it's interesting

- **Four distinct vehicle modes on one button.** Portals transform your movement on the fly:
  - **Cube** leaps in crisp, rotational arcs over spikes and onto platforms.
  - **Ship** glides through open air, rising while you hold and descending when you release.
  - **Ball** snaps gravity between the floor and the ceiling on every tap.
  - **Wave** carves razor-sharp 45° diagonals through tight corridors.
- **Interactive rhythm obstacles.** Chain together Yellow and Pink Jump Pads, Yellow, Pink, and Blue Gravity Orbs, gravity inverters, and speed portals ranging from `0.8×` cruise to `1.5×` Hyper velocity.
- **Six escalating stages.** Work your way from welcoming jumps to full-speed gauntlets:
  1. *Stereo Prism* (Easy) — Cube timing, jump pads, mid-air orbs, and your first Ship glide.
  2. *Chromatic Pulse* (Normal) — Fast portals, spinning sawblades, and gravity flips.
  3. *Gravity Flux* (Hard) — Ball-mode floor-to-ceiling runs synced to the beat.
  4. *Hyper Wave* (Harder) — Diagonal Wave tunnels and `1.5×` Hyper velocity stretches.
  5. *Polychrome Core* (Insane) — All four vehicle modes fused into a continuous gauntlet.
  6. *Spectrum Finale* (Demon) — Full Hyper speed with inverted Ship flight, Wave slaloms, and Ball flips.
- **Practice Mode with checkpoints.** Toggle Practice Mode to drop automatic checkpoints as you learn tricky sections, or press `Z` to place and `X` to remove manual checkpoints without resetting to 0%.
- **Live color drift—or locked palettes.** Watch the world glide across eleven perceptual themes as you hit portals, open the **Spectrum** menu to pick any theme directly, or enable **Lock Theme** for steady, drift-free colors.
- **Inspectable adaptive synth.** Open the **Synth** drawer at any time to see the live procedural soundtrack respond to your vehicle mode, altitude, gravity, and speed.

## Who might enjoy this

- Fans of *Geometry Dash* and other one-button rhythm platformers who want instant browser play with snappy restarts.
- Precision-platformer players who enjoy learning patterns, hunting all three Prism Coins per level, and pushing for clean 100% runs.
- Anyone curious about how perceptual color spaces and procedural Web Audio can react live to gameplay without sacrificing visual clarity.

## Playing a game

Use a single button to control every vehicle:

- **Jump / Fly / Flip:** `Space`, `↑`, `W`, or Click / Touch anywhere on the playfield (hold for continuous Cube jumps, Ship thrust, or Wave ascent).
- **Pause / Resume:** `P` or `Escape`.
- **Restart Attempt:** `R`.
- **Practice Checkpoints:** `Z` to place a checkpoint, `X` to remove the last checkpoint.
- **Mute / Unmute Audio:** `M` or the **Sound** button in the top bar.

Choose any of the six levels from the title overlay, toggle Practice Mode, or lock your preferred color theme from the top bar. Your selected level, Practice Mode state, and theme-lock preference live right in the page URL, so you can bookmark or share any setup directly. Everything runs natively in your browser with zero installs.

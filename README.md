# ⚙ Contraption Lab — The Incredible Machine Reimagined

A tactile, modern browser reimagining of the classic Rube Goldberg physics puzzle game **The Incredible Machine** — built with Matter.js, hand-illustrated Canvas 2D workshop art, and procedural Web Audio sound effects.

**[▶ Play Live on GitHub Pages](https://steffenbuenau.github.io/contraption-lab/)**

## Features

- **12 Handcrafted Campaign Puzzles** across 3 inventor chapters (*Apprentice Bench*, *Master Tinkerer*, *Grand Contraption*) — every single level is verified deterministically solvable with collectible Golden Workshop Stars and an optional **Blueprint Hint** overlay.
- **25+ Interactive Contraption Parts**:
  - **Balls & Props**: Basketball, Heavy Bowling Ball, Fuzzy Tennis Ball, Chrome Steel Ball, Helium Balloon, Wooden Dominoes, Wood Crate, Bowling Pins.
  - **Ramps & Mechanics**: Beechwood Ramps, Short Planks, Brick Blocks, Coiled Spring Trampoline, Pivoting Teeter-Totter, Motorized Conveyor Belt, Retro Pinball Bumper, Wired Trapdoor Hatch.
  - **Gadgets & Fun Elements**: Copper Wind Fan, Cast-Iron Brass Cannon, Bottle Rocket, Horseshoe Electromagnet, Flickering Candle Flame, Brass Thumbtacks, Paired Orange/Teal Pneumatic Warp Portals, Anti-Gravity Levitation Pad, and Cartoon Confetti Party Popper!
  - **Goals & Triggers**: Wired Brass Floor Switch, Woven Goal Basket, Resonant Brass Gong, and Golden Workshop Stars.
- **Freebuild Sandbox Mode**: Unlimited parts across all 4 categories, 3 ready-to-run Showcase Machines (*Grand Rube Goldberg Symphony*, *Pinball & Portal Arcade*, *Anti-Gravity Bowling Alley*), custom switch-to-device wiring channels (`A`, `B`, `C`), and **one-click URL hash sharing** (`#machine=...`).
- **Procedural Web Audio SFX**: Synthesized bounces, domino clacks, spring boings, pinball dings, cannon booms, rocket whooshes, balloon pops, portal warps, and brass gong resonance — zero external audio dependencies.

## Controls

| Action | Input |
| --- | --- |
| Place / Move Part | Drag from Parts Bin (or click to spawn) & drag on workbench |
| Rotate Part | Drag brass knob, Mouse Wheel, or `Q` / `E` / `R` |
| Flip Direction | `F` or click `⇄ Flip` |
| Remove Part | `Delete` / `Backspace` or click `🗑` |
| Run / Stop Machine | `Space` or click `RUN MACHINE` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Y` |

## Local Development & Verification

```bash
npm install
npm run test:levels   # Runs deterministic headless solver across all 12 campaign levels
npm run dev           # Starts local Vite dev server
npm run build         # Builds static bundle to dist/
```

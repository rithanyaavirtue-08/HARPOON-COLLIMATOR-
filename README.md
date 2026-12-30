# HARPOON COLLIMATOR

An interactive optical alignment and physics puzzle game set atop floating sky docks and suspension bridges beneath a gliding sky-whale. Operate dual harpoon winches, manage Verlet cable tension, focus particle beams through a variable collimator, track targets through moving fog, and synchronize optical apertures before time runs out.

---

## Levels & Game Modes

1. **Level 1 — Basic Beam Alignment**
   - Aim your winch and narrow the collimator beam to lock onto the Dock C Target Aperture.
2. **Level 2 — Dual Target System**
   - Operate dual winches and split beam pathways (`G`) through moving fog to align both sky target apertures.
3. **Level 3 — Moving Targets**
   - Track orbiting and patrolling airborne apertures (`Moving 1` & `Moving 2`) and hold precision collimation under a timer.
4. **Level 4 — Advanced Beam Puzzle**
   - Align 3 puzzle target apertures simultaneously within a 90-second countdown to maximize your target lock, precision collimation, and remaining-time score bonuses.

---

## Core Systems & Features

- **Cloud Dock Environment & Sky-Whale**: Multi-platform floating docks (`Dock A`, `Dock B`, `Dock C`, `North Float`), animated storm/fair-weather clouds, rope bridges, and a parallax sky-whale with mist trails.
- **Multi-Winch Controls**: Control Winch 1 (`W1`) or Winch 2 (`W2`) independently or switch active winch focus (`U`).
- **Verlet Cable & Tension Physics**: Dynamic swinging cable with `NORMAL`, `HIGH` (`>= 80%`), `CRITICAL` (`>= 94%`), and `SNAPPED` states, spark bursts, pulse effects (`Space`), automatic re-coupling, and manual cable reset (`T`).
- **Collimator & Split Particle Beams**: Smoothly narrow or widen beam spread, pulse energy waves, trim beam deflection (`Z`/`C`/`X`), and toggle Dual Pathway Split Beams (`G`).
- **Moving Fog & Visibility Warnings**: Drifting fog banks reduce distant target visibility and trigger low-visibility HUD alerts.
- **Timer, Score & Progress HUD**: Real-time countdown timer with urgent feedback (`<= 15s`), precision score tracking, per-target progress bars, and overall completion percentage.
- **Win / Lose & Menu System**:
  - **Main Menu**: Level selector (`Level 1`–`4`) and quick access to Mission Instructions.
  - **Instructions Overlay**: In-game rules and complete keybind reference.
  - **Pause Menu** (`P` / `Esc`): Freezes timers and active controls cleanly with Resume, Restart Level, Instructions, and Main Menu actions.
  - **Victory & Game-Over Screens**: Victory summary upon completing all target alignments; Game-Over screen when time expires (`0.0s`) or cable tension hits critical overload (`>= 94%`), with instant retry/restart.

---

## Controls

| Action | Keys / Mouse |
| --- | --- |
| Move Active Winch | `A` / `D` or `←` / `→` |
| Aim Beam / Winch | `Mouse` or `W` / `S`, `↑` / `↓`, `Q` / `E` |
| Collimator Focus (Narrow / Widen) | `N` / `M` (`[` / `]`) or `V` preset toggle |
| Toggle / Select Split Beam Pathways | `G` toggle split · `1` / `2` or `Tab` select · `J` / `L` aim Beam 2 |
| Fine Beam Trim / Reset | `Z` / `C` trim · `X` reset trim |
| Toggle Beam On / Off | `B` |
| Cable Reel / Slacken / Reset / Pulse | `R` or `Left-Click` reel · `F` or `Right-Click` slacken · `T` reset · `Space` pulse |
| Multi-Winch Control | `U` switch active winch · `I` / `O` move W2 · `H` / `K` aim W2 |
| Pause / Restart / Advance | `P` or `Esc` pause · `Backspace` restart · `Enter` continue on end screen |

---

## Project Structure

- `index.html` — Canvas host, mission HUD, target progress & tension panels, and Main Menu / Instructions / Pause / Victory / Game-Over modals.
- `style.css` — Atmospheric HUD, progress bars, danger alerts, and overlay modal styling.
- `game.js` — Complete sky, sky-whale, dock, winch, Verlet cable, collimator, beam, fog, target, timer, scoring, and UI controller logic.
- `test-environment.js` — Node verification suite (`22/22` suites covering Phases 1–20).

---

## Running Locally & Testing

Start any static HTTP server from the project root and open it in your browser:

```bash
python -m http.server 4173 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:4173/`.

Run syntax and automated tests with Node.js:

```bash
node --check game.js
node test-environment.js
```

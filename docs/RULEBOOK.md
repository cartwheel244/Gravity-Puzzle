# Gravity Puzzle — Rulebook v5.0 Specification

This document is the single source of truth for **Gravity Puzzle** sheet geometry, cross-paired hinge topology, dynamic `O_live(B)` validation, and automated QA verification.

## 1. Sheet Geometry & Coordinate Invariants
- **Dimensions:** Every puzzle consists of a Front (`Side A`) and Back (`Side B`) JPEG sheet at exactly **`1500 × 1500 px`** (`300 × 300 px` per tile across a `5 × 5` grid, `r, c ∈ {1..5}`).
- **Pre-Rotation:** Sheets are pre-rotated `+45°` so rendering the board at `-45°` inside the vertical V-frame aligns the horizon horizontally.
- **Back-Sheet Column Mirroring (`6 - c`):** For physical tile `T(r, c)`, `Side A` is cropped from `(r, c)` on Front, and `Side B` is cropped **pixel-upright (unmirrored horizontally)** from row `r`, column `6 - c` on Back.
- **V-Frame Lattice:** Diagonal coordinates `u = 5 - r` and `v = c - 1`. Sub-pixel screen center relative to bottom V-apex `(cx0, cy0)` with `h = S / √2`:
  - `x(u, v) = cx0 + (v - u) * h`
  - `y(u, v) = cy0 - (u + v) * h`
- **Locked Starter:** Physical tile `T(5,1)` is permanently anchored at the 6 o'clock bottom V-apex `(u=0, v=0)` showing `Side A` at `rotSteps = 0`.

## 2. Active 2-Zone, 4-Outcome Full Cartesian Topology (`{A, B} × {A, B}`)
- **`Z_shared` (15 twin tiles):** `(1,1),(1,2),(2,1),(2,2),(3,1),(3,2),(4,1),(4,2),(4,3),(4,4),(5,1)*,(5,2),(5,3),(5,4),(5,5)`.
  - Both `Side A` and `Side B` are identical (`MAE < 1.5`) and accepted at home `(r, c)` with `rotSteps === 0`.
- **`Z1` (4-tile Central Focal Diamond):**
  - State `A`: `(r, c)` → `T(r, c)` `Side A`
  - State `B`: `(3,3)` → `T(3,3)`, **`(2,3) ↔ (3,4)` cross-hinge**, `(2,4)` → `T(2,4)` (`Side B`)
- **`Z2` (6-tile Upper-Right Crown):**
  - State `A`: `(r, c)` → `T(r, c)` `Side A`
  - State `B`: **`(1,3) ↔ (4,5)` cross-hinge 1**, **`(1,4) ↔ (3,5)` cross-hinge 2**, `(2,5)` → `T(2,5)`, `(1,5)` → `T(1,5)` (`Side B`)

## 3. Hard Invariants (Automated 9-Point Verifier)
Run `npm run verify` (`.venv/bin/python scripts/verify_puzzles.py`) before every production web or mobile build. Every puzzle must report **`9/9 HARD PASS`**:
1. **Exact Dimensions:** `1500 × 1500 px` (`300 × 300 px`/tile) for both Front and Back.
2. **Shared Twin-Face Identity:** Max `MAE < 1.5` across all `15` `Z_shared` tiles.
3. **PUI (Perceptual Uniqueness Invariant) — Active Slots:** `MAD >= 25.0` and `pct(>25) >= 30.0%` between State A and State B in every active slot.
4. **PUI — Global Distinct-Tile Pairwise:** `MAD >= 25.0` across every distinct physical tile face pair.
5. **PLCI Law 1 (Full `2^K` Cartesian Zone Independence):** Outcome catalog contains all `2^K` combinations (`4` outcomes for 2-zone puzzles, zero sub-Cartesian pruning) and each outcome is a bijection of all 25 unique tiles.
6. **Outer-Zone Zero-Seam & Full-Bleed Perimeter:** Outer 6px edge has `<= 15%` white margin.
7. **PLCI Law 4 (Internal Zone-Seam Contrast):** Min cross-state seam `L2 >= 20.0 RGB` across internal zone borders.
8. **Outer 4-Corner Diamond Integrity:** Min corner standard deviation `>= 18.0`.
9. **PLCI Master Gate:** Exhaustive `251`-shape V-frame frontier rejection audit (`0` visual-match traps, min rejected `L2 >= 20.0 RGB`, excess `>= 8.0`) plus `1,000 / 1,000` unconstrained Monte Carlo playthroughs with zero dead ends.

### Mandatory Human Review Gate (Pre-Build & Pre-Deploy)
- **Review Outcome Images First:** Before building or deploying the web or mobile apps (production `dist/` build, Capacitor sync, APK rebuild, Drive upload, or deploy), present the rendered **all-outcome preview image** (`O1 (A, A)`, `O2 (B, A)`, `O3 (A, B)`, and `O4 (B, B)` in upright V-frame orientation) and wait for **explicit user approval**.
- Do not proceed with app builds or deployment until the user approves the outcome images (or after requested visual revisions are re-rendered, re-verified `9/9 HARD PASS`, and approved).

## 4. Active 7-Puzzle Registry
1. **Woodland Hollow (Monochrome)** — `/assets/woodland_hollow_gray_v2_front.jpg` | `/assets/woodland_hollow_gray_v2_back.jpg`
2. **Woodland Hollow (Color)** — `/assets/woodland_hollow_color_v2_front.jpg` | `/assets/woodland_hollow_color_v2_back.jpg`
3. **Secret City** — `/assets/secret_city_v2_front.jpg` | `/assets/secret_city_v2_back.jpg`
4. **The Clockwork Yuletide Manor** — `/assets/yuletide_manor_v2_front.jpg` | `/assets/yuletide_manor_v2_back.jpg`
5. **Midnight Belltower (New Year's Eve)** — `/assets/new_years_front.jpg` | `/assets/new_years_back.jpg` (all 4 outcomes read `12:00` Midnight)
6. **Paper-Lantern Tea Pavilion** — `/assets/paper_lantern_pavilion_front.jpg` | `/assets/paper_lantern_pavilion_back.jpg` (`/assets/paper_lantern_pavilion_manifest.json`)
7. **Hilltop Ice-Cream Train** — `/assets/hilltop_ice_cream_train_front.jpg` | `/assets/hilltop_ice_cream_train_back.jpg` (`/assets/hilltop_ice_cream_train_manifest.json`)

# Gravity Puzzle — Rulebook v5.1 Specification

This document is the single source of truth for **Gravity Puzzle** sheet geometry, cross-paired hinge topology, dynamic `O_live(B)` validation, cross-tile visual crossover, inside-edge zero-cropping checks, automated QA verification, and end-to-end puzzle creation.

## 1. Sheet Geometry & Coordinate Invariants
- **Dimensions:** Every puzzle consists of a Front (`Side A`) and Back (`Side B`) JPEG sheet at exactly **`1500 × 1500 px`** (`300 × 300 px` per tile across a `5 × 5` grid, `r, c ∈ {1..5}`).
- **Pre-Rotation:** Sheets are pre-rotated `+45°` clockwise so rendering the board at `-45°` inside the vertical V-frame aligns the horizon horizontally:
  - `T(1,1)` = 9 o'clock left vertex; `T(1,5)` = 12 o'clock top peak; `T(5,5)` = 3 o'clock right vertex; `T(5,1)` = 6 o'clock bottom V-apex.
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

## 3. Core Hard Invariants (Automated 9-Point Verifier)
Run `npm run verify` (`.venv/bin/python scripts/verify_puzzles.py`) before every production web or mobile build. Every active puzzle in `src/data/puzzleLibrary.ts` must report **`9/9 HARD PASS`**:
1. **Exact Dimensions:** `1500 × 1500 px` (`300 × 300 px`/tile) for both Front and Back.
2. **Shared Twin-Face Identity:** Max `MAE < 1.5` across all `15` `Z_shared` tiles.
3. **PUI (Perceptual Uniqueness Invariant) — Active Slots:** `MAD >= 25.0` and `pct(>25) >= 30.0%` between State A and State B in every active slot.
4. **PUI — Global Distinct-Tile Pairwise:** `MAD >= 25.0` across every distinct physical tile face pair.
5. **PLCI Law 1 (Full `2^K` Cartesian Zone Independence):** Outcome catalog contains all `2^K` combinations (`4` outcomes for 2-zone puzzles, zero sub-Cartesian pruning) and each outcome is a bijection of all 25 unique tiles.
6. **Outer-Zone Zero-Seam & Full-Bleed Perimeter:** Outer 6px edge has `<= 15%` white margin.
7. **PLCI Law 4 (Internal Zone-Seam Contrast):** Min cross-state seam `L2 >= 20.0 RGB` across internal zone borders.
8. **Outer 4-Corner Diamond Integrity:** Min corner standard deviation `>= 18.0`.
9. **PLCI Master Gate:** Exhaustive `251`-shape V-frame frontier rejection audit (`0` visual-match traps, min rejected `L2 >= 20.0 RGB`, excess `>= 8.0`) plus `1,000 / 1,000` unconstrained Monte Carlo playthroughs with zero dead ends.

## 4. Mandatory Cross-Tile Visual Crossover Invariant (All 40 Internal Borders × All Outcomes)
Mathematical seam rejection (`Check 9`) alone does **not** guarantee human assembly legibility: smooth sky/lighting gradients or tiny `2–8 px` edge specks can satisfy pixel-level `L2` rejection while leaving virtually zero recognizable visual crossover for a player scanning `~50–70 CSS px` tiles on mobile or desktop (`~5:1` downscale from `300 px`).

Every newly created or updated puzzle MUST provide **unmistakable, human-visible cross-tile visual landmarks** across **all 40 internal tile borders** (`20` `Z_shared ↔ Z_shared`, `4` `Z1 ↔ Z1`, `5` `Z2 ↔ Z2`, `4` `Z_shared ↔ Z1`, `3` `Z_shared ↔ Z2`, and `4` `Z1 ↔ Z2`) in **every one of the `2^K` outcomes** (`40 × 4 = 160` active internal border instances):
1. **Macro-Scale Cross-Border Landmarks on Every Seam:** Every internal `300 px` tile edge in `O1 (A,A)`, `O2 (B,A)`, `O3 (A,B)`, and `O4 (B,B)` must be crossed by clearly distinguishable visual structures — such as mountain ridges, rock fissures/strata, riverbanks, waterfalls, tree trunks/boughs, sculpted cloud formations, light shafts, rooflines, or textured landforms.
2. **Minimum Border Footprint Width (`>= 45 px` / `>= 15%` of tile edge):** Cross-border visual structures must span at least **`45 px`** along the `300 px` border (single broad landmark or multiple distinct features totaling `>= 45 px`), with primary matching cues inset at least `20 px` from 4-way tile corners. Pinpoint-only crossings (a lone `< 15 px` star tip, twig tip, or thin wire) are forbidden as the sole matching cue on any border.
3. **Minimum Bidirectional Penetration Depth (`>= 30 px` / `>= 10%` into BOTH adjacent tiles):** Any visual feature relied upon for tile matching must extend **at least `30 px` deep into both adjacent tiles** (`[edge - 30 px, edge]` and `[edge, edge + 30 px]`). Shallow "grazing" or "nipping" crossovers where a shape barely protrudes `2–12 px` across a border are invisible in the Field Tray and must either be pulled cleanly inside one tile or extended boldly (`>= 30–60 px`) across the border.
4. **Zero Featureless Sky or Flat-Gradient Dead-Seams (`Check 10` in `--strict` Creation Audit):** Pure uniform sky, smooth linear color/luminance ramps, empty mist washes, or featureless flat surfaces across an internal tile border are prohibited. Across all `160` internal `(outcome, border)` instances, evaluating linearly detrended `1 px` seam profiles `e_P(t), e_Q(t)` and deep interior collar profiles `s_P(t), s_Q(t)` averaged across `[4 px .. 30 px]` inside **both** adjacent tiles must satisfy:
   - **Deep Structure on Both Sides:** `min(std(e_P), std(e_Q)) >= 10.0`, `min(std(s_P), std(s_Q)) >= 10.0`, and detrended dynamic range `min(p95 - p5) >= 30.0` (linear detrending ensures smooth background gradients score `~0` and cannot pass without real visual features).
   - **Active Cross-Border & Deep Feature Span:** `>= 45 px` (`>= 15%` of the `300 px` border) where `|e_P(t)| >= 6.0` & `|e_Q(t)| >= 6.0` at the seam AND `>= 45 px` where `|s_P(t)| >= 6.0` & `|s_Q(t)| >= 6.0` across `[4..30 px]` deep inside both tiles.
   - **Cross-Border Seam Alignment Correlation:** `max_lag2_corr(e_P, e_Q) >= 0.70`, proving the visual landmark aligns coherently across the tile border.

## 5. Inside-Edge Zero-Cropping Invariant vs. Outside-Edge Full-Bleed Allowance
When generating, compositing, and packing outcome imagery, strictly distinguish between **outside perimeter edges** of the `5 × 5` puzzle and **inside tile edges** between adjacent tiles:

### 5.1 Outside Edges of the Puzzle (`20` Exterior Perimeter Tile Edges — Cropping IS Allowed)
- The `20` exterior tile edges along `r = 1` (top-left V-frame upper wall), `c = 1` (bottom-left V-frame wall), `r = 5` (bottom-right V-frame wall), and `c = 5` (top-right V-frame upper wall) form the outer diamond window frame of the artwork.
- **Cropping visual elements along the 4 outside edges of the puzzle is completely acceptable and encouraged.** Large landscape forms, mountain flanks, clouds, trees, foreground boulders, rivers, and architectural framing elements should bleed naturally off the outer diamond perimeter for full-bleed immersion and strong scale. Never shrink compositions inward away from the outer perimeter in a way that starves edge tiles of visual detail.

### 5.2 Inside Tile Edges of the Puzzle (`40` Internal Tile Borders × All `4` Outcomes — ZERO Cropping Strictly Enforced)
- Across **every one of the 40 internal tile borders** inside the puzzle, in **every assembled outcome (`O1`, `O2`, `O3`, `O4` = `160` border instances)**, **zero visual elements may ever be cropped, guillotined, severed, ghost-amputated, or abruptly terminated along a straight `300 px` grid line.**
- Every new puzzle MUST pass the following **5 Detailed Inside-Edge Zero-Cropping Checks (`IC-1` through `IC-5`)**:
  1. **`IC-1` — `Z_shared ↔ Z1` Boundary Audit (`4` borders: `(2,2)|(2,3)`, `(3,2)|(3,3)`, `(3,3)|(4,3)`, `(3,4)|(4,4)` across `O1..O4`):**
     All state-varying features inside `Z1` (`State A` vs `State B`) must either terminate organically at least `28 px` inside `Z1` (`x ∈ [628..1172], y ∈ [328..872]`) OR merge seamlessly into a persistent **Bridge Landmark** whose exact contour, width, and tonal profile match `Z_shared` identically in both `State A` and `State B`. No overhang, shadow, splash, reflection, or object tip in `Z1_B` may protrude past `x = 600` or `y = 900` into `Z_shared` where `pack_puzzle.py` restores `State A` pixels.
  2. **`IC-2` — `Z_shared ↔ Z2` Boundary Audit (`3` borders: `(1,2)|(1,3)`, `(4,4)|(4,5)`, `(4,5)|(5,5)` across `O1..O4`):**
     No `Z2`-exclusive `State A` or `State B` element (cloud tower, light shaft, snow plume, foliage, structure) may spill across `x = 600` (`y ∈ [0,300]`), `x = 1200` (`y ∈ [900,1200]`), or `y = 1200` (`x ∈ [1200,1500]`) into `Z_shared` (`(1,2)`, `(4,4)`, `(5,5)`), where sheet packing would slice it off along a straight interior tile edge. Persistent Bridge Landmarks (cliff headlands, mountain buttresses, horizon strata) must cross all 3 seams continuously in both states.
  3. **`IC-3` — `Z1 ↔ Z2` Cross-State Hybrid Seam Audit (`4` borders: `(1,3)|(2,3)`, `(1,4)|(2,4)`, `(2,4)|(2,5)`, `(3,4)|(3,5)` — critical in `O2 (B,A)` & `O3 (A,B)`):**
     When using `O4 mode: [dedicated master]`, `O1 (A,A)` and `O4 (B,B)` each originate as whole scenes, so an unguarded edit across the `Z1 ↔ Z2` `L`-seam (`y = 300, x ∈ [600,1200]` and `x = 1200, y ∈ [300,900]`) will look intact in `O4 (B,B)` **but will be severely cropped along an inside tile edge in hybrid outcomes `O2 (B,A)` and `O3 (A,B)`!**
     Therefore, enforce a **`±28..36 px` Locked Bridge-Landmark Corridor** centered on the entire `Z1 ↔ Z2` interface where `State A` and `State B` share identical cross-border structural contours and tonal values, ensuring zero `Z1`-only features enter within `28 px` of `Z2` and zero `Z2`-only features enter within `28 px` of `Z1`.
  4. **`IC-4` — Intra-Zone Seam Continuity (`29` borders: `20` `Z_shared`, `4` `Z1`, `5` `Z2`):**
     Verify zero grid-aligned retouching artifacts, tile-offset shifts, or unintended zone-feather bleed across any intra-zone `300 px` boundary.
  5. **`IC-5` — Quantitative Seam-Step & Localized Crop-Spike Audit (`Check 11` in `--strict` Creation Audit):**
     For every one of the `160` internal `(outcome, border)` instances, compare the `1 px` cross-seam RGB `L2` step `d_seam(t) = ||I(edge - 1, t) - I(edge, t)||_2` against the adjacent natural `1 px` interior texture gradient `d_nat(t)` (`1–2 px` inside each tile):
     - Full-border mean step: `mean(d_seam) <= max(16.0, 1.85 * mean(d_nat) + 4.0)`.
     - Localized crop-spike detector (`30 px` sliding window): `win30(d_seam) <= max(24.0, 1.95 * win30(d_nat) + 14.0)` across the entire `300 px` seam — catches even a narrow `25–40 px` cropped object along an otherwise smooth `300 px` interior tile edge.

## 6. Inter-Zone Bridge-Landmark Architecture (Solving Crossover + Zero-Cropping Together)
Never solve inside-edge zero-cropping (`Section 5`) by placing blank uniform sky or empty buffers along inter-zone boundaries — doing so violates `Section 4` (leaving minimal or zero cross-tile visual crossover). Instead, design all `11` inter-zone borders (`Z_shared ↔ Z1`, `Z_shared ↔ Z2`, `Z1 ↔ Z2`) with **Persistent Bridge Landmarks**:
- **How Bridge Landmarks Work:** Anchor high-contrast, broad (`>= 45–150 px` wide) permanent scene structures — such as granite mountain buttresses, rock couloirs, canyon walls, dark conifer ridges, river-gorge banks, or architectural piers — so they **straddle the inter-zone tile borders (`>= 30–60 px` deep into both zones)** at identical coordinates and tonal values in both `State A` and `State B`.
- **Interior Zone Transformations:** Place the dramatic `State A ↔ State B` landscape or narrative transformations (`MAD >= 25.0`, `pct(>25) >= 30%`) across the **interior core** of `Z1` and `Z2`, growing organically out of those shared Bridge Landmarks. Every inter-zone border then exhibits bold, human-recognizable cross-tile visual matching **and** 100% seamless zero-cropping continuity across all 4 outcomes (`O1`, `O2`, `O3`, `O4`).

## 7. Mandatory Pre-Approval Inspection & Human Review Gate
1. **High-Zoom Inside-Edge Seam-Strip Audit:** Before user presentation, render and visually inspect zoomed boundary crops across all `11` inter-zone borders (especially in hybrid outcomes `O2 (B,A)` and `O3 (A,B)`) plus a `5 × 5` grid-overlay sheet check confirming:
   - Meaningful, deep (`>= 30 px`), wide (`>= 45 px`) visual elements cross **every one of the 40 internal tile edges** in all 4 outcomes; and
   - Zero visual elements are cropped or severed along any **inside** tile edge in `O1`, `O2`, `O3`, or `O4`.
2. **Mandatory Human Review Gate (Pre-Build & Pre-Deploy):**
   - Before building or deploying the web or mobile apps (production `dist/` build, Capacitor sync, APK rebuild, Drive upload, or `git push`), present the rendered **all-outcome preview image** (`O1 (A, A)`, `O2 (B, A)`, `O3 (A, B)`, and `O4 (B, B)` in upright V-frame orientation) and wait for **explicit user approval**.
   - Do not proceed with production builds, APK packaging, or deployment until the user approves the outcome images (or after requested visual revisions are re-rendered, re-verified, and approved).

## 8. Active 16-Puzzle Registry
1. **Woodland Hollow (Monochrome)** — `/assets/woodland_hollow_gray_v2_front.jpg` | `/assets/woodland_hollow_gray_v2_back.jpg`
2. **Woodland Hollow (Color)** — `/assets/woodland_hollow_color_v2_front.jpg` | `/assets/woodland_hollow_color_v2_back.jpg`
3. **Secret City** — `/assets/secret_city_v2_front.jpg` | `/assets/secret_city_v2_back.jpg`
4. **The Clockwork Yuletide Manor** — `/assets/yuletide_manor_v2_front.jpg` | `/assets/yuletide_manor_v2_back.jpg`
5. **Midnight Belltower (New Year's Eve)** — `/assets/new_years_front.jpg` | `/assets/new_years_back.jpg` (all 4 outcomes read `12:00` Midnight)
6. **Paper-Lantern Tea Pavilion** — `/assets/paper_lantern_pavilion_front.jpg` | `/assets/paper_lantern_pavilion_back.jpg` (`/assets/paper_lantern_pavilion_manifest.json`)
7. **Hilltop Ice-Cream Train** — `/assets/hilltop_ice_cream_train_front.jpg` | `/assets/hilltop_ice_cream_train_back.jpg` (`/assets/hilltop_ice_cream_train_manifest.json`)
8. **Starlight Drive-In & Jukebox** — `/assets/starlight_drive_in_front.jpg` | `/assets/starlight_drive_in_back.jpg` (`/assets/starlight_drive_in_manifest.json`)
9. **Sierra Tempest Overlook** — `/assets/sierra_tempest_overlook_front.jpg` | `/assets/sierra_tempest_overlook_back.jpg` (`/assets/sierra_tempest_overlook_manifest.json`)
10. **Pacific Breaker Headland** — `/assets/pacific_breaker_headland_front.jpg` | `/assets/pacific_breaker_headland_back.jpg` (`/assets/pacific_breaker_headland_manifest.json`)
11. **Picasso's Cubist Atelier** — `/assets/picasso_cubist_atelier_front.jpg` | `/assets/picasso_cubist_atelier_back.jpg` (`/assets/picasso_cubist_atelier_manifest.json`)
12. **Cobblestone Brook Winter Cottage** — `/assets/cobblestone_brook_cottage_front.jpg` | `/assets/cobblestone_brook_cottage_back.jpg` (`/assets/cobblestone_brook_cottage_manifest.json`)
13. **Rose-Arbor Garden Cottage** — `/assets/rose_arbor_garden_cottage_front.jpg` | `/assets/rose_arbor_garden_cottage_back.jpg` (`/assets/rose_arbor_garden_cottage_manifest.json`)
14. **The Midnight Polar Express** — `/assets/polar_express_viaduct_front.jpg` | `/assets/polar_express_viaduct_back.jpg` (`/assets/polar_express_viaduct_manifest.json`)
15. **Retro Silverball Pinball** — `/assets/retro_pinball_playfield_front.jpg` | `/assets/retro_pinball_playfield_back.jpg` (`/assets/retro_pinball_playfield_manifest.json`)
16. **Erzgebirge Nutcracker Mantel** — `/assets/german_nutcracker_mantel_front.jpg` | `/assets/german_nutcracker_mantel_back.jpg` (`/assets/german_nutcracker_mantel_manifest.json`)

## 9. End-to-End New Puzzle Creation Protocol (`O4` Modes & Strict Audit)
Follow this protocol whenever creating a new `5 × 5` V-frame gravity puzzle:

1. **Coordinate & Zone Layout in Upright Square Canvas (`W × W`):**
   - The inscribed V-frame diamond occupies `|x - 0.5W| + |y - 0.5W| <= 0.5W` (`(0.5W, 0)` = `T(1,5)` 12 o'clock peak; `(W, 0.5W)` = `T(5,5)` 3 o'clock; `(0.5W, W)` = `T(5,1)` 6 o'clock locked apex; `(0, 0.5W)` = `T(1,1)` 9 o'clock).
   -Affine sheet-to-upright map (`s = xs / 1500`, `t = ys / 1500`): `xu = 0.5W * (s + t)`, `yu = 0.5W * (1 - s + t)`.
   - **`Z1` Central Diamond:** Upright diamond centered at `(0.50W, 0.40W)` spanning `xu ∈ [0.30W, 0.70W]`, `yu ∈ [0.20W, 0.60W]`.
   - **`Z2` Upper Crown:** Inverted-V crown above `Z1` from `(0.20W, 0.30W)` over apex `(0.50W, 0.00W)` down to `(0.90W, 0.40W)` and inner notch `(0.80W, 0.50W)`.
   - **`Z_shared` Perimeter & Foreground:** Lower foreground diamond (`yu ∈ [0.40W, 1.00W]` outside `Z1`) plus left/right flanking shoulders. Allow subjects along the 4 outer diamond walls to bleed/crop naturally off the outside perimeter (`Section 5.1`).
2. **Master Artwork Generation (`O4 mode`):**
   - **`dedicated master` mode (recommended):**
     1. Generate `O1 (A, A)` as a complete upright scene engineered with rich, structured macro landmarks crossing every `300 px` grid border (`Section 4`) and permanent **Bridge Landmarks** straddling the `Z_shared ↔ Z1`, `Z_shared ↔ Z2`, and `Z1 ↔ Z2` chevron corridors (`Section 6`).
     2. Generate/edit `O4 (B, B)` as a dedicated coherent full-scene master derived from `O1 (A, A)` so `Z_shared` and the inter-zone Bridge-Landmark corridors stay registered while `Z1` and `Z2` undergo bold, wide-area `State B` transformations (`MAD >= 25.0`, `pct(>25) >= 30%` in all 10 active slots, and flipped/distinct intra-zone tonal contrast across all 9 internal zone borders).
   - **`composited zones` mode:** Generate `O2 (B, A)` and `O3 (A, B)` zone edits separately from `O1 (A, A)` and fuse `Z1_B + Z2_B` across the locked `Z1 ↔ Z2` Bridge-Landmark corridor.
3. **Locked Bridge-Corridor Compositing & `+45°` Master Sheet Extraction (`art_masters/`):**
   - Extract `1500 × 1500 px` `+45°` pre-rotated lossless PNG masters `art_masters/<puzzle_id>_stateA_master.png` and `art_masters/<puzzle_id>_stateB_master.png` (never inside `public/` or `dist/`).
   - Apply smooth raised-cosine seam locking across the `Z_shared` boundary and the `Z1 ↔ Z2` interface corridor (`y = 300, x ∈ [600,1200]` and `x = 1200, y ∈ [300,900]`) so `State B` transitions cleanly to the shared Bridge Landmarks at every inter-zone border (`IC-1`, `IC-2`, `IC-3`), leaving zero `1 px` guillotine steps in `O1`, `O2`, `O3`, or `O4`.
4. **Sheet Packing & Manifest Sync:**
   - Create `public/assets/<puzzle_id>_manifest.json` and run `.venv/bin/python scripts/pack_puzzle.py <puzzle_id>` to pack `public/assets/<puzzle_id>_front.jpg` and `public/assets/<puzzle_id>_back.jpg` (`6 - c` Back column mirror, `quality >= 96`, `4:4:4` `subsampling=0`).
5. **Automated Strict Verification & Visual Cropping/Crossover Audit:**
   - Run `.venv/bin/python scripts/verify_puzzles.py --front public/assets/<puzzle_id>_front.jpg --back public/assets/<puzzle_id>_back.jpg --strict` and confirm **`11/11 STRICT CREATION HARD PASS`** (`Checks 1–9` core invariants + `Check 10` `160/160` Cross-Tile Visual Crossover + `Check 11` `160/160` Inside-Edge Zero-Cropping Seam Continuity).
   - Register the puzzle in `src/data/puzzleLibrary.ts`, `docs/RULEBOOK.md` (`Section 8`), and `src/engine/puzzleLogic.test.ts`; run `npm run verify` (`9/9 HARD PASS` across all active puzzles) and `npm test`.
   - Inspect high-zoom inter-zone seam crops (`O1..O4`) and present the **upright 4-outcome V-frame preview** (`O1 (A,A)`, `O2 (B,A)`, `O3 (A,B)`, `O4 (B,B)`) to the user, pausing for explicit approval (`Section 7.2`) before running production builds, Android APK packaging, Google Drive upload, or `git push`.

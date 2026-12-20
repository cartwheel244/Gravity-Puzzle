#!/usr/bin/env python3
"""
Rulebook v5.0 — Automated 9-Point Pre-Flight & Pre-Deploy QA Verifier
Validates 5x5 Double-Sided V-Frame Gravity Puzzle assets (1500x1500 px, +45 deg, 6-c Back)
against Hard Invariants I (PUI), II (GOC), and III (PLCI: 251-shape frontier rejection audit).

Usage:
  python3 scripts/verify_puzzles.py                           # auto-discovers src/data/puzzles.manifest.json or public/assets/*.jpg
  python3 scripts/verify_puzzles.py --manifest src/data/puzzles.manifest.json
  python3 scripts/verify_puzzles.py --front public/assets/new_years_front.jpg --back public/assets/new_years_back.jpg --zones 2
"""
from __future__ import annotations

import argparse
import itertools
import json
import os
import random
import sys
from collections import deque
from pathlib import Path
from typing import Dict, FrozenSet, List, Sequence, Set, Tuple

import numpy as np
from PIL import Image

SHEET_SIZE = 1500
TILE_SIZE = 300
GRID_N = 5

Z1_CELLS: Set[Tuple[int, int]] = {(2, 3), (2, 4), (3, 3), (3, 4)}
Z2_CELLS: Set[Tuple[int, int]] = {(1, 3), (1, 4), (1, 5), (2, 5), (3, 5), (4, 5)}
Z3_CELLS: Set[Tuple[int, int]] = {(4, 2), (4, 3), (5, 3), (5, 4)}

HINGES_2Z: Dict[Tuple[int, int], Tuple[int, int]] = {
    (2, 3): (3, 4), (3, 4): (2, 3),
    (1, 3): (4, 5), (4, 5): (1, 3),
    (1, 4): (3, 5), (3, 5): (1, 4),
}
HINGES_3Z: Dict[Tuple[int, int], Tuple[int, int]] = {
    **HINGES_2Z,
    (4, 2): (5, 3), (5, 3): (4, 2),
}


def enumerate_vframe_shapes() -> List[FrozenSet[Tuple[int, int]]]:
    """Enumerates all 250 non-full gravity-supported V-frame board shapes containing locked apex (5,1)."""
    shapes_uv: Set[FrozenSet[Tuple[int, int]]] = {frozenset([(0, 0)])}
    queue = deque([frozenset([(0, 0)])])
    while queue:
        cur = queue.popleft()
        for u in range(GRID_N):
            for v in range(GRID_N):
                if (u, v) not in cur and (u == 0 or (u - 1, v) in cur) and (v == 0 or (u, v - 1) in cur):
                    nxt = cur | {(u, v)}
                    if nxt not in shapes_uv:
                        shapes_uv.add(nxt)
                        queue.append(nxt)
    return [frozenset((GRID_N - u, v + 1) for (u, v) in sh) for sh in shapes_uv if len(sh) < GRID_N * GRID_N]


SHAPES_RC = enumerate_vframe_shapes()


def get_front_cell(sheet: np.ndarray, r: int, c: int) -> np.ndarray:
    return sheet[(r - 1) * TILE_SIZE : r * TILE_SIZE, (c - 1) * TILE_SIZE : c * TILE_SIZE]


def get_back_cell(back_sheet: np.ndarray, phys_r: int, phys_c: int) -> np.ndarray:
    mirrored_c = (GRID_N + 1) - phys_c
    return back_sheet[(phys_r - 1) * TILE_SIZE : phys_r * TILE_SIZE, (mirrored_c - 1) * TILE_SIZE : mirrored_c * TILE_SIZE]


def verify_single_puzzle(
    title: str,
    front_path: Path,
    back_path: Path,
    num_zones: int = 2,
    outcomes_override: Sequence[Tuple[str, ...]] | None = None,
) -> bool:
    print(f"\n{'=' * 78}\nVerifying [{title}] ({num_zones}-Zone)\n  Front: {front_path}\n  Back : {back_path}\n{'=' * 78}")
    if not front_path.exists() or not back_path.exists():
        print("  [FAIL] Missing Front or Back image file.")
        return False

    im_f = Image.open(front_path).convert("RGB")
    im_b = Image.open(back_path).convert("RGB")
    failures: List[str] = []

    # 1. Exact Dimensions
    if im_f.size != (SHEET_SIZE, SHEET_SIZE) or im_b.size != (SHEET_SIZE, SHEET_SIZE):
        failures.append(f"Check 1 (Dimensions): expected 1500x1500, got front={im_f.size}, back={im_b.size}")
    else:
        print("  [PASS] Check 1 — Dimensions: 1500x1500 px (300x300 px/tile)")

    front = np.asarray(im_f, dtype=np.float32)
    back = np.asarray(im_b, dtype=np.float32)

    zones = [Z1_CELLS, Z2_CELLS] if num_zones == 2 else [Z1_CELLS, Z2_CELLS, Z3_CELLS]
    hinges = HINGES_2Z if num_zones == 2 else HINGES_3Z
    all_cells = [(r, c) for r in range(1, GRID_N + 1) for c in range(1, GRID_N + 1)]
    active_cells = set().union(*zones)
    shared_cells = set(all_cells) - active_cells

    full_cartesian = list(itertools.product(("A", "B"), repeat=num_zones))
    outcomes = list(outcomes_override) if outcomes_override is not None else full_cartesian

    # 2. Shared Twin-Face Identity
    max_shared_mae = max(
        float(np.abs(get_front_cell(front, r, c) - get_back_cell(back, r, c)).mean())
        for (r, c) in shared_cells
    )
    if max_shared_mae >= 1.5:
        failures.append(f"Check 2 (Twin-Face Identity): max MAE={max_shared_mae:.3f} >= 1.5")
    else:
        print(f"  [PASS] Check 2 — Shared Twin-Face Identity ({len(shared_cells)} tiles): max MAE = {max_shared_mae:.3f}")

    # 3. PUI — Active Slot State A vs. State B Distinctness
    min_slot_mad, min_slot_pct, min_slot_rc = 999.0, 999.0, (0, 0)
    for (r, c) in sorted(active_cells):
        pr, pc = hinges.get((r, c), (r, c))
        sa = get_front_cell(front, r, c)
        sb = get_back_cell(back, pr, pc)
        mad = float(np.abs(sa - sb).mean())
        pct = float(100.0 * np.mean(np.linalg.norm(sa - sb, axis=2) > 25.0))
        if mad < min_slot_mad:
            min_slot_mad, min_slot_pct, min_slot_rc = mad, pct, (r, c)
        if mad < 25.0 or pct < 30.0:
            failures.append(f"Check 3 (PUI Slot {r},{c}): MAD={mad:.2f} (<25.0) or pct>25={pct:.1f}% (<30.0%)")
    if not any("Check 3" in f for f in failures):
        print(f"  [PASS] Check 3 — PUI Active Slots ({len(active_cells)} slots): min MAD = {min_slot_mad:.2f} at {min_slot_rc} (pct>25 = {min_slot_pct:.1f}%)")

    # 4. PUI — Global Distinct-Tile Pairwise Separation
    faces_flat: List[Tuple[str, Tuple[int, int], np.ndarray]] = []
    for (r, c) in all_cells:
        faces_flat.append((f"T({r},{c})A", (r, c), get_front_cell(front, r, c).reshape(-1)))
        if (r, c) in active_cells:
            faces_flat.append((f"T({r},{c})B", (r, c), get_back_cell(back, r, c).reshape(-1)))
    fmat = np.stack([x[2] for x in faces_flat], axis=0)
    min_pair_mad, min_pair_names = 999.0, ("", "")
    for i in range(len(faces_flat)):
        diffs = np.abs(fmat[i + 1 :] - fmat[i]).mean(axis=1)
        for off, pm in enumerate(diffs):
            j = i + 1 + off
            if faces_flat[i][1] != faces_flat[j][1] and float(pm) < min_pair_mad:
                min_pair_mad = float(pm)
                min_pair_names = (faces_flat[i][0], faces_flat[j][0])
    if min_pair_mad < 25.0:
        failures.append(f"Check 4 (Global Pairwise PUI): min MAD={min_pair_mad:.2f} between {min_pair_names} (<25.0)")
    else:
        print(f"  [PASS] Check 4 — PUI Global Distinct-Tile Pairwise ({len(faces_flat)} faces): min MAD = {min_pair_mad:.2f} {min_pair_names}")

    # 5. Full 2^K Cartesian Outcome Inventory & Bijection
    def expected_for(om: Tuple[str, ...], r: int, c: int) -> Tuple[Tuple[int, int], Tuple[str, ...]]:
        for idx_z, zk in enumerate(zones):
            if (r, c) in zk:
                st = om[idx_z]
                return (hinges.get((r, c), (r, c)) if st == "B" else (r, c)), (st,)
        return (r, c), ("A", "B")

    if set(outcomes) != set(full_cartesian):
        failures.append(f"Check 5 (PLCI Law 1 Full 2^K Cartesian): |O|={len(outcomes)}, expected 2^{num_zones}={2**num_zones} (sub-Cartesian pruning forbidden)")
    for om in outcomes:
        used_ids = {expected_for(om, r, c)[0] for (r, c) in all_cells}
        if len(used_ids) != GRID_N * GRID_N:
            failures.append(f"Check 5 (Bijection {om}): uses {len(used_ids)}/25 unique tiles")
    if not any("Check 5" in f for f in failures):
        print(f"  [PASS] Check 5 — Full 2^{num_zones} = {len(outcomes)} Cartesian Outcome Catalog & 25-Tile Bijection")

    # 6. Outer-Zone Zero-Seam & Full-Bleed Perimeter Audit
    white_outer = (front.min(axis=2) > 240.0)
    max_white_edge = max(
        float(white_outer[:6, :].mean()), float(white_outer[-6:, :].mean()),
        float(white_outer[:, :6].mean()), float(white_outer[:, -6:].mean()),
    ) * 100.0
    if max_white_edge > 15.0:
        failures.append(f"Check 6 (Full-Bleed Perimeter): outer 6px has {max_white_edge:.1f}% white margin (>15%)")
    else:
        print(f"  [PASS] Check 6 — Outer-Zone Seam Continuity & Full-Bleed Margin (white edge = {max_white_edge:.2f}%)")

    # 7. PLCI Law 4 — Internal Zone-Seam State-Contrast Audit
    min_cross_seam = 999.0
    worst_internal_edge = ""
    for zk in zones:
        for (r, c) in sorted(zk):
            for (nr, nc), axis in [((r, c + 1), "V"), ((r + 1, c), "H")]:
                if (nr, nc) in zk:
                    a_p = get_front_cell(front, r, c)
                    b_p = get_back_cell(back, *hinges.get((r, c), (r, c)))
                    a_q = get_front_cell(front, nr, nc)
                    b_q = get_back_cell(back, *hinges.get((nr, nc), (nr, nc)))
                    if axis == "V":
                        cs1 = float(np.linalg.norm(a_p[:, -6:].mean(axis=1) - b_q[:, :6].mean(axis=1), axis=1).mean())
                        cs2 = float(np.linalg.norm(b_p[:, -6:].mean(axis=1) - a_q[:, :6].mean(axis=1), axis=1).mean())
                    else:
                        cs1 = float(np.linalg.norm(a_p[-6:, :].mean(axis=0) - b_q[:6, :].mean(axis=0), axis=1).mean())
                        cs2 = float(np.linalg.norm(b_p[-6:, :].mean(axis=0) - a_q[:6, :].mean(axis=0), axis=1).mean())
                    cs = min(cs1, cs2)
                    if cs < min_cross_seam:
                        min_cross_seam = cs
                        worst_internal_edge = f"{(r,c)}|{(nr,nc)}"
    if min_cross_seam < 20.0:
        failures.append(f"Check 7 (Internal Zone-Seam Contrast): min cross-state L2={min_cross_seam:.2f} RGB at {worst_internal_edge} (<20.0)")
    else:
        print(f"  [PASS] Check 7 — PLCI Internal Zone-Seam Contrast: min cross-state L2 = {min_cross_seam:.2f} RGB (at {worst_internal_edge})")

    # 8. Outer Diamond Corner Integrity Audit
    corner_stds = {
        "T(1,1)": float(front[:120, :120].std()),
        "T(1,5)": float(front[:120, -120:].std()),
        "T(5,1)": float(front[-120:, :120].std()),
        "T(5,5)": float(front[-120:, -120:].std()),
    }
    min_cstd = min(corner_stds.values())
    if min_cstd < 18.0:
        failures.append(f"Check 8 (Corner Integrity): min corner std={min_cstd:.1f} (<18.0) {corner_stds}")
    else:
        print(f"  [PASS] Check 8 — Outer 4-Corner Diamond Integrity: min std = {min_cstd:.1f}")

    # 9. PLCI Master Gate — Exhaustive 251-Shape Frontier Rejection Audit + 1,000-Run Monte Carlo
    distinct_faces: List[Tuple[Tuple[int, int], str]] = []
    f_index: Dict[Tuple[Tuple[int, int], str], int] = {}
    L_act, R_pred, D_act, U_pred = [], [], [], []
    for (r, c) in all_cells:
        sides = ("A",) if (r, c) in shared_cells else ("A", "B")
        for sd in sides:
            idx = len(distinct_faces)
            distinct_faces.append(((r, c), sd))
            f_index[((r, c), sd)] = idx
            im = get_front_cell(front, r, c) if sd == "A" else get_back_cell(back, r, c)
            L_act.append(im[:, 0])
            D_act.append(im[-1, :])
            R_pred.append(np.clip(1.5 * im[:, -1] - 0.5 * im[:, -3], 0, 255))
            U_pred.append(np.clip(1.5 * im[0, :] - 0.5 * im[2, :], 0, 255))
        if (r, c) in shared_cells:
            f_index[((r, c), "B")] = f_index[((r, c), "A")]

    LA, RP, DA, UP = map(np.array, (L_act, R_pred, D_act, U_pred))
    err_L = np.linalg.norm(LA[:, None] - RP[None, :], axis=3).mean(axis=2)
    err_D = np.linalg.norm(DA[:, None] - UP[None, :], axis=3).mean(axis=2)

    traps: List[str] = []
    min_rej_seam = 999.0
    for om in outcomes:
        exp_map = {rc: expected_for(om, rc[0], rc[1]) for rc in all_cells}
        for sh in SHAPES_RC:
            live = [
                om2 for om2 in outcomes
                if all(exp_map[rc][0] == expected_for(om2, rc[0], rc[1])[0] and exp_map[rc][1][0] in expected_for(om2, rc[0], rc[1])[1] for rc in sh)
            ]
            used_tids = {exp_map[rc][0] for rc in sh}
            pockets = [
                (r, c) for (r, c) in all_cells
                if (r, c) not in sh and (r == 5 or (r + 1, c) in sh) and (c == 1 or (r, c - 1) in sh)
            ]
            for (rp, cp) in pockets:
                v_f = f_index[(exp_map[(rp, cp)][0], exp_map[(rp, cp)][1][0])]
                has_D = rp < 5 and (rp + 1, cp) in sh
                has_L = cp > 1 and (rp, cp - 1) in sh
                f_D = f_index[(exp_map[(rp + 1, cp)][0], exp_map[(rp + 1, cp)][1][0])] if has_D else -1
                f_L = f_index[(exp_map[(rp, cp - 1)][0], exp_map[(rp, cp - 1)][1][0])] if has_L else -1
                coh_D = float(err_D[v_f, f_D]) if has_D else 0.0
                coh_L = float(err_L[v_f, f_L]) if has_L else 0.0
                accepted_f = {
                    f_index[(expected_for(om_l, rp, cp)[0], sd)]
                    for om_l in live
                    for sd in expected_for(om_l, rp, cp)[1]
                }
                for idx_c, (tid, sd) in enumerate(distinct_faces):
                    if tid in used_tids or idx_c in accepted_f:
                        continue
                    raws, exs = [], []
                    if has_D:
                        raws.append(float(err_D[idx_c, f_D]))
                        exs.append(float(err_D[idx_c, f_D]) - coh_D)
                    if has_L:
                        raws.append(float(err_L[idx_c, f_L]))
                        exs.append(float(err_L[idx_c, f_L]) - coh_L)
                    mr, me = max(raws), max(exs)
                    min_rej_seam = min(min_rej_seam, mr)
                    if mr < 20.0 or me < 8.0:
                        traps.append(f"Pocket {(rp,cp)} rejects T{tid}{sd} on {om} ({len(sh)} placed): L2={mr:.2f}, excess={me:+.2f}")

    # 1,000-run Monte Carlo playthrough check
    rng = random.Random(20261220)
    dead_ends = 0
    for _ in range(1000):
        placed = {(5, 1): ((5, 1), "A")}
        live = list(outcomes)
        unplaced = [rc for rc in all_cells if rc != (5, 1)]
        while len(placed) < 25:
            pockets = [
                (5 - u, v + 1) for u in range(5) for v in range(5)
                if (5 - u, v + 1) not in placed
                and (u == 0 or (5 - (u - 1), v + 1) in placed)
                and (v == 0 or (5 - u, v) in placed)
            ]
            rc_p = rng.choice(pockets)
            moves = [
                (tid, s, nxt) for tid in unplaced for s in ("A", "B")
                for nxt in [[om for om in live if expected_for(om, rc_p[0], rc_p[1])[0] == tid and s in expected_for(om, rc_p[0], rc_p[1])[1]]]
                if nxt
            ]
            if not moves:
                dead_ends += 1
                break
            tid, s, live = rng.choice(moves)
            placed[rc_p] = (tid, s)
            unplaced.remove(tid)

    if traps or dead_ends > 0:
        failures.append(f"Check 9 (PLCI 251-Shape Audit / Monte Carlo): {len(traps)} visual-match traps (e.g. {traps[:2]}), {dead_ends} dead ends")
    else:
        print(f"  [PASS] Check 9 — PLCI 251-Shape Frontier Audit (0 traps, min rejected L2 = {min_rej_seam:.2f} RGB) & 1000/1000 Monte Carlo")

    if failures:
        print("\n  SUMMARY: FAILED")
        for f in failures:
            print(f"   - {f}")
        return False
    print("\n  SUMMARY: 9/9 HARD PASS (Rulebook v5.0 Compliant)")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Rulebook v5.0 9-Point Gravity Puzzle Verifier")
    parser.add_argument("--manifest", type=Path, default=None, help="Path to puzzles.manifest.json")
    parser.add_argument("--front", type=Path, default=None, help="Single puzzle Front JPEG")
    parser.add_argument("--back", type=Path, default=None, help="Single puzzle Back JPEG")
    parser.add_argument("--zones", type=int, default=2, choices=(2, 3), help="Number of active zones (2 or 3)")
    parser.add_argument("--title", type=str, default="Single Puzzle", help="Display title for single-puzzle mode")
    args = parser.parse_args()

    if args.front and args.back:
        ok = verify_single_puzzle(args.title, args.front, args.back, num_zones=args.zones)
        return 0 if ok else 1

    manifest_path = args.manifest or Path("src/data/puzzles.manifest.json")
    if manifest_path.exists():
        entries = json.loads(manifest_path.read_text(encoding="utf-8"))
        puzzles = entries.get("puzzles", entries) if isinstance(entries, dict) else entries
        all_ok = True
        for p in puzzles:
            fp = Path("public") / p["front"].lstrip("/") if not Path(p["front"]).exists() else Path(p["front"])
            bp = Path("public") / p["back"].lstrip("/") if not Path(p["back"]).exists() else Path(p["back"])
            nz = int(p.get("zones", 3 if "neon_horizon" in str(fp) else 2))
            all_ok = verify_single_puzzle(p.get("title", p.get("id", fp.stem)), fp, bp, num_zones=nz) and all_ok
        return 0 if all_ok else 1

    assets_dir = Path("public/assets")
    if assets_dir.exists():
        fronts = sorted(assets_dir.glob("*_front.jpg"))
        if not fronts:
            print("No *_front.jpg sheets found in public/assets/")
            return 1
        all_ok = True
        for fp in fronts:
            bp = assets_dir / fp.name.replace("_front.jpg", "_back.jpg")
            nz = 3 if "neon_horizon" in fp.name else 2
            all_ok = verify_single_puzzle(fp.stem.replace("_front", ""), fp, bp, num_zones=nz) and all_ok
        return 0 if all_ok else 1

    parser.print_help()
    return 1


if __name__ == "__main__":
    sys.exit(main())

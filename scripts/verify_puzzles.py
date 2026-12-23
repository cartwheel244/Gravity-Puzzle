#!/usr/bin/env python3
"""
Rulebook v5.1 — Automated 9-Point Core + Strict 11-Point Creation QA Verifier
Validates 5x5 Double-Sided V-Frame Gravity Puzzle assets (1500x1500 px, +45 deg, 6-c Back)
against Core Hard Invariants 1..9 plus Rulebook Sections 4 & 5 Creation Gates:
  - Check 10: Meaningful Cross-Tile Visual Crossover across all 40 borders x all outcomes (160 borders)
  - Check 11: Inside-Edge Zero-Cropping & Localized Seam-Spike Continuity across all 160 borders

Usage:
  python3 scripts/verify_puzzles.py                           # verifies all active puzzles in src/data/puzzleLibrary.ts
  python3 scripts/verify_puzzles.py --front public/assets/<id>_front.jpg --back public/assets/<id>_back.jpg --strict
"""
from __future__ import annotations

import argparse
import itertools
import json
import os
import random
import re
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


def _detrend_1d(v: np.ndarray) -> np.ndarray:
    t = np.linspace(-1.0, 1.0, len(v), dtype=np.float32)
    slope = float(np.dot(t, v - v.mean()) / (np.dot(t, t) + 1e-8))
    return (v - v.mean()) - slope * t


def _max_lag_corr(a: np.ndarray, b: np.ndarray, max_lag: int = 2) -> float:
    best = -1.0
    for lag in range(-max_lag, max_lag + 1):
        u = a[-lag:] if lag < 0 else (a[: len(a) - lag] if lag > 0 else a)
        v = b[: len(b) + lag] if lag < 0 else (b[lag:] if lag > 0 else b)
        u0, v0 = u - u.mean(), v - v.mean()
        den = float(np.linalg.norm(u0) * np.linalg.norm(v0))
        if den > 1e-6:
            best = max(best, float(np.dot(u0, v0) / den))
    return best


def audit_internal_borders(
    front: np.ndarray,
    back: np.ndarray,
    outcomes: Sequence[Tuple[str, ...]],
    zones: Sequence[Set[Tuple[int, int]]],
    hinges: Dict[Tuple[int, int], Tuple[int, int]],
) -> Dict[str, object]:
    """Audits all 40 internal tile borders across all outcomes for:
    - Check 10 (Rulebook Sec 4): Meaningful cross-tile visual crossover:
        * 1px seam coherence: detrended edge std >= 10.0, active shared edge span >= 45px, lag-2 corr >= 0.70
        * Deep [4..30px] penetration into BOTH tiles: detrended std >= 10.0, p95-p5 >= 30.0, deep span >= 45px
    - Check 11 (Rulebook Sec 5): Inside-edge zero-cropping continuity:
        * Mean 1px seam jump <= max(16.0, 1.85 * mean_nat + 4.0)
        * 30px sliding-window localized crop-spike detector: win30_seam <= max(24.0, 1.95 * win30_nat + 14.0)
    """
    weak_crossover: List[str] = []
    crop_spikes: List[str] = []
    min_dstd = 999.0
    worst_dstd_label = ""
    min_span = 999
    worst_span_label = ""
    min_corr = 1.0
    worst_corr_label = ""
    max_win30_excess = -999.0
    worst_crop_label = ""

    win_kernel = np.ones(30, dtype=np.float32) / 30.0

    for om in outcomes:
        om_label = "(" + ",".join(om) + ")"
        board = np.zeros_like(front)
        for r in range(1, GRID_N + 1):
            for c in range(1, GRID_N + 1):
                st = "A"
                for idx_z, zk in enumerate(zones):
                    if (r, c) in zk:
                        st = om[idx_z]
                        break
                if st == "A":
                    cell = get_front_cell(front, r, c)
                else:
                    pr, pc = hinges.get((r, c), (r, c))
                    cell = get_back_cell(back, pr, pc)
                board[(r - 1) * TILE_SIZE : r * TILE_SIZE, (c - 1) * TILE_SIZE : c * TILE_SIZE] = cell

        gray = 0.299 * board[:, :, 0] + 0.587 * board[:, :, 1] + 0.114 * board[:, :, 2]

        for r in range(1, GRID_N + 1):
            for c in range(1, GRID_N + 1):
                for nr, nc, axis in ((r, c + 1, "V"), (r + 1, c, "H")):
                    if nr > GRID_N or nc > GRID_N:
                        continue
                    edge_name = f"{om_label} {(r,c)}|{(nr,nc)}"
                    if axis == "V":
                        x = c * TILE_SIZE
                        y0, y1 = (r - 1) * TILE_SIZE, r * TILE_SIZE
                        e_p = _detrend_1d(gray[y0:y1, x - 1])
                        e_q = _detrend_1d(gray[y0:y1, x])
                        s_p = _detrend_1d(gray[y0:y1, x - 30 : x - 4].mean(axis=1))
                        s_q = _detrend_1d(gray[y0:y1, x + 4 : x + 30].mean(axis=1))
                        d_seam = np.linalg.norm(board[y0:y1, x - 1] - board[y0:y1, x], axis=1)
                        d_nat = 0.5 * (
                            np.linalg.norm(board[y0:y1, x - 1] - board[y0:y1, x - 2], axis=1)
                            + np.linalg.norm(board[y0:y1, x + 1] - board[y0:y1, x], axis=1)
                        )
                    else:
                        y = r * TILE_SIZE
                        x0, x1 = (c - 1) * TILE_SIZE, c * TILE_SIZE
                        e_p = _detrend_1d(gray[y - 1, x0:x1])
                        e_q = _detrend_1d(gray[y, x0:x1])
                        s_p = _detrend_1d(gray[y - 30 : y - 4, x0:x1].mean(axis=0))
                        s_q = _detrend_1d(gray[y + 4 : y + 30, x0:x1].mean(axis=0))
                        d_seam = np.linalg.norm(board[y - 1, x0:x1] - board[y, x0:x1], axis=1)
                        d_nat = 0.5 * (
                            np.linalg.norm(board[y - 1, x0:x1] - board[y - 2, x0:x1], axis=1)
                            + np.linalg.norm(board[y + 1, x0:x1] - board[y, x0:x1], axis=1)
                        )

                    estd = min(float(e_p.std()), float(e_q.std()))
                    dstd = min(float(s_p.std()), float(s_q.std()))
                    drng = min(
                        float(np.percentile(s_p, 95) - np.percentile(s_p, 5)),
                        float(np.percentile(s_q, 95) - np.percentile(s_q, 5)),
                    )
                    espan = int(np.sum((np.abs(e_p) >= 6.0) & (np.abs(e_q) >= 6.0)))
                    dspan = min(int(np.sum(np.abs(s_p) >= 6.0)), int(np.sum(np.abs(s_q) >= 6.0)))
                    span = min(espan, dspan)
                    corr = _max_lag_corr(e_p, e_q, max_lag=2)

                    if dstd < min_dstd:
                        min_dstd, worst_dstd_label = dstd, edge_name
                    if span < min_span:
                        min_span, worst_span_label = span, edge_name
                    if corr < min_corr:
                        min_corr, worst_corr_label = corr, edge_name

                    if estd < 10.0 or dstd < 10.0 or drng < 30.0 or span < 45 or corr < 0.70:
                        weak_crossover.append(
                            f"{edge_name}: estd={estd:.1f}, dstd={dstd:.1f}, rng={drng:.1f}, span={span}px, corr={corr:.2f}"
                        )

                    mean_seam = float(d_seam.mean())
                    mean_nat = float(d_nat.mean())
                    win_seam = np.convolve(d_seam, win_kernel, mode="valid")
                    win_nat = np.convolve(d_nat, win_kernel, mode="valid")
                    win_margin = float((win_seam - np.maximum(24.0, 1.95 * win_nat + 14.0)).max())
                    if win_margin > max_win30_excess:
                        max_win30_excess, worst_crop_label = win_margin, edge_name

                    if mean_seam > max(16.0, 1.85 * mean_nat + 4.0) or win_margin > 0.0:
                        crop_spikes.append(
                            f"{edge_name}: seam={mean_seam:.1f} vs nat={mean_nat:.1f}, win30_margin={win_margin:+.1f}"
                        )

    return {
        "total_borders": 40 * len(outcomes),
        "weak_crossover": weak_crossover,
        "crop_spikes": crop_spikes,
        "min_dstd": min_dstd,
        "worst_dstd_label": worst_dstd_label,
        "min_span": min_span,
        "worst_span_label": worst_span_label,
        "min_corr": min_corr,
        "worst_corr_label": worst_corr_label,
        "max_win30_excess": max_win30_excess,
        "worst_crop_label": worst_crop_label,
    }


def verify_single_puzzle(
    title: str,
    front_path: Path,
    back_path: Path,
    num_zones: int = 2,
    outcomes_override: Sequence[Tuple[str, ...]] | None = None,
    strict_creation: bool = False,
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

    # Rulebook Sections 4 & 5: Internal Border Crossover & Inside-Edge Zero-Cropping Audit
    border_audit = audit_internal_borders(front, back, outcomes, zones, hinges)
    total_b = int(border_audit["total_borders"])
    weak_list = list(border_audit["weak_crossover"])  # type: ignore[arg-type]
    crop_list = list(border_audit["crop_spikes"])  # type: ignore[arg-type]
    pass_crossover = total_b - len(weak_list)
    pass_nocrop = total_b - len(crop_list)

    if strict_creation:
        if weak_list:
            failures.append(
                f"Check 10 (Cross-Tile Visual Crossover): {len(weak_list)}/{total_b} weak internal borders (e.g. {weak_list[:3]})"
            )
        else:
            print(
                f"  [PASS] Check 10 — Cross-Tile Visual Crossover ({pass_crossover}/{total_b} borders): "
                f"min dstd={border_audit['min_dstd']:.1f} at {border_audit['worst_dstd_label']}, "
                f"min span={border_audit['min_span']}px, min corr={border_audit['min_corr']:.2f}"
            )
        if crop_list:
            failures.append(
                f"Check 11 (Inside-Edge Zero-Cropping): {len(crop_list)}/{total_b} cropped/stepped internal borders (e.g. {crop_list[:3]})"
            )
        else:
            print(
                f"  [PASS] Check 11 — Inside-Edge Zero-Cropping ({pass_nocrop}/{total_b} borders): "
                f"max 30px excess step={border_audit['max_win30_excess']:+.1f} RGB at {border_audit['worst_crop_label']}"
            )
    else:
        print(
            f"  [INFO] Rulebook Sec 4/5 Border Audit: crossover {pass_crossover}/{total_b} "
            f"(min dstd={border_audit['min_dstd']:.1f}, min span={border_audit['min_span']}px) | "
            f"inside-edge continuity {pass_nocrop}/{total_b} (max 30px excess={border_audit['max_win30_excess']:+.1f} RGB)"
        )

    if failures:
        print("\n  SUMMARY: FAILED")
        for f in failures:
            print(f"   - {f}")
        return False
    if strict_creation:
        print("\n  SUMMARY: 11/11 STRICT CREATION HARD PASS & 9/9 HARD PASS (Rulebook v5.1 Compliant)")
    else:
        print("\n  SUMMARY: 9/9 HARD PASS (Rulebook v5.1 Compliant)")
    return True


def discover_library_puzzles(library_ts: Path) -> List[Tuple[str, Path, Path, int]]:
    """Extracts active puzzle entries directly from src/data/puzzleLibrary.ts."""
    text = library_ts.read_text(encoding="utf-8")
    lib_idx = text.find("export const PUZZLE_LIBRARY")
    if lib_idx < 0:
        return []
    body = text[lib_idx:]
    pattern = re.compile(
        r"id:\s*'([^']+)'[\s\S]*?name:\s*['\"]([^'\"]+)['\"][\s\S]*?zoneCount:\s*(\d+)[\s\S]*?"
        r"frontAssetPath:\s*'([^']+)'[\s\S]*?backAssetPath:\s*'([^']+)'",
        re.MULTILINE,
    )
    results: List[Tuple[str, Path, Path, int]] = []
    for m in pattern.finditer(body):
        _pid, name, zc, fp, bp = m.groups()
        results.append((name, Path("public") / fp.lstrip("/"), Path("public") / bp.lstrip("/"), int(zc)))
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Rulebook v5.1 9-Point Core + 11-Point Strict Creation Verifier")
    parser.add_argument("--manifest", type=Path, default=None, help="Path to puzzles.manifest.json")
    parser.add_argument("--front", type=Path, default=None, help="Single puzzle Front JPEG")
    parser.add_argument("--back", type=Path, default=None, help="Single puzzle Back JPEG")
    parser.add_argument("--zones", type=int, default=2, choices=(2, 3), help="Number of active zones (2 or 3)")
    parser.add_argument("--title", type=str, default="Single Puzzle", help="Display title for single-puzzle mode")
    parser.add_argument("--strict", action="store_true", help="Enforce Checks 10 & 11 (Rulebook Sec 4 & 5 creation gates)")
    args = parser.parse_args()

    if args.front and args.back:
        ok = verify_single_puzzle(
            args.title, args.front, args.back, num_zones=args.zones, strict_creation=args.strict
        )
        return 0 if ok else 1

    manifest_path = args.manifest or Path("src/data/puzzles.manifest.json")
    if manifest_path.exists():
        entries = json.loads(manifest_path.read_text(encoding="utf-8"))
        puzzles = entries.get("puzzles", entries) if isinstance(entries, dict) else entries
        all_ok = True
        for p in puzzles:
            fp = Path("public") / p["front"].lstrip("/") if not Path(p["front"]).exists() else Path(p["front"])
            bp = Path("public") / p["back"].lstrip("/") if not Path(p["back"]).exists() else Path(p["back"])
            nz = int(p.get("zones", 2))
            all_ok = (
                verify_single_puzzle(
                    p.get("title", p.get("id", fp.stem)), fp, bp, num_zones=nz, strict_creation=args.strict
                )
                and all_ok
            )
        return 0 if all_ok else 1

    library_ts = Path("src/data/puzzleLibrary.ts")
    if library_ts.exists():
        lib_puzzles = discover_library_puzzles(library_ts)
        if lib_puzzles:
            all_ok = True
            for title, fp, bp, nz in lib_puzzles:
                all_ok = verify_single_puzzle(title, fp, bp, num_zones=nz, strict_creation=args.strict) and all_ok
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
            nz = 2
            all_ok = (
                verify_single_puzzle(fp.stem.replace("_front", ""), fp, bp, num_zones=nz, strict_creation=args.strict)
                and all_ok
            )
        return 0 if all_ok else 1

    parser.print_help()
    return 1


if __name__ == "__main__":
    sys.exit(main())

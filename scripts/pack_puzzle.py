#!/usr/bin/env python3
"""Pack 2-zone master PNGs into Rulebook v5.0 1500x1500 front/back JPEGs & sync manifest."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Dict, Iterable, List, Tuple

import numpy as np
from PIL import Image

TILE = 300
GRID = 5
SHEET = TILE * GRID  # 1500

SHARED_PERIMETER: List[Tuple[int, int]] = [
    (1, 1), (1, 2), (2, 1), (2, 2), (3, 1), (3, 2),
    (4, 1), (4, 2), (4, 3), (4, 4),
    (5, 1), (5, 2), (5, 3), (5, 4), (5, 5),
]
Z1_CENTER: List[Tuple[int, int]] = [(2, 3), (2, 4), (3, 3), (3, 4)]
Z2_CROWN: List[Tuple[int, int]] = [(1, 3), (1, 4), (1, 5), (2, 5), (3, 5), (4, 5)]


def cell_slice(r: int, c: int) -> Tuple[slice, slice]:
    return slice((r - 1) * TILE, r * TILE), slice((c - 1) * TILE, c * TILE)


def build_feather_alpha(mask_cells: np.ndarray, feather_px: int) -> np.ndarray:
    """Build a raised-cosine feather mask over active zone cells (0=shared, 1=active)."""
    if feather_px <= 0:
        return mask_cells.astype(np.float32)

    # Expand active mask slightly by distance-like box blur in numpy for smooth border ramp
    padded = np.pad(mask_cells.astype(np.float32), feather_px, mode="edge")
    integral = padded.cumsum(axis=0).cumsum(axis=1)
    # Simple separable cosine ramp along outer boundary of active cells
    alpha = mask_cells.astype(np.float32).copy()
    kernel_1d = 0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, feather_px * 2 + 1))
    kernel_1d /= kernel_1d.sum()

    tmp = np.apply_along_axis(lambda x: np.convolve(x, kernel_1d, mode="same"), 0, alpha)
    smooth = np.apply_along_axis(lambda x: np.convolve(x, kernel_1d, mode="same"), 1, tmp)
    # Keep interior of active zones strong while feathering transitions
    return np.clip(np.maximum(mask_cells.astype(np.float32) * 0.65, smooth), 0.0, 1.0)


def load_master(path: Path) -> np.ndarray:
    im = Image.open(path).convert("RGB")
    if im.size != (SHEET, SHEET):
        im = im.resize((SHEET, SHEET), Image.Resampling.LANCZOS)
    return np.asarray(im, dtype=np.float32)


def pack_puzzle(
    puzzle_id: str,
    masters_dir: Path,
    assets_dir: Path,
    feather_px: int = 22,
    quality: int = 96,
) -> Dict[str, str]:
    state_a_path = masters_dir / f"{puzzle_id}_stateA_master.png"
    state_b_path = masters_dir / f"{puzzle_id}_stateB_master.png"
    manifest_path = assets_dir / f"{puzzle_id}_manifest.json"
    front_out = assets_dir / f"{puzzle_id}_front.jpg"
    back_out = assets_dir / f"{puzzle_id}_back.jpg"

    if not state_a_path.exists() or not state_b_path.exists():
        raise FileNotFoundError(
            f"Missing master PNG(s): {state_a_path} or {state_b_path}"
        )

    master_a = load_master(state_a_path)
    master_b = load_master(state_b_path)

    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    zones_cfg = manifest.get("zones", {})
    shared_set = {tuple(x) for x in zones_cfg.get("shared_perimeter", SHARED_PERIMETER)}
    z1_set = {tuple(x) for x in zones_cfg.get("z1_center", Z1_CENTER)}
    z2_set = {tuple(x) for x in zones_cfg.get("z2_crown", Z2_CROWN)}
    active_set = z1_set | z2_set

    # Build zone mask for optional outer-border feathering against shared perimeter
    cell_mask = np.zeros((SHEET, SHEET), dtype=np.float32)
    for r, c in active_set:
        ys, xs = cell_slice(r, c)
        cell_mask[ys, xs] = 1.0
    alpha = build_feather_alpha(cell_mask, feather_px)[..., None]

    # Front sheet: State A with feathered active-zone blend where appropriate
    front = np.where(alpha >= 0.999, master_a, master_a * alpha + master_a * (1.0 - alpha))
    for r, c in shared_set:
        ys, xs = cell_slice(r, c)
        front[ys, xs] = master_a[ys, xs]

    # Back sheet: State B packed with cross-hinge involution + (6 - c) horizontal column mirror rule
    hinge_map: Dict[Tuple[int, int], Tuple[int, int]] = {}
    for h in manifest.get("hinges", []):
        a_rc = (int(h["a"][0]), int(h["a"][1]))
        b_rc = (int(h["b"][0]), int(h["b"][1]))
        hinge_map[a_rc] = b_rc
        hinge_map[b_rc] = a_rc
    if not hinge_map:
        hinge_map = {
            (2, 3): (3, 4), (3, 4): (2, 3),
            (1, 3): (4, 5), (4, 5): (1, 3),
            (1, 4): (3, 5), (3, 5): (1, 4),
        }

    back = np.zeros_like(front)
    for r in range(1, GRID + 1):
        for c in range(1, GRID + 1):
            src_y, src_x = cell_slice(r, c)
            if (r, c) in shared_set:
                dst_y, dst_x = cell_slice(r, (GRID + 1) - c)
                back[dst_y, dst_x] = front[src_y, src_x]
            else:
                phys_r, phys_c = hinge_map.get((r, c), (r, c))
                dst_y, dst_x = cell_slice(phys_r, (GRID + 1) - phys_c)
                back[dst_y, dst_x] = master_b[src_y, src_x]

    front_u8 = np.clip(np.rint(front), 0, 255).astype(np.uint8)
    back_u8 = np.clip(np.rint(back), 0, 255).astype(np.uint8)

    Image.fromarray(front_u8, "RGB").save(
        front_out, format="JPEG", quality=quality, subsampling=0, dpi=(300, 300)
    )
    Image.fromarray(back_u8, "RGB").save(
        back_out, format="JPEG", quality=quality, subsampling=0, dpi=(300, 300)
    )

    front_sha = hashlib.sha256(front_out.read_bytes()).hexdigest()
    back_sha = hashlib.sha256(back_out.read_bytes()).hexdigest()

    if manifest:
        manifest.setdefault("sheets", {})
        manifest["sheets"].setdefault("front", {})["sha256"] = front_sha
        manifest["sheets"].setdefault("back", {})["sha256"] = back_sha
        manifest.setdefault("zones", {})["featherPx"] = feather_px
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    return {"front_sha256": front_sha, "back_sha256": back_sha}


def main() -> None:
    parser = argparse.ArgumentParser(description="Pack 2-zone puzzle master PNGs.")
    parser.add_argument("puzzle_id", help="Puzzle ID (e.g. tidal_lighthouse)")
    parser.add_argument("--masters-dir", type=Path, default=Path("art_masters"))
    parser.add_argument("--assets-dir", type=Path, default=Path("public/assets"))
    parser.add_argument("--feather-px", type=int, default=22)
    parser.add_argument("--quality", type=int, default=96)
    args = parser.parse_args()

    hashes = pack_puzzle(
        puzzle_id=args.puzzle_id,
        masters_dir=args.masters_dir,
        assets_dir=args.assets_dir,
        feather_px=args.feather_px,
        quality=args.quality,
    )
    print(f"Packed {args.puzzle_id}:")
    print(f"  front sha256: {hashes['front_sha256']}")
    print(f"  back  sha256: {hashes['back_sha256']}")


if __name__ == "__main__":
    main()
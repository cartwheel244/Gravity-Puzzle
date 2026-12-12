import type {
  DropResolution,
  FieldTile,
  OutcomeDefinition,
  PlacedTile,
  RotSteps,
  TileSide,
  VPocket,
} from '../types/puzzle';

export const ALL_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    title: 'The Unhatched Woodland Egg',
    subtitle: 'A quiet speckled egg nestled deep within the ancient oak hollow.',
    centerState: 'EGG_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'HATCHING_OWL',
    title: 'The Hatching Baby Owl',
    subtitle: 'Wide-eyed owlet emerging from cracked shell beneath ivy boughs.',
    centerState: 'OWL_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'GUARDIAN_DRAGON',
    title: 'The Winged Guardian Dragon',
    subtitle: 'A scaled woodland guardian keeping watch above the unhatched egg.',
    centerState: 'EGG_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
  {
    id: 'OWL_AND_DRAGON',
    title: 'The Hatching Owl & Guardian Dragon',
    subtitle: 'Both hidden wonders awakened together inside the secret hollow.',
    centerState: 'OWL_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
] as const;

export function makeTileId(r: number, c: number): string {
  return `T-${r}-${c}`;
}

export function coordKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function uvKey(u: number, v: number): string {
  return `${u},${v}`;
}

/**
 * Diagonal lattice transformation:
 * u = 5 - r (0..4), v = c - 1 (0..4)
 */
export function rcToUv(r: number, c: number): { u: number; v: number } {
  return { u: 5 - r, v: c - 1 };
}

export function uvToRc(u: number, v: number): { r: number; c: number } {
  return { r: 5 - u, c: v + 1 };
}

/**
 * Exact screen center of board cell (u, v) relative to bottom apex (cx0, cy0),
 * where h = S / Math.SQRT2.
 */
export function cellScreenCenter(
  u: number,
  v: number,
  cx0: number,
  cy0: number,
  h: number
): { x: number; y: number } {
  return {
    x: cx0 + (v - u) * h,
    y: cy0 - (u + v) * h,
  };
}

export function normalizeRotSteps(visualRotSteps: number): RotSteps {
  return (((visualRotSteps % 4) + 4) % 4) as RotSteps;
}

const OWL_ZONE = new Set<string>(['3,3', '2,3', '3,4', '2,4']);
const DRAGON_ZONE = new Set<string>(['1,3', '4,5', '1,4', '3,5', '2,5', '1,5']);

// Cross-paired hinge requirements for OWL_CENTER: board (r,c) -> required physical tile (homeR, homeC)
const OWL_CENTER_REQUIRED_TILE: Record<string, { r: number; c: number }> = {
  '3,3': { r: 3, c: 3 },
  '3,4': { r: 2, c: 3 }, // T(2,3) sideB at board (3,4)
  '2,3': { r: 3, c: 4 }, // T(3,4) sideB at board (2,3)
  '2,4': { r: 2, c: 4 },
};

// Cross-paired hinge requirements for DRAGON_CANOPY: board (r,c) -> required physical tile (homeR, homeC)
const DRAGON_CANOPY_REQUIRED_TILE: Record<string, { r: number; c: number }> = {
  '4,5': { r: 1, c: 3 }, // T(1,3) sideB at board (4,5)
  '1,3': { r: 4, c: 5 }, // T(4,5) sideB at board (1,3)
  '3,5': { r: 1, c: 4 }, // T(1,4) sideB at board (3,5)
  '1,4': { r: 3, c: 5 }, // T(3,5) sideB at board (1,4)
  '2,5': { r: 2, c: 5 }, // T(2,5) sideB at board (2,5)
  '1,5': { r: 1, c: 5 }, // T(1,5) sideB at board (1,5)
};

export function isOwlZoneCell(r: number, c: number): boolean {
  return OWL_ZONE.has(coordKey(r, c));
}

export function isDragonZoneCell(r: number, c: number): boolean {
  return DRAGON_ZONE.has(coordKey(r, c));
}

export function isSharedWoodlandCell(r: number, c: number): boolean {
  const key = coordKey(r, c);
  return !OWL_ZONE.has(key) && !DRAGON_ZONE.has(key);
}

/**
 * Checks whether a single placed tile at board cell (boardR, boardC)
 * with (tileHomeR, tileHomeC, shownSide, rotSteps) is compatible with a specific outcome.
 */
export function isPlacementValidForOutcome(
  outcome: OutcomeDefinition,
  boardR: number,
  boardC: number,
  tileHomeR: number,
  tileHomeC: number,
  shownSide: TileSide,
  rotSteps: RotSteps
): boolean {
  if (rotSteps !== 0) {
    return false;
  }

  const key = coordKey(boardR, boardC);

  if (OWL_ZONE.has(key)) {
    if (outcome.centerState === 'EGG_CENTER') {
      return tileHomeR === boardR && tileHomeC === boardC && shownSide === 'A';
    } else {
      const req = OWL_CENTER_REQUIRED_TILE[key];
      return (
        Boolean(req) &&
        tileHomeR === req.r &&
        tileHomeC === req.c &&
        shownSide === 'B'
      );
    }
  }

  if (DRAGON_ZONE.has(key)) {
    if (outcome.canopyState === 'WOODLAND_CANOPY') {
      return tileHomeR === boardR && tileHomeC === boardC && shownSide === 'A';
    } else {
      const req = DRAGON_CANOPY_REQUIRED_TILE[key];
      return (
        Boolean(req) &&
        tileHomeR === req.r &&
        tileHomeC === req.c &&
        shownSide === 'B'
      );
    }
  }

  // 15 Shared Woodland Tiles: Twin-Face Equivalence Rule (both sideA and sideB valid at home slot with rotSteps === 0)
  return tileHomeR === boardR && tileHomeC === boardC;
}

/**
 * Dynamically computes the subset of the 4 complete outcomes compatible with all tiles currently resting on the board.
 */
export function getCompatibleOutcomes(
  placedTiles: readonly Pick<
    PlacedTile,
    'boardR' | 'boardC' | 'homeR' | 'homeC' | 'side' | 'rotSteps'
  >[]
): OutcomeDefinition[] {
  return ALL_OUTCOMES.filter((outcome) =>
    placedTiles.every((p) =>
      isPlacementValidForOutcome(
        outcome,
        p.boardR,
        p.boardC,
        p.homeR,
        p.homeC,
        p.side,
        p.rotSteps
      )
    )
  );
}

/**
 * Validates dropping a candidate tile onto board cell (boardR, boardC) given existing resting board tiles.
 */
export function validateCandidatePlacement(
  existingPlacedTiles: readonly Pick<
    PlacedTile,
    'boardR' | 'boardC' | 'homeR' | 'homeC' | 'side' | 'rotSteps'
  >[],
  candidate: {
    boardR: number;
    boardC: number;
    homeR: number;
    homeC: number;
    side: TileSide;
    rotSteps: RotSteps;
  }
): { valid: boolean; compatibleOutcomes: OutcomeDefinition[] } {
  if (candidate.rotSteps !== 0) {
    return { valid: false, compatibleOutcomes: [] };
  }
  const compatibleOutcomes = getCompatibleOutcomes([
    ...existingPlacedTiles,
    candidate,
  ]);
  return {
    valid: compatibleOutcomes.length > 0,
    compatibleOutcomes,
  };
}

/**
 * Returns true if board cell (u, v) is an exposed top-edge tile that can be lifted/moved.
 * Starter tile at apex (0, 0) is permanently locked.
 */
export function isExposedTopEdgeTile(
  u: number,
  v: number,
  occupiedUvKeys: ReadonlySet<string>
): boolean {
  if (u === 0 && v === 0) return false;
  if (!occupiedUvKeys.has(uvKey(u, v))) return false;
  const upperLeftFree = u === 4 || !occupiedUvKeys.has(uvKey(u + 1, v));
  const upperRightFree = v === 4 || !occupiedUvKeys.has(uvKey(u, v + 1));
  return upperLeftFree && upperRightFree;
}

/**
 * Computes all physically supported open V-pockets (u, v) sorted left-to-right,
 * together with their exact ±45° terrain ridge intervals [leftRidgeX, rightRidgeX].
 */
export function getSupportedOpenPockets(
  occupiedUvKeys: ReadonlySet<string>,
  cx0: number,
  cy0: number,
  h: number
): VPocket[] {
  const rawPockets: Array<{
    u: number;
    v: number;
    r: number;
    c: number;
    x: number;
    y: number;
  }> = [];

  for (let u = 0; u <= 4; u++) {
    for (let v = 0; v <= 4; v++) {
      if (occupiedUvKeys.has(uvKey(u, v))) continue;
      const supportedLeft = u === 0 || occupiedUvKeys.has(uvKey(u - 1, v));
      const supportedRight = v === 0 || occupiedUvKeys.has(uvKey(u, v - 1));
      if (supportedLeft && supportedRight) {
        const { r, c } = uvToRc(u, v);
        const { x, y } = cellScreenCenter(u, v, cx0, cy0, h);
        rawPockets.push({ u, v, r, c, x, y });
      }
    }
  }

  rawPockets.sort((a, b) => a.x - b.x);
  if (rawPockets.length === 0) return [];

  const m = rawPockets.length;
  const first = rawPockets[0];
  const last = rawPockets[m - 1];

  // Outer funnel bounds:
  // If v_1 === 0, left V-rail extends up-left to cx0 - 5.15 * h.
  // If v_1 > 0, (4, v_1 - 1) is already occupied at top-left rim; its ridge peak sits at cx0 + (v_1 - 5) * h.
  const outerLeftX =
    first.v === 0 ? cx0 - 5.15 * h : cx0 + (first.v - 5) * h;

  // By symmetry: if u_m === 0, right V-rail extends up-right to cx0 + 5.15 * h.
  // If u_m > 0, (u_m - 1, 4) is occupied at top-right rim; its ridge peak sits at cx0 + (5 - u_m) * h.
  const outerRightX =
    last.u === 0 ? cx0 + 5.15 * h : cx0 + (5 - last.u) * h;

  return rawPockets.map((p, idx) => {
    const leftRidgeX =
      idx === 0
        ? outerLeftX
        : cx0 + (rawPockets[idx].v - rawPockets[idx - 1].u) * h;
    const rightRidgeX =
      idx === m - 1
        ? outerRightX
        : cx0 + (rawPockets[idx + 1].v - rawPockets[idx].u) * h;
    return {
      ...p,
      leftRidgeX,
      rightRidgeX,
    };
  });
}

/**
 * Given a cursor/release X coordinate above the V-frame, determines the target supported open V-pocket
 * and the exact (contactX, contactY) point where a vertically falling tile contacts the ±45° slope.
 */
export function resolveTargetPocketForDropX(
  pockets: readonly VPocket[],
  dropX: number
): DropResolution | null {
  if (pockets.length === 0) return null;

  const minX = pockets[0].leftRidgeX;
  const maxX = pockets[pockets.length - 1].rightRidgeX;
  const clampedDropX = Math.max(minX, Math.min(maxX, dropX));

  let chosen = pockets[pockets.length - 1];
  for (let i = 0; i < pockets.length; i++) {
    const p = pockets[i];
    if (clampedDropX <= p.rightRidgeX) {
      chosen = p;
      break;
    }
  }

  // Within chosen pocket's basin, the ±45° V-trough terrain for tile centers satisfies:
  // Y_terrain(X) = chosen.y - |X - chosen.x|
  const contactX = clampedDropX;
  const contactY = chosen.y - Math.abs(clampedDropX - chosen.x);

  return {
    pocket: chosen,
    clampedDropX,
    contactX,
    contactY,
  };
}

/**
 * Builds the piecewise-linear ±45° upper terrain polyline (for tile centers, or shifted by +h in Y for visual top-edge highlight).
 */
export function getUpperTerrainPoints(
  pockets: readonly VPocket[]
): Array<{ x: number; y: number; kind: 'ridge' | 'valley' }> {
  if (pockets.length === 0) return [];
  const pts: Array<{ x: number; y: number; kind: 'ridge' | 'valley' }> = [];

  const first = pockets[0];
  pts.push({
    x: first.leftRidgeX,
    y: first.y - Math.abs(first.leftRidgeX - first.x),
    kind: 'ridge',
  });

  for (let i = 0; i < pockets.length; i++) {
    const p = pockets[i];
    pts.push({ x: p.x, y: p.y, kind: 'valley' });
    pts.push({
      x: p.rightRidgeX,
      y: p.y - Math.abs(p.rightRidgeX - p.x),
      kind: 'ridge',
    });
  }

  return pts;
}

/**
 * Returns all Field tiles that can legally be placed into at least one currently supported
 * open V-pocket (under either Side A or Side B at rotSteps = 0) without violating any compatible outcome.
 */
export function findPlayableFieldTiles(
  placedTiles: readonly Pick<
    PlacedTile,
    'boardR' | 'boardC' | 'homeR' | 'homeC' | 'side' | 'rotSteps'
  >[],
  fieldTiles: readonly FieldTile[],
  openPockets: readonly Pick<VPocket, 'r' | 'c'>[]
): FieldTile[] {
  if (openPockets.length === 0 || fieldTiles.length === 0) return [];

  return fieldTiles.filter((ft) =>
    openPockets.some(
      (pocket) =>
        validateCandidatePlacement(placedTiles, {
          boardR: pocket.r,
          boardC: pocket.c,
          homeR: ft.homeR,
          homeC: ft.homeC,
          side: 'A',
          rotSteps: 0,
        }).valid ||
        validateCandidatePlacement(placedTiles, {
          boardR: pocket.r,
          boardC: pocket.c,
          homeR: ft.homeR,
          homeC: ft.homeC,
          side: 'B',
          rotSteps: 0,
        }).valid
    )
  );
}

/**
 * Creates a fresh game state:
 * - Starter tile T(5,1) locked at bottom V-apex (u=0, v=0) showing sideA, rotSteps = 0.
 * - Remaining 24 tiles shuffled in random order across slots 0..23 with random side ('A' | 'B') and random rotSteps (0..3).
 */
export function createShuffledGame(rng: () => number = Math.random): {
  starterTile: PlacedTile;
  fieldTiles: FieldTile[];
} {
  const starterTile: PlacedTile = {
    tileId: makeTileId(5, 1),
    homeR: 5,
    homeC: 1,
    u: 0,
    v: 0,
    boardR: 5,
    boardC: 1,
    side: 'A',
    rotSteps: 0,
    visualRotSteps: 0,
    locked: true,
  };

  const coords: Array<{ r: number; c: number }> = [];
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      if (r === 5 && c === 1) continue;
      coords.push({ r, c });
    }
  }

  // Fisher-Yates shuffle
  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = coords[i];
    coords[i] = coords[j];
    coords[j] = tmp;
  }

  const fieldTiles: FieldTile[] = coords.map(({ r, c }, slotIndex) => {
    const side: TileSide = rng() < 0.5 ? 'A' : 'B';
    const rotSteps = (Math.floor(rng() * 4) % 4) as RotSteps;
    return {
      tileId: makeTileId(r, c),
      homeR: r,
      homeC: c,
      slotIndex,
      side,
      rotSteps,
      visualRotSteps: rotSteps,
    };
  });

  return { starterTile, fieldTiles };
}

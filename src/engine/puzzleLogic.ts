import type {
  DropResolution,
  FieldTile,
  OutcomeDefinition,
  PlacedTile,
  RotSteps,
  TileSide,
  VPocket,
  ZoneCount,
  ZoneTopology,
} from '../types/puzzle';

export const ALL_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Dormant Egg & Oak Hollow',
    subtitle:
      'A quiet speckled egg nestled deep within the ancient mossy oak hollow.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Hatching Baby Owl',
    subtitle:
      'A wide-eyed owlet emerges from its cracked shell beneath the woodland ivy boughs.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Guardian Dragon & Brass Lantern',
    subtitle:
      'A scaled woodland dragon and glowing brass lantern keep watch above the dormant egg.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Hatching Owl, Dragon & Brass Lantern',
    subtitle:
      'Owlet, guardian dragon, and warm brass lantern all awaken together inside the secret hollow.',
    zones: ['B', 'B'],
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
 * Exact sub-pixel screen center of board cell (u, v) relative to bottom apex (cx0, cy0),
 * where h = S / Math.SQRT2 (no premature Math.round so rotated tiles abut flush).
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

// Rulebook v4.0 Generalized K-Zone Topologies & Cross-Paired Involution Hinges
// (Back sheet mirrored at column 6 - c):
export const ZONE_TOPOLOGIES: readonly ZoneTopology[] = [
  // Z1 (4 tiles — Central Focal Diamond): (3,3), (2,3)<->(3,4), (2,4)
  {
    cells: new Set<string>(['3,3', '2,3', '3,4', '2,4']),
    sideBRequiredTile: {
      '3,3': { r: 3, c: 3 },
      '3,4': { r: 2, c: 3 }, // cross-hinge
      '2,3': { r: 3, c: 4 }, // cross-hinge
      '2,4': { r: 2, c: 4 },
    },
  },
  // Z2 (6 tiles — Upper-Right Crown L-Zone): (1,3)<->(4,5), (1,4)<->(3,5), (2,5), (1,5)
  {
    cells: new Set<string>(['1,3', '4,5', '1,4', '3,5', '2,5', '1,5']),
    sideBRequiredTile: {
      '4,5': { r: 1, c: 3 }, // cross-hinge 1
      '1,3': { r: 4, c: 5 }, // cross-hinge 1
      '3,5': { r: 1, c: 4 }, // cross-hinge 2
      '1,4': { r: 3, c: 5 }, // cross-hinge 2
      '2,5': { r: 2, c: 5 },
      '1,5': { r: 1, c: 5 },
    },
  },
  // Z3 (4 tiles — Lower-Center Horizon Deck, active when K >= 3 on Neon Horizon): (4,2)<->(5,3), (4,3), (5,4)
  {
    cells: new Set<string>(['4,2', '4,3', '5,3', '5,4']),
    sideBRequiredTile: {
      '5,3': { r: 4, c: 2 }, // cross-hinge
      '4,2': { r: 5, c: 3 }, // cross-hinge
      '4,3': { r: 4, c: 3 },
      '5,4': { r: 5, c: 4 },
    },
  },
] as const;

// Midnight Belltower 3-Zone Logical-OR Midnight Clock Topology (15 Z_shared + 3 Z1 + 6 Z2 + 1 Z3 = 25):
// - Z1 (3 tiles — Lower Belfry Trumpeters & Flanking Lanterns): (3,3) direct, (2,3)<->(3,4) cross-hinge
// - Z2 (6 tiles — Upper Sky Fireworks & Lanterns): (1,3)<->(4,5), (1,4)<->(3,5), (2,5), (1,5)
// - Z3 (1 tile — Clock Dial & Belfry Bell): (2,4) direct (Side A = 11:55, Side B = 12:00 midnight)
export const MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES: readonly ZoneTopology[] = [
  {
    cells: new Set<string>(['3,3', '2,3', '3,4']),
    sideBRequiredTile: {
      '3,3': { r: 3, c: 3 },
      '3,4': { r: 2, c: 3 }, // cross-hinge
      '2,3': { r: 3, c: 4 }, // cross-hinge
    },
  },
  ZONE_TOPOLOGIES[1],
  {
    cells: new Set<string>(['2,4']),
    sideBRequiredTile: {
      '2,4': { r: 2, c: 4 }, // direct clock dial & belfry bell
    },
  },
] as const;

export function isZ1Cell(r: number, c: number): boolean {
  return ZONE_TOPOLOGIES[0].cells.has(coordKey(r, c));
}

export function isZ2Cell(r: number, c: number): boolean {
  return ZONE_TOPOLOGIES[1].cells.has(coordKey(r, c));
}

export function isZ3Cell(r: number, c: number): boolean {
  return ZONE_TOPOLOGIES[2].cells.has(coordKey(r, c));
}

export function isSharedCell(
  r: number,
  c: number,
  zoneCount: ZoneCount = 2
): boolean {
  const key = coordKey(r, c);
  const activeZones = Math.min(zoneCount, ZONE_TOPOLOGIES.length);
  for (let k = 0; k < activeZones; k++) {
    if (ZONE_TOPOLOGIES[k].cells.has(key)) return false;
  }
  return true;
}

// Backwards-compatible aliases
export const isOwlZoneCell = isZ1Cell;
export const isDragonZoneCell = isZ2Cell;
export function isSharedWoodlandCell(r: number, c: number): boolean {
  return isSharedCell(r, c, 2);
}

const SHARED_ALLOWED_SIDES: readonly TileSide[] = ['A', 'B'];
const SIDE_A_ONLY: readonly TileSide[] = ['A'];
const SIDE_B_ONLY: readonly TileSide[] = ['B'];

/**
 * Generalized K-zone cell requirement resolver for outcome O_m at board cell (boardR, boardC):
 * - Active zone Z_k (0 <= k < outcome.zones.length):
 *   - State 'A': expectedTileId = T(r,c), allowedSides = ['A']
 *   - State 'B': expectedTileId = T(hinge(r,c)), allowedSides = ['B']
 * - Shared tile Z_shared:
 *   - expectedTileId = T(r,c), allowedSides = ['A', 'B'] (Twin-Face Equivalence)
 */
export function getRequiredTileForOutcomeCell(
  outcome: OutcomeDefinition,
  boardR: number,
  boardC: number
): {
  expectedTileId: string;
  homeR: number;
  homeC: number;
  side: TileSide;
  allowedSides: readonly TileSide[];
  isShared: boolean;
} {
  const key = coordKey(boardR, boardC);
  const topologies = outcome.zoneTopologies ?? ZONE_TOPOLOGIES;
  const activeZones = Math.min(outcome.zones.length, topologies.length);

  for (let k = 0; k < activeZones; k++) {
    const topology = topologies[k];
    if (topology.cells.has(key)) {
      const zoneState = outcome.zones[k];
      if (zoneState === 'A') {
        return {
          expectedTileId: makeTileId(boardR, boardC),
          homeR: boardR,
          homeC: boardC,
          side: 'A',
          allowedSides: SIDE_A_ONLY,
          isShared: false,
        };
      }
      const req = topology.sideBRequiredTile[key];
      return {
        expectedTileId: makeTileId(req.r, req.c),
        homeR: req.r,
        homeC: req.c,
        side: 'B',
        allowedSides: SIDE_B_ONLY,
        isShared: false,
      };
    }
  }

  return {
    expectedTileId: makeTileId(boardR, boardC),
    homeR: boardR,
    homeC: boardC,
    side: 'A',
    allowedSides: SHARED_ALLOWED_SIDES,
    isShared: true,
  };
}

export function expectedTileId(
  outcome: OutcomeDefinition,
  boardR: number,
  boardC: number
): string {
  return getRequiredTileForOutcomeCell(outcome, boardR, boardC).expectedTileId;
}

export function allowedSides(
  outcome: OutcomeDefinition,
  boardR: number,
  boardC: number
): readonly TileSide[] {
  return getRequiredTileForOutcomeCell(outcome, boardR, boardC).allowedSides;
}

/**
 * Single-cell compatibility check `compat(p, (r,c), O_m)`:
 * True iff rotSteps === 0 && tileId === expectedTileId(O_m, r, c) && allowedSides(O_m, r, c).includes(shownSide).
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

  const req = getRequiredTileForOutcomeCell(outcome, boardR, boardC);
  return (
    tileHomeR === req.homeR &&
    tileHomeC === req.homeC &&
    req.allowedSides.includes(shownSide)
  );
}

/**
 * Order-independent global compatibility set `O_live(B)`:
 * Filters the puzzle's allowed outcomes catalog `O` to those consistent with every placed tile on board `B`.
 */
export function getCompatibleOutcomes(
  placedTiles: readonly Pick<
    PlacedTile,
    'boardR' | 'boardC' | 'homeR' | 'homeC' | 'side' | 'rotSteps'
  >[],
  allowedOutcomes: readonly OutcomeDefinition[] = ALL_OUTCOMES
): OutcomeDefinition[] {
  return allowedOutcomes.filter((outcome) =>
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
 * Computes `O_next = O_live(B ∪ {candidate})` for dropping a candidate tile into board cell (boardR, boardC).
 * Accepts iff candidate.rotSteps === 0 && O_next.length > 0.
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
  },
  allowedOutcomes: readonly OutcomeDefinition[] = ALL_OUTCOMES
): { valid: boolean; compatibleOutcomes: OutcomeDefinition[] } {
  if (candidate.rotSteps !== 0) {
    return { valid: false, compatibleOutcomes: [] };
  }
  const compatibleOutcomes = getCompatibleOutcomes(
    [...existingPlacedTiles, candidate],
    allowedOutcomes
  );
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

  const outerLeftX =
    first.v === 0 ? cx0 - 5.15 * h : cx0 + (first.v - 5) * h;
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
 * Builds the piecewise-linear ±45° upper terrain polyline.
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
 * Returns all Field tiles whose CURRENTLY DISPLAYED face (`ft.side`) can legally be placed
 * into at least one currently supported open V-pocket (at rotSteps = 0) without emptying `O_live`.
 */
export function findPlayableFieldTiles(
  placedTiles: readonly Pick<
    PlacedTile,
    'boardR' | 'boardC' | 'homeR' | 'homeC' | 'side' | 'rotSteps'
  >[],
  fieldTiles: readonly FieldTile[],
  openPockets: readonly Pick<VPocket, 'r' | 'c'>[],
  allowedOutcomes: readonly OutcomeDefinition[] = ALL_OUTCOMES
): FieldTile[] {
  if (openPockets.length === 0 || fieldTiles.length === 0) return [];

  return fieldTiles.filter((ft) =>
    openPockets.some(
      (pocket) =>
        validateCandidatePlacement(
          placedTiles,
          {
            boardR: pocket.r,
            boardC: pocket.c,
            homeR: ft.homeR,
            homeC: ft.homeC,
            side: ft.side,
            rotSteps: 0,
          },
          allowedOutcomes
        ).valid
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

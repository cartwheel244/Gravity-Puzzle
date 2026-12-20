import { describe, expect, it } from 'vitest';
import {
  ALL_OUTCOMES,
  cellScreenCenter,
  createShuffledGame,
  findPlayableFieldTiles,
  getCompatibleOutcomes,
  getRequiredTileForOutcomeCell,
  getSupportedOpenPockets,
  isExposedTopEdgeTile,
  isSharedCell,
  isZ1Cell,
  isZ2Cell,
  isZ3Cell,
  rcToUv,
  resolveTargetPocketForDropX,
  uvKey,
  uvToRc,
  validateCandidatePlacement,
} from './puzzleLogic';
import {
  NEON_HORIZON_OUTCOMES,
  PUZZLE_LIBRARY,
} from '../data/puzzleLibrary';
import type {
  OutcomeDefinition,
  OutcomeTuple,
  PlacedTile,
  TileSide,
} from '../types/puzzle';

type PlacementSpec = {
  boardR: number;
  boardC: number;
  homeR: number;
  homeC: number;
  side: TileSide;
  rotSteps: 0;
};

function buildCompleteBoardForZones(
  zones: OutcomeTuple,
  sharedSideSelector: (r: number, c: number) => TileSide = () => 'A'
): PlacementSpec[] {
  const [z1, z2, z3] = zones;
  const zoneCount = zones.length;
  const placements: PlacementSpec[] = [];

  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      if (isZ1Cell(r, c)) {
        if (z1 === 'A') {
          placements.push({
            boardR: r,
            boardC: c,
            homeR: r,
            homeC: c,
            side: 'A',
            rotSteps: 0,
          });
        } else {
          // Z1 cross-paired hinge: (3,3) direct, (2,3)<->(3,4) cross-hinge, (2,4) direct
          const map: Record<string, [number, number]> = {
            '3,3': [3, 3],
            '3,4': [2, 3],
            '2,3': [3, 4],
            '2,4': [2, 4],
          };
          const [hr, hc] = map[`${r},${c}`];
          placements.push({
            boardR: r,
            boardC: c,
            homeR: hr,
            homeC: hc,
            side: 'B',
            rotSteps: 0,
          });
        }
      } else if (isZ2Cell(r, c)) {
        if (z2 === 'A') {
          placements.push({
            boardR: r,
            boardC: c,
            homeR: r,
            homeC: c,
            side: 'A',
            rotSteps: 0,
          });
        } else {
          // Z2 cross-paired hinges: (1,3)<->(4,5), (1,4)<->(3,5), (2,5) direct, (1,5) direct
          const map: Record<string, [number, number]> = {
            '4,5': [1, 3],
            '1,3': [4, 5],
            '3,5': [1, 4],
            '1,4': [3, 5],
            '2,5': [2, 5],
            '1,5': [1, 5],
          };
          const [hr, hc] = map[`${r},${c}`];
          placements.push({
            boardR: r,
            boardC: c,
            homeR: hr,
            homeC: hc,
            side: 'B',
            rotSteps: 0,
          });
        }
      } else if (zoneCount === 3 && isZ3Cell(r, c)) {
        if (z3 === 'A') {
          placements.push({
            boardR: r,
            boardC: c,
            homeR: r,
            homeC: c,
            side: 'A',
            rotSteps: 0,
          });
        } else {
          // Z3 cross-paired hinge: (4,2)<->(5,3), (4,3) direct, (5,4) direct
          const map: Record<string, [number, number]> = {
            '5,3': [4, 2],
            '4,2': [5, 3],
            '4,3': [4, 3],
            '5,4': [5, 4],
          };
          const [hr, hc] = map[`${r},${c}`];
          placements.push({
            boardR: r,
            boardC: c,
            homeR: hr,
            homeC: hc,
            side: 'B',
            rotSteps: 0,
          });
        }
      } else {
        placements.push({
          boardR: r,
          boardC: c,
          homeR: r,
          homeC: c,
          side: r === 5 && c === 1 ? 'A' : sharedSideSelector(r, c),
          rotSteps: 0,
        });
      }
    }
  }
  return placements;
}

describe('Rulebook v4.0 Board Geometry & Zone Partitioning', () => {
  it('maps bottom V-apex (r=5,c=1) to (u=0,v=0) and top peak (r=1,c=5) to (u=4,v=4)', () => {
    expect(rcToUv(5, 1)).toEqual({ u: 0, v: 0 });
    expect(rcToUv(1, 5)).toEqual({ u: 4, v: 4 });
    expect(rcToUv(1, 1)).toEqual({ u: 4, v: 0 });
    expect(rcToUv(5, 5)).toEqual({ u: 0, v: 4 });
    expect(uvToRc(0, 0)).toEqual({ r: 5, c: 1 });
    expect(uvToRc(4, 4)).toEqual({ r: 1, c: 5 });
  });

  it('computes exact diamond screen centers without seam drift', () => {
    const S = 80;
    const h = S / Math.SQRT2;
    expect(cellScreenCenter(0, 0, 300, 500, h)).toEqual({ x: 300, y: 500 });
    const topPeak = cellScreenCenter(4, 4, 300, 500, h);
    expect(topPeak.x).toBeCloseTo(300, 6);
    expect(topPeak.y).toBeCloseTo(500 - 8 * h, 6);
  });

  it('partitions 2-zone puzzles into 15 Z_shared + 4 Z1 + 6 Z2 disjoint cells', () => {
    let shared = 0;
    let z1 = 0;
    let z2 = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        const s = isSharedCell(r, c, 2);
        const a = isZ1Cell(r, c);
        const b = isZ2Cell(r, c);
        expect(Number(s) + Number(a) + Number(b)).toBe(1);
        if (s) shared++;
        if (a) z1++;
        if (b) z2++;
      }
    }
    expect(shared).toBe(15);
    expect(z1).toBe(4);
    expect(z2).toBe(6);
  });

  it('partitions 3-zone puzzles (Neon Horizon) into 11 Z_shared + 4 Z1 + 6 Z2 + 4 Z3 disjoint cells', () => {
    const sharedCoords: string[] = [];
    let z1 = 0;
    let z2 = 0;
    let z3 = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        const s = isSharedCell(r, c, 3);
        const a = isZ1Cell(r, c);
        const b = isZ2Cell(r, c);
        const d = isZ3Cell(r, c);
        expect(Number(s) + Number(a) + Number(b) + Number(d)).toBe(1);
        if (s) sharedCoords.push(`(${r},${c})`);
        if (a) z1++;
        if (b) z2++;
        if (d) z3++;
      }
    }
    expect(sharedCoords).toEqual([
      '(1,1)',
      '(1,2)',
      '(2,1)',
      '(2,2)',
      '(3,1)',
      '(3,2)',
      '(4,1)',
      '(4,4)',
      '(5,1)',
      '(5,2)',
      '(5,5)',
    ]);
    expect(z1).toBe(4);
    expect(z2).toBe(6);
    expect(z3).toBe(4);

    // Confirm Neon Horizon manifest references upright-diamond v2 sheets and no legacy neon_horizon_v2_*.jpg
    const neonEntry = PUZZLE_LIBRARY.find((p) => p.id === 'neon-horizon')!;
    expect(neonEntry.frontAssetAliases).toContain(
      'assets/neon_horizon_diamond_v2_front.jpg'
    );
    expect(neonEntry.backAssetAliases).toContain(
      'assets/neon_horizon_diamond_v2_back.jpg'
    );
    expect(neonEntry.frontAssetAliases).not.toContain(
      'assets/neon_horizon_v2_front.jpg'
    );
    expect(neonEntry.backAssetAliases).not.toContain(
      'assets/neon_horizon_v2_back.jpg'
    );
    expect(neonEntry.assetCacheKey).toBe('v4.1-diamond');
  });
});

describe('(a) Shared Twin-Face Acceptance (2-Zone & 3-Zone Puzzles)', () => {
  it('accepts BOTH Side A and Side B on every single Z_shared tile (15 in 2-zone, 11 in 3-zone) without pruning outcomes', () => {
    const { starterTile } = createShuffledGame();

    // Check all 15 Z_shared cells on 2-zone puzzles
    let count2ZoneShared = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        if (!isSharedCell(r, c, 2)) continue;
        count2ZoneShared++;
        for (const side of ['A', 'B'] as const) {
          const res = validateCandidatePlacement(
            r === 5 && c === 1 ? [] : [starterTile],
            {
              boardR: r,
              boardC: c,
              homeR: r,
              homeC: c,
              side,
              rotSteps: 0,
            },
            ALL_OUTCOMES
          );
          expect(res.valid).toBe(true);
          expect(res.compatibleOutcomes).toHaveLength(4);
        }
      }
    }
    expect(count2ZoneShared).toBe(15);

    // Check all 11 Z_shared cells on 3-zone Neon Horizon
    let count3ZoneShared = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        if (!isSharedCell(r, c, 3)) continue;
        count3ZoneShared++;
        for (const side of ['A', 'B'] as const) {
          const res = validateCandidatePlacement(
            r === 5 && c === 1 ? [] : [starterTile],
            {
              boardR: r,
              boardC: c,
              homeR: r,
              homeC: c,
              side,
              rotSteps: 0,
            },
            NEON_HORIZON_OUTCOMES
          );
          expect(res.valid).toBe(true);
          expect(res.compatibleOutcomes).toHaveLength(5);
        }
      }
    }
    expect(count3ZoneShared).toBe(11);
  });
});

describe('Full Registry Validation & (b) Neon Horizon Disallowed 3-Zone Combination Pruning', () => {
  it('registers all 6 Rulebook v4.0 puzzles and uniquely validates every allowed outcome (4 for 2-zone, 5 for Neon Horizon)', () => {
    expect(PUZZLE_LIBRARY).toHaveLength(6);

    for (const puzzle of PUZZLE_LIBRARY) {
      expect(puzzle.outcomes.length).toBe(puzzle.zoneCount === 3 ? 5 : 4);

      for (const outcome of puzzle.outcomes) {
        // Mix Side A and Side B across shared tiles to verify Twin-Face Equivalence simultaneously
        const board = buildCompleteBoardForZones(outcome.zones, (r, c) =>
          (r + c) % 2 === 0 ? 'B' : 'A'
        );
        expect(board).toHaveLength(25);

        // Bijection invariant: all 25 physical tiles T(1..5, 1..5) used once
        const uniquePhysicalTiles = new Set(
          board.map((p) => `${p.homeR},${p.homeC}`)
        );
        expect(uniquePhysicalTiles.size).toBe(25);

        const compatible = getCompatibleOutcomes(board, puzzle.outcomes);
        expect(compatible).toHaveLength(1);
        expect(compatible[0].id).toBe(outcome.id);

        // Also verify getRequiredTileForOutcomeCell (used to compose any Reachable Outcome Reference Image)
        const refBoard: PlacementSpec[] = [];
        for (let r = 1; r <= 5; r++) {
          for (let c = 1; c <= 5; c++) {
            const req = getRequiredTileForOutcomeCell(outcome, r, c);
            refBoard.push({
              boardR: r,
              boardC: c,
              homeR: req.homeR,
              homeC: req.homeC,
              side: req.side,
              rotSteps: 0,
            });
          }
        }
        expect(
          new Set(refBoard.map((p) => `${p.homeR},${p.homeC}`)).size
        ).toBe(25);
        const refCompatible = getCompatibleOutcomes(refBoard, puzzle.outcomes);
        expect(refCompatible).toHaveLength(1);
        expect(refCompatible[0].id).toBe(outcome.id);
      }
    }
  });

  it('strictly disallows & prunes chimeric 3-zone combinations (B,B,A), (B,A,B), and (A,B,B) on Neon Horizon', () => {
    const disallowedTuples: readonly [TileSide, TileSide, TileSide][] = [
      ['B', 'B', 'A'],
      ['B', 'A', 'B'],
      ['A', 'B', 'B'],
    ];

    // 1. Verify full boards for all 3 disallowed tuples yield 0 compatible outcomes
    for (const badTuple of disallowedTuples) {
      const board = buildCompleteBoardForZones(badTuple);
      expect(getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES)).toEqual([]);
    }

    const { starterTile } = createShuffledGame();

    // 2. Live drop pruning for (B,B,A):
    // Place Z1=B (T(3,3) Side B at (3,3)) -> compatible: O2(B,A,A), O5(B,B,B)
    const stepZ1B = validateCandidatePlacement(
      [starterTile],
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'B', rotSteps: 0 },
      NEON_HORIZON_OUTCOMES
    );
    expect(stepZ1B.valid).toBe(true);
    expect(stepZ1B.compatibleOutcomes.map((o) => o.code)).toEqual([
      'O2(B,A,A)',
      'O5(B,B,B)',
    ]);

    const boardZ1B = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'B' as const, rotSteps: 0 as const },
    ];

    // Place Z2=B (T(2,5) Side B at (2,5)) -> locks into O5(B,B,B) ONLY!
    const stepZ2B = validateCandidatePlacement(
      boardZ1B,
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B', rotSteps: 0 },
      NEON_HORIZON_OUTCOMES
    );
    expect(stepZ2B.valid).toBe(true);
    expect(stepZ2B.compatibleOutcomes.map((o) => o.code)).toEqual([
      'O5(B,B,B)',
    ]);

    const boardZ1B_Z2B = [
      ...boardZ1B,
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B' as const, rotSteps: 0 as const },
    ];

    // Now attempting Z3=A (which would form disallowed (B,B,A)) is strictly REJECTED!
    const attemptBBA = validateCandidatePlacement(
      boardZ1B_Z2B,
      { boardR: 4, boardC: 3, homeR: 4, homeC: 3, side: 'A', rotSteps: 0 },
      NEON_HORIZON_OUTCOMES
    );
    expect(attemptBBA.valid).toBe(false);
    expect(attemptBBA.compatibleOutcomes).toEqual([]);

    // Whereas Z3=B cross-hinge T(5,3) Side B at (4,2) IS accepted for O5(B,B,B)!
    const validBBB = validateCandidatePlacement(
      boardZ1B_Z2B,
      { boardR: 4, boardC: 2, homeR: 5, homeC: 3, side: 'B', rotSteps: 0 },
      NEON_HORIZON_OUTCOMES
    );
    expect(validBBB.valid).toBe(true);
    expect(validBBB.compatibleOutcomes.map((o) => o.code)).toEqual([
      'O5(B,B,B)',
    ]);

    // 3. Live drop pruning for (B,A,B):
    // From Z1=B, place Z2=A (T(2,5) Side A at (2,5)) -> locks into O2(B,A,A)
    const boardZ1B_Z2A = [
      ...boardZ1B,
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'A' as const, rotSteps: 0 as const },
    ];
    expect(
      getCompatibleOutcomes(boardZ1B_Z2A, NEON_HORIZON_OUTCOMES).map(
        (o) => o.code
      )
    ).toEqual(['O2(B,A,A)']);
    // Attempting Z3=B (which would form disallowed (B,A,B)) is strictly REJECTED!
    const attemptBAB = validateCandidatePlacement(
      boardZ1B_Z2A,
      { boardR: 4, boardC: 3, homeR: 4, homeC: 3, side: 'B', rotSteps: 0 },
      NEON_HORIZON_OUTCOMES
    );
    expect(attemptBAB.valid).toBe(false);

    // 4. Live drop pruning for (A,B,B):
    // Place Z2=B + Z1=A -> locks into O3(A,B,A); attempting Z3=B is strictly REJECTED!
    const boardZ1A_Z2B = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'A' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B' as const, rotSteps: 0 as const },
    ];
    expect(
      getCompatibleOutcomes(boardZ1A_Z2B, NEON_HORIZON_OUTCOMES).map(
        (o) => o.code
      )
    ).toEqual(['O3(A,B,A)']);
    const attemptABB = validateCandidatePlacement(
      boardZ1A_Z2B,
      { boardR: 5, boardC: 4, homeR: 5, homeC: 4, side: 'B', rotSteps: 0 },
      NEON_HORIZON_OUTCOMES
    );
    expect(attemptABB.valid).toBe(false);
  });
});

describe('(c) Top-Edge Tile Lift Restores Pruned Outcomes + V-Pocket Physics', () => {
  it('restores pruned outcomes step-by-step whenever exposed top-edge tiles are lifted on Neon Horizon', () => {
    const { starterTile } = createShuffledGame();

    // Build a physically supported chain from apex (5,1) into Z3:
    // (5,1)[u=0,v=0] -> (4,1)[u=1,v=0] -> (5,2)[u=0,v=1] -> (4,2)[u=1,v=1, in Z3!]
    const t41: PlacedTile = {
      tileId: 'T-4-1',
      homeR: 4,
      homeC: 1,
      u: 1,
      v: 0,
      boardR: 4,
      boardC: 1,
      side: 'B', // Z_shared twin face!
      rotSteps: 0,
      visualRotSteps: 0,
      locked: false,
    };
    const t52: PlacedTile = {
      tileId: 'T-5-2',
      homeR: 5,
      homeC: 2,
      u: 0,
      v: 1,
      boardR: 5,
      boardC: 2,
      side: 'A',
      rotSteps: 0,
      visualRotSteps: 0,
      locked: false,
    };
    // Drop Z3 cross-hinge T(5,3) Side B at board (4,2) [u=1,v=1] -> prunes 5 outcomes down to [O4(A,A,B), O5(B,B,B)]
    const t42Z3B: PlacedTile = {
      tileId: 'T-5-3',
      homeR: 5,
      homeC: 3,
      u: 1,
      v: 1,
      boardR: 4,
      boardC: 2,
      side: 'B',
      rotSteps: 0,
      visualRotSteps: 0,
      locked: false,
    };

    let board: PlacedTile[] = [starterTile, t41, t52, t42Z3B];
    let occ = new Set(board.map((t) => uvKey(t.u, t.v)));

    expect(
      getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES).map(
        (o: OutcomeDefinition) => o.code
      )
    ).toEqual(['O4(A,A,B)', 'O5(B,B,B)']);

    // Verify (4,2) [u=1,v=1] is an exposed top-edge tile while (4,1) and (5,2) beneath it are locked
    expect(isExposedTopEdgeTile(1, 1, occ)).toBe(true);
    expect(isExposedTopEdgeTile(1, 0, occ)).toBe(false);
    expect(isExposedTopEdgeTile(0, 1, occ)).toBe(false);

    // Lift exposed top-edge tile at (4,2) -> all 5 outcomes immediately reopen!
    board = board.filter((t) => !(t.u === 1 && t.v === 1));
    occ = new Set(board.map((t) => uvKey(t.u, t.v)));
    expect(getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES)).toHaveLength(5);
    // And (4,1) & (5,2) are now exposed top-edge tiles again!
    expect(isExposedTopEdgeTile(1, 0, occ)).toBe(true);
    expect(isExposedTopEdgeTile(0, 1, occ)).toBe(true);

    // Now drop T(4,2) Side A at board (4,2) -> prunes to [O1(A,A,A), O2(B,A,A), O3(A,B,A)]
    const t42Z3A: PlacedTile = {
      tileId: 'T-4-2',
      homeR: 4,
      homeC: 2,
      u: 1,
      v: 1,
      boardR: 4,
      boardC: 2,
      side: 'A',
      rotSteps: 0,
      visualRotSteps: 0,
      locked: false,
    };
    board = [...board, t42Z3A];
    expect(
      getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES).map((o) => o.code)
    ).toEqual(['O1(A,A,A)', 'O2(B,A,A)', 'O3(A,B,A)']);
  });

  it('identifies initial open V-pockets (1,0) and (0,1) separated by ridge peak above starter (0,0)', () => {
    const occ = new Set<string>([uvKey(0, 0)]);
    const cx0 = 300;
    const cy0 = 500;
    const h = 50;
    const pockets = getSupportedOpenPockets(occ, cx0, cy0, h);

    expect(pockets.map((p) => [p.u, p.v])).toEqual([
      [1, 0],
      [0, 1],
    ]);
    expect(pockets[0].rightRidgeX).toBe(300);
    expect(pockets[1].leftRidgeX).toBe(300);

    const leftDrop = resolveTargetPocketForDropX(pockets, 280)!;
    expect([leftDrop.pocket.u, leftDrop.pocket.v]).toEqual([1, 0]);
    expect(leftDrop.contactY).toBeCloseTo(
      leftDrop.pocket.y - Math.abs(280 - 250)
    );

    const rightDrop = resolveTargetPocketForDropX(pockets, 315)!;
    expect([rightDrop.pocket.u, rightDrop.pocket.v]).toEqual([0, 1]);
    expect(isExposedTopEdgeTile(0, 0, occ)).toBe(false);
  });

  it('finds playable Field tiles for Hint respecting active puzzle outcomes and face-up orientation', () => {
    const { starterTile } = createShuffledGame();
    // On Neon Horizon with Z1=B and Z2=B placed (locked into O5(B,B,B)), pocket at Z3 (4,2) ONLY accepts T(5,3) Side B
    const boardO5 = [
      starterTile,
      {
        tileId: 'T-3-3',
        homeR: 3,
        homeC: 3,
        u: 2,
        v: 2,
        boardR: 3,
        boardC: 3,
        side: 'B' as const,
        rotSteps: 0 as const,
        visualRotSteps: 0,
        locked: false,
      },
      {
        tileId: 'T-2-5',
        homeR: 2,
        homeC: 5,
        u: 3,
        v: 4,
        boardR: 2,
        boardC: 5,
        side: 'B' as const,
        rotSteps: 0 as const,
        visualRotSteps: 0,
        locked: false,
      },
    ];
    const pocketAt42 = [{ r: 4, c: 2 }];
    const candidates = [
      {
        tileId: 'T-4-2',
        homeR: 4,
        homeC: 2,
        slotIndex: 0,
        side: 'A' as const, // would form disallowed (B,B,A) -> must NOT be playable!
        rotSteps: 0 as const,
        visualRotSteps: 0,
      },
      {
        tileId: 'T-5-3',
        homeR: 5,
        homeC: 3,
        slotIndex: 1,
        side: 'A' as const, // valid tile is T(5,3), but Side B is hidden on back -> must NOT be hinted!
        rotSteps: 0 as const,
        visualRotSteps: 0,
      },
    ];
    expect(
      findPlayableFieldTiles(
        boardO5,
        candidates,
        pocketAt42,
        NEON_HORIZON_OUTCOMES
      )
    ).toEqual([]);

    const flippedCrossHinge = [{ ...candidates[1], side: 'B' as const }];
    expect(
      findPlayableFieldTiles(
        boardO5,
        flippedCrossHinge,
        pocketAt42,
        NEON_HORIZON_OUTCOMES
      ).map((f) => f.tileId)
    ).toEqual(['T-5-3']);
  });
});

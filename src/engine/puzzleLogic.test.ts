import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_OUTCOMES,
  allowedSides,
  cellScreenCenter,
  createShuffledGame,
  expectedTileId,
  findPlayableFieldTiles,
  getCompatibleOutcomes,
  getRequiredTileForOutcomeCell,
  getSupportedOpenPockets,
  isExposedTopEdgeTile,
  isSharedCell,
  isZ1Cell,
  isZ2Cell,
  isZ3Cell,
  makeTileId,
  MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES,
  rcToUv,
  resolveTargetPocketForDropX,
  uvKey,
  uvToRc,
  validateCandidatePlacement,
} from './puzzleLogic';
import {
  MIDNIGHT_BELLTOWER_OUTCOMES,
  NEON_HORIZON_OUTCOMES,
  PUZZLE_LIBRARY,
} from '../data/puzzleLibrary';
import type {
  OutcomeDefinition,
  OutcomeTuple,
  PlacedTile,
  TileSide,
  ZoneTopology,
} from '../types/puzzle';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

type PlacementSpec = {
  boardR: number;
  boardC: number;
  homeR: number;
  homeC: number;
  side: TileSide;
  rotSteps: 0;
};

// Deterministic mulberry32 PRNG for reproducible randomized playthrough simulations
function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCompleteBoardForZones(
  zones: OutcomeTuple,
  sharedSideSelector: (r: number, c: number) => TileSide = () => 'A',
  zoneTopologies?: readonly ZoneTopology[]
): PlacementSpec[] {
  const synthOutcome: OutcomeDefinition = {
    id: 'SYNTH',
    code: 'SYNTH',
    title: 'Synthetic',
    subtitle: '',
    zones,
    zoneTopologies,
  };
  const placements: PlacementSpec[] = [];
  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const req = getRequiredTileForOutcomeCell(synthOutcome, r, c);
      placements.push({
        boardR: r,
        boardC: c,
        homeR: req.homeR,
        homeC: req.homeC,
        side:
          r === 5 && c === 1
            ? 'A'
            : req.isShared
              ? sharedSideSelector(r, c)
              : req.side,
        rotSteps: 0,
      });
    }
  }
  return placements;
}

describe('1. Asset Manifest Check (All 14 Puzzle Front/Back JPEGs in public/assets/, Zero 404s)', () => {
  it('resolves all 14 puzzle front/back JPEG paths across all 7 puzzles in public/assets/ with valid JPEG headers and zero stale references', () => {
    expect(PUZZLE_LIBRARY).toHaveLength(7);
    const resolvedPaths = new Set<string>();

    for (const entry of PUZZLE_LIBRARY) {
      for (const relPath of [entry.frontAssetPath, entry.backAssetPath]) {
        expect(relPath).not.toContain('neon_horizon_v2_');
        const absPath = path.join(PUBLIC_DIR, relPath);
        expect(
          fs.existsSync(absPath),
          `Expected asset to exist on disk: ${absPath}`
        ).toBe(true);

        const stat = fs.statSync(absPath);
        expect(stat.size).toBeGreaterThan(100_000);

        // Verify valid JPEG SOI magic bytes (0xFF 0xD8)
        const fd = fs.openSync(absPath, 'r');
        const header = Buffer.alloc(2);
        fs.readSync(fd, header, 0, 2, 0);
        fs.closeSync(fd);
        expect(header[0]).toBe(0xff);
        expect(header[1]).toBe(0xd8);

        resolvedPaths.add(relPath);
      }
    }

    expect(resolvedPaths.size).toBe(14);
    expect(resolvedPaths.has('assets/neon_horizon_diamond_v2_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/neon_horizon_diamond_v2_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/new_years_front.jpg')).toBe(true);
    expect(resolvedPaths.has('assets/new_years_back.jpg')).toBe(true);
  });
});

describe('2. Rulebook v4.0 Board Geometry, Zone Topologies & Shared Twin-Face Acceptance', () => {
  it('maps bottom V-apex (r=5,c=1) to (u=0,v=0) and top peak (r=1,c=5) to (u=4,v=4) with sub-pixel coordinates', () => {
    expect(rcToUv(5, 1)).toEqual({ u: 0, v: 0 });
    expect(rcToUv(1, 5)).toEqual({ u: 4, v: 4 });
    expect(rcToUv(1, 1)).toEqual({ u: 4, v: 0 });
    expect(rcToUv(5, 5)).toEqual({ u: 0, v: 4 });
    expect(uvToRc(0, 0)).toEqual({ r: 5, c: 1 });
    expect(uvToRc(4, 4)).toEqual({ r: 1, c: 5 });

    const S = 80;
    const h = S / Math.SQRT2;
    expect(cellScreenCenter(0, 0, 300, 500, h)).toEqual({ x: 300, y: 500 });
    const topPeak = cellScreenCenter(4, 4, 300, 500, h);
    expect(topPeak.x).toBeCloseTo(300, 6);
    expect(topPeak.y).toBeCloseTo(500 - 8 * h, 6);
  });

  it('partitions 2-zone puzzles (15 shared + 4 Z1 + 6 Z2) and 3-zone Neon Horizon (11 shared + 4 Z1 + 6 Z2 + 4 Z3)', () => {
    let shared2 = 0;
    let z1Count = 0;
    let z2Count = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        const s = isSharedCell(r, c, 2);
        const a = isZ1Cell(r, c);
        const b = isZ2Cell(r, c);
        expect(Number(s) + Number(a) + Number(b)).toBe(1);
        if (s) shared2++;
        if (a) z1Count++;
        if (b) z2Count++;
      }
    }
    expect(shared2).toBe(15);
    expect(z1Count).toBe(4);
    expect(z2Count).toBe(6);

    const shared3Coords: string[] = [];
    let z3Count = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        const s = isSharedCell(r, c, 3);
        const a = isZ1Cell(r, c);
        const b = isZ2Cell(r, c);
        const d = isZ3Cell(r, c);
        expect(Number(s) + Number(a) + Number(b) + Number(d)).toBe(1);
        if (s) shared3Coords.push(`(${r},${c})`);
        if (d) z3Count++;
      }
    }
    expect(shared3Coords).toEqual([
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
    expect(z3Count).toBe(4);
  });

  it('accepts BOTH Side A and Side B on every Z_shared tile (15 in 2-zone, 11 in Neon Horizon) at rotSteps === 0', () => {
    const { starterTile } = createShuffledGame();

    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        if (isSharedCell(r, c, 2)) {
          expect(allowedSides(ALL_OUTCOMES[0], r, c)).toEqual(['A', 'B']);
          expect(expectedTileId(ALL_OUTCOMES[0], r, c)).toBe(makeTileId(r, c));
          for (const side of ['A', 'B'] as const) {
            const res = validateCandidatePlacement(
              r === 5 && c === 1 ? [] : [starterTile],
              { boardR: r, boardC: c, homeR: r, homeC: c, side, rotSteps: 0 },
              ALL_OUTCOMES
            );
            expect(res.valid).toBe(true);
            expect(res.compatibleOutcomes).toHaveLength(4);
          }
        }

        if (isSharedCell(r, c, 3)) {
          expect(allowedSides(NEON_HORIZON_OUTCOMES[0], r, c)).toEqual([
            'A',
            'B',
          ]);
          for (const side of ['A', 'B'] as const) {
            const res = validateCandidatePlacement(
              r === 5 && c === 1 ? [] : [starterTile],
              { boardR: r, boardC: c, homeR: r, homeC: c, side, rotSteps: 0 },
              NEON_HORIZON_OUTCOMES
            );
            expect(res.valid).toBe(true);
            expect(res.compatibleOutcomes).toHaveLength(5);
          }
        }
      }
    }
  });
});

describe('3. Bijective 25-Tile Usage & Randomized Gravity-Drop Playthroughs (Zero Dead Ends)', () => {
  it('uses a bijective set of all 25 unique physical tiles T(1,1)..T(5,5) for every allowed outcome across all 7 puzzles', () => {
    for (const puzzle of PUZZLE_LIBRARY) {
      const expectedOutcomeCount = puzzle.id === 'neon-horizon' ? 5 : 4;
      expect(puzzle.outcomes.length).toBe(expectedOutcomeCount);

      for (const outcome of puzzle.outcomes) {
        const board = buildCompleteBoardForZones(
          outcome.zones,
          (r, c) => ((r + c) % 2 === 0 ? 'B' : 'A'),
          outcome.zoneTopologies
        );
        expect(board).toHaveLength(25);

        const uniquePhysicalTiles = new Set(
          board.map((p) => makeTileId(p.homeR, p.homeC))
        );
        expect(uniquePhysicalTiles.size).toBe(25);

        const compatible = getCompatibleOutcomes(board, puzzle.outcomes);
        expect(compatible).toHaveLength(1);
        expect(compatible[0].id).toBe(outcome.id);
      }
    }
  });

  it('completes 100% of randomized unconstrained O_live gravity-drop playthroughs with zero dead ends across 2-zone, Neon Horizon, and Logical-OR Midnight Belltower', () => {
    const rng = createSeededRng(20261219);

    const neonPuzzle = PUZZLE_LIBRARY.find((p) => p.id === 'neon-horizon')!;
    const belltowerPuzzle = PUZZLE_LIBRARY.find(
      (p) => p.id === 'midnight-belltower'
    )!;
    for (const puzzle of [PUZZLE_LIBRARY[0], neonPuzzle, belltowerPuzzle]) {
      // Run 60 unconstrained random playthroughs per puzzle topology (no pre-picked outcome!)
      for (let trial = 0; trial < 60; trial++) {
        const { starterTile, fieldTiles } = createShuffledGame(rng);
        const board: PlacedTile[] = [starterTile];
        const remaining = [...fieldTiles];

        for (let step = 0; step < 24; step++) {
          const occ = new Set(board.map((b) => uvKey(b.u, b.v)));
          const pockets = getSupportedOpenPockets(occ, 300, 500, 50);
          expect(pockets.length).toBeGreaterThan(0);

          // Pick a random physically supported open V-pocket
          const pocket = pockets[Math.floor(rng() * pockets.length)];

          // Collect all (remainingTile, side) pairs currently accepted by O_live at this pocket
          const validMoves: Array<{ idx: number; side: TileSide }> = [];
          for (let i = 0; i < remaining.length; i++) {
            const ft = remaining[i];
            const sidesToTry: TileSide[] =
              rng() < 0.5 ? ['A', 'B'] : ['B', 'A'];
            for (const side of sidesToTry) {
              if (
                validateCandidatePlacement(
                  board,
                  {
                    boardR: pocket.r,
                    boardC: pocket.c,
                    homeR: ft.homeR,
                    homeC: ft.homeC,
                    side,
                    rotSteps: 0,
                  },
                  puzzle.outcomes
                ).valid
              ) {
                validMoves.push({ idx: i, side });
              }
            }
          }

          // Zero dead-end invariant: at least one remaining physical tile MUST always fit!
          expect(validMoves.length).toBeGreaterThan(0);

          const chosen = validMoves[Math.floor(rng() * validMoves.length)];
          const [pickedTile] = remaining.splice(chosen.idx, 1);

          board.push({
            tileId: pickedTile.tileId,
            homeR: pickedTile.homeR,
            homeC: pickedTile.homeC,
            u: pocket.u,
            v: pocket.v,
            boardR: pocket.r,
            boardC: pocket.c,
            side: chosen.side,
            rotSteps: 0,
            visualRotSteps: 0,
            locked: false,
          });
        }

        expect(board).toHaveLength(25);
        expect(remaining).toHaveLength(0);
        expect(new Set(board.map((b) => b.tileId)).size).toBe(25);
        const finalLive = getCompatibleOutcomes(board, puzzle.outcomes);
        expect(finalLive).toHaveLength(1);
      }
    }
  });
});

describe('4. Neon Horizon Disallowed Combinations & Top-Edge Lift Restoration', () => {
  it('strictly disallows (B,B,A), (B,A,B), and (A,B,B) on Neon Horizon via live O_live filtering', () => {
    const disallowedTuples: readonly [TileSide, TileSide, TileSide][] = [
      ['B', 'B', 'A'],
      ['B', 'A', 'B'],
      ['A', 'B', 'B'],
    ];

    for (const badTuple of disallowedTuples) {
      const board = buildCompleteBoardForZones(badTuple);
      expect(getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES)).toEqual([]);
    }

    const { starterTile } = createShuffledGame();

    // Z1=B + Z2=B locks O_live to O5(B,B,B) -> dropping Z3=A (forming (B,B,A)) is rejected
    const boardZ1B_Z2B = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'B' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B' as const, rotSteps: 0 as const },
    ];
    expect(
      getCompatibleOutcomes(boardZ1B_Z2B, NEON_HORIZON_OUTCOMES).map(
        (o) => o.id
      )
    ).toEqual(['NEON_O5_BBB']);
    expect(
      validateCandidatePlacement(
        boardZ1B_Z2B,
        { boardR: 4, boardC: 3, homeR: 4, homeC: 3, side: 'A', rotSteps: 0 },
        NEON_HORIZON_OUTCOMES
      ).valid
    ).toBe(false);

    // Z1=B + Z2=A locks O_live to O2(B,A,A) -> dropping Z3=B (forming (B,A,B)) is rejected
    const boardZ1B_Z2A = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'B' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'A' as const, rotSteps: 0 as const },
    ];
    expect(
      validateCandidatePlacement(
        boardZ1B_Z2A,
        { boardR: 4, boardC: 3, homeR: 4, homeC: 3, side: 'B', rotSteps: 0 },
        NEON_HORIZON_OUTCOMES
      ).valid
    ).toBe(false);

    // Z1=A + Z2=B locks O_live to O3(A,B,A) -> dropping Z3=B (forming (A,B,B)) is rejected
    const boardZ1A_Z2B = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'A' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B' as const, rotSteps: 0 as const },
    ];
    expect(
      validateCandidatePlacement(
        boardZ1A_Z2B,
        { boardR: 5, boardC: 4, homeR: 5, homeC: 4, side: 'B', rotSteps: 0 },
        NEON_HORIZON_OUTCOMES
      ).valid
    ).toBe(false);
  });

  it('immediately restores pruned outcome branches when lifting an exposed top-edge tile and respects V-pocket physics', () => {
    const { starterTile } = createShuffledGame();

    const t41: PlacedTile = {
      tileId: 'T-4-1',
      homeR: 4,
      homeC: 1,
      u: 1,
      v: 0,
      boardR: 4,
      boardC: 1,
      side: 'B',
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
    const occ = new Set(board.map((t) => uvKey(t.u, t.v)));

    expect(
      getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES).map((o) => o.id)
    ).toEqual(['NEON_O4_AAB', 'NEON_O5_BBB']);
    expect(isExposedTopEdgeTile(1, 1, occ)).toBe(true);
    expect(isExposedTopEdgeTile(1, 0, occ)).toBe(false);
    expect(isExposedTopEdgeTile(0, 1, occ)).toBe(false);

    // Lift exposed top-edge tile (4,2) -> all 5 outcomes immediately reopen
    board = board.filter((t) => !(t.u === 1 && t.v === 1));
    expect(getCompatibleOutcomes(board, NEON_HORIZON_OUTCOMES)).toHaveLength(5);

    // Also verify V-pocket ridge resolution & Hint face-up filter
    const initialOcc = new Set<string>([uvKey(0, 0)]);
    const pockets = getSupportedOpenPockets(initialOcc, 300, 500, 50);
    expect(resolveTargetPocketForDropX(pockets, 280)!.pocket.u).toBe(1);
    expect(resolveTargetPocketForDropX(pockets, 315)!.pocket.v).toBe(1);

    const hintPlayable = findPlayableFieldTiles(
      [
        starterTile,
        {
          tileId: 'T-3-3',
          homeR: 3,
          homeC: 3,
          u: 2,
          v: 2,
          boardR: 3,
          boardC: 3,
          side: 'B',
          rotSteps: 0,
          visualRotSteps: 0,
          locked: false,
        },
      ],
      [
        {
          tileId: 'T-3-4',
          homeR: 3,
          homeC: 4,
          slotIndex: 0,
          side: 'A',
          rotSteps: 0,
          visualRotSteps: 0,
        },
        {
          tileId: 'T-2-3',
          homeR: 2,
          homeC: 3,
          slotIndex: 1,
          side: 'B',
          rotSteps: 0,
          visualRotSteps: 0,
        },
      ],
      [{ r: 3, c: 4 }],
      NEON_HORIZON_OUTCOMES
    );
    expect(hintPlayable.map((f) => f.tileId)).toEqual(['T-2-3']);
  });

  it('enforces Midnight Belltower 3-Zone Logical-OR Midnight Clock (15 Z_shared + 3 Z1 + 6 Z2 + 1 Z3) and prunes (A,A,B), (B,A,A), (A,B,A), (B,B,A)', () => {
    const { starterTile } = createShuffledGame();

    // 1. Verify exact 15 Z_shared + 3 Z1 + 6 Z2 + 1 Z3 disjoint partition
    const o1 = MIDNIGHT_BELLTOWER_OUTCOMES[0];
    const sharedCoords: string[] = [];
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        const req = getRequiredTileForOutcomeCell(o1, r, c);
        if (req.isShared) {
          sharedCoords.push(`(${r},${c})`);
          for (const side of ['A', 'B'] as const) {
            const res = validateCandidatePlacement(
              r === 5 && c === 1 ? [] : [starterTile],
              { boardR: r, boardC: c, homeR: r, homeC: c, side, rotSteps: 0 },
              MIDNIGHT_BELLTOWER_OUTCOMES
            );
            expect(res.valid).toBe(true);
            expect(res.compatibleOutcomes).toHaveLength(4);
          }
        }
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
      '(4,2)',
      '(4,3)',
      '(4,4)',
      '(5,1)',
      '(5,2)',
      '(5,3)',
      '(5,4)',
      '(5,5)',
    ]);

    // 2. Verify all 4 disallowed combinations (A,A,B), (B,A,A), (A,B,A), (B,B,A) yield O_live = []
    const disallowedBelltower: readonly [TileSide, TileSide, TileSide][] = [
      ['A', 'A', 'B'],
      ['B', 'A', 'A'],
      ['A', 'B', 'A'],
      ['B', 'B', 'A'],
    ];
    for (const badTuple of disallowedBelltower) {
      const board = buildCompleteBoardForZones(
        badTuple,
        () => 'A',
        MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES
      );
      expect(
        getCompatibleOutcomes(board, MIDNIGHT_BELLTOWER_OUTCOMES)
      ).toEqual([]);
    }

    // 3. Placing 11:55 clock dial (2,4) Side A locks immediately to O1 (A, A, A)
    const clock1155 = validateCandidatePlacement(
      [starterTile],
      { boardR: 2, boardC: 4, homeR: 2, homeC: 4, side: 'A', rotSteps: 0 },
      MIDNIGHT_BELLTOWER_OUTCOMES
    );
    expect(clock1155.valid).toBe(true);
    expect(clock1155.compatibleOutcomes.map((o) => o.code)).toEqual([
      'O1 (A, A, A)',
    ]);

    // 4. Placing 12:00 clock dial (2,4) Side B narrows O_live to O2(B,A,B), O3(A,B,B), O4(B,B,B);
    // if Z1=A is also placed, Z2=A (which would form disallowed (A,A,B)) is rejected!
    const boardClock1200_Z1A = [
      starterTile,
      { boardR: 2, boardC: 4, homeR: 2, homeC: 4, side: 'B' as const, rotSteps: 0 as const },
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'A' as const, rotSteps: 0 as const },
    ];
    expect(
      getCompatibleOutcomes(boardClock1200_Z1A, MIDNIGHT_BELLTOWER_OUTCOMES).map(
        (o) => o.code
      )
    ).toEqual(['O3 (A, B, B)']);
    expect(
      validateCandidatePlacement(
        boardClock1200_Z1A,
        { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'A', rotSteps: 0 },
        MIDNIGHT_BELLTOWER_OUTCOMES
      ).valid
    ).toBe(false);
  });
});

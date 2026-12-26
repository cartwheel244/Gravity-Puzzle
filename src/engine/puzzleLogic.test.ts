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
  rcToUv,
  resolveTargetPocketForDropX,
  uvKey,
  uvToRc,
  validateCandidatePlacement,
} from './puzzleLogic';
import {
  MIDNIGHT_BELLTOWER_OUTCOMES,
  PUZZLE_LIBRARY,
} from '../data/puzzleLibrary';
import type {
  OutcomeDefinition,
  OutcomeTuple,
  PlacedTile,
  TileSide,
  ZoneTopology,
} from '../types/puzzle';

const SYNTH_3ZONE_OUTCOMES: readonly OutcomeDefinition[] = [
  { id: 'S_O1_AAA', code: 'O1 (A, A, A)', title: 'Synth 1', subtitle: '', zones: ['A', 'A', 'A'] },
  { id: 'S_O2_BAA', code: 'O2 (B, A, A)', title: 'Synth 2', subtitle: '', zones: ['B', 'A', 'A'] },
  { id: 'S_O3_ABA', code: 'O3 (A, B, A)', title: 'Synth 3', subtitle: '', zones: ['A', 'B', 'A'] },
  { id: 'S_O4_AAB', code: 'O4 (A, A, B)', title: 'Synth 4', subtitle: '', zones: ['A', 'A', 'B'] },
  { id: 'S_O5_BBB', code: 'O5 (B, B, B)', title: 'Synth 5', subtitle: '', zones: ['B', 'B', 'B'] },
] as const;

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

describe('1. Asset Manifest Check (All 32 Puzzle Front/Back JPEGs in public/assets/, Zero 404s)', () => {
  it('resolves all 32 puzzle front/back JPEG paths across all 16 active puzzles in public/assets/ with valid JPEG headers', () => {
    expect(PUZZLE_LIBRARY).toHaveLength(16);
    const resolvedPaths = new Set<string>();

    for (const entry of PUZZLE_LIBRARY) {
      for (const relPath of [entry.frontAssetPath, entry.backAssetPath]) {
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

    expect(resolvedPaths.size).toBe(32);
    expect(resolvedPaths.has('assets/new_years_front.jpg')).toBe(true);
    expect(resolvedPaths.has('assets/new_years_back.jpg')).toBe(true);
    expect(resolvedPaths.has('assets/paper_lantern_pavilion_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/paper_lantern_pavilion_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/hilltop_ice_cream_train_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/hilltop_ice_cream_train_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/starlight_drive_in_front.jpg')).toBe(true);
    expect(resolvedPaths.has('assets/starlight_drive_in_back.jpg')).toBe(true);
    expect(resolvedPaths.has('assets/sierra_tempest_overlook_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/sierra_tempest_overlook_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/pacific_breaker_headland_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/pacific_breaker_headland_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/picasso_cubist_atelier_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/picasso_cubist_atelier_back.jpg')).toBe(
      true
    );
    expect(
      resolvedPaths.has('assets/cobblestone_brook_cottage_front.jpg')
    ).toBe(true);
    expect(resolvedPaths.has('assets/cobblestone_brook_cottage_back.jpg')).toBe(
      true
    );
    expect(
      resolvedPaths.has('assets/rose_arbor_garden_cottage_front.jpg')
    ).toBe(true);
    expect(resolvedPaths.has('assets/rose_arbor_garden_cottage_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/polar_express_viaduct_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/polar_express_viaduct_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/retro_pinball_playfield_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/retro_pinball_playfield_back.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/german_nutcracker_mantel_front.jpg')).toBe(
      true
    );
    expect(resolvedPaths.has('assets/german_nutcracker_mantel_back.jpg')).toBe(
      true
    );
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

  it('accepts BOTH Side A and Side B on every Z_shared tile (15 in 2-zone, 11 in generic 3-zone) at rotSteps === 0', () => {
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
          expect(allowedSides(SYNTH_3ZONE_OUTCOMES[0], r, c)).toEqual([
            'A',
            'B',
          ]);
          for (const side of ['A', 'B'] as const) {
            const res = validateCandidatePlacement(
              r === 5 && c === 1 ? [] : [starterTile],
              { boardR: r, boardC: c, homeR: r, homeC: c, side, rotSteps: 0 },
              SYNTH_3ZONE_OUTCOMES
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
  it('uses a bijective set of all 25 unique physical tiles T(1,1)..T(5,5) for every allowed outcome across all 5 active puzzles', () => {
    for (const puzzle of PUZZLE_LIBRARY) {
      expect(puzzle.outcomes.length).toBe(4);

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

  it('completes 100% of randomized unconstrained O_live gravity-drop playthroughs with zero dead ends across 2-zone and Logical-OR Midnight Belltower', () => {
    const rng = createSeededRng(20261219);

    const belltowerPuzzle = PUZZLE_LIBRARY.find(
      (p) => p.id === 'midnight-belltower'
    )!;
    for (const puzzle of [PUZZLE_LIBRARY[0], belltowerPuzzle]) {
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

describe('4. Generic 3-Zone Pruning, Top-Edge Lift Restoration & Midnight Belltower Logical-OR', () => {
  it('strictly disallows (B,B,A), (B,A,B), and (A,B,B) on generic 3-zone 5-outcome puzzles via O_live', () => {
    const disallowedTuples: readonly [TileSide, TileSide, TileSide][] = [
      ['B', 'B', 'A'],
      ['B', 'A', 'B'],
      ['A', 'B', 'B'],
    ];

    for (const badTuple of disallowedTuples) {
      const board = buildCompleteBoardForZones(badTuple);
      expect(getCompatibleOutcomes(board, SYNTH_3ZONE_OUTCOMES)).toEqual([]);
    }

    const { starterTile } = createShuffledGame();

    const boardZ1B_Z2B = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'B' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B' as const, rotSteps: 0 as const },
    ];
    expect(
      getCompatibleOutcomes(boardZ1B_Z2B, SYNTH_3ZONE_OUTCOMES).map((o) => o.id)
    ).toEqual(['S_O5_BBB']);
    expect(
      validateCandidatePlacement(
        boardZ1B_Z2B,
        { boardR: 4, boardC: 3, homeR: 4, homeC: 3, side: 'A', rotSteps: 0 },
        SYNTH_3ZONE_OUTCOMES
      ).valid
    ).toBe(false);

    const boardZ1B_Z2A = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'B' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'A' as const, rotSteps: 0 as const },
    ];
    expect(
      validateCandidatePlacement(
        boardZ1B_Z2A,
        { boardR: 4, boardC: 3, homeR: 4, homeC: 3, side: 'B', rotSteps: 0 },
        SYNTH_3ZONE_OUTCOMES
      ).valid
    ).toBe(false);

    const boardZ1A_Z2B = [
      starterTile,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'A' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 5, homeR: 2, homeC: 5, side: 'B' as const, rotSteps: 0 as const },
    ];
    expect(
      validateCandidatePlacement(
        boardZ1A_Z2B,
        { boardR: 5, boardC: 4, homeR: 5, homeC: 4, side: 'B', rotSteps: 0 },
        SYNTH_3ZONE_OUTCOMES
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
      getCompatibleOutcomes(board, SYNTH_3ZONE_OUTCOMES).map((o) => o.id)
    ).toEqual(['S_O4_AAB', 'S_O5_BBB']);
    expect(isExposedTopEdgeTile(1, 1, occ)).toBe(true);
    expect(isExposedTopEdgeTile(1, 0, occ)).toBe(false);
    expect(isExposedTopEdgeTile(0, 1, occ)).toBe(false);

    board = board.filter((t) => !(t.u === 1 && t.v === 1));
    expect(getCompatibleOutcomes(board, SYNTH_3ZONE_OUTCOMES)).toHaveLength(5);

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
      SYNTH_3ZONE_OUTCOMES
    );
    expect(hintPlayable.map((f) => f.tileId)).toEqual(['T-2-3']);
  });

  it('enforces Midnight Belltower Rulebook v5.0 2-Zone Full Cartesian (15 Z_shared + 4 Z1=A leaves O1 & O3 live; T(1,3) Side B at (4,5) accepted)', () => {
    const { starterTile } = createShuffledGame();

    // 1. Place all 15 Z_shared tiles (alternating A/B twin faces) + all 4 Z1 tiles on Side A
    const sharedTiles = [
      [1, 1], [1, 2], [2, 1], [2, 2], [3, 1],
      [3, 2], [4, 1], [4, 2], [4, 3], [4, 4],
      [5, 2], [5, 3], [5, 4], [5, 5],
    ].map(([r, c], idx) => ({
      boardR: r,
      boardC: c,
      homeR: r,
      homeC: c,
      side: (idx % 2 === 0 ? 'A' : 'B') as TileSide,
      rotSteps: 0 as const,
    }));

    const boardSharedPlusZ1A = [
      starterTile,
      ...sharedTiles,
      { boardR: 3, boardC: 3, homeR: 3, homeC: 3, side: 'A' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 3, homeR: 2, homeC: 3, side: 'A' as const, rotSteps: 0 as const },
      { boardR: 3, boardC: 4, homeR: 3, homeC: 4, side: 'A' as const, rotSteps: 0 as const },
      { boardR: 2, boardC: 4, homeR: 2, homeC: 4, side: 'A' as const, rotSteps: 0 as const },
    ];

    const liveAfterZ1A = getCompatibleOutcomes(
      boardSharedPlusZ1A,
      MIDNIGHT_BELLTOWER_OUTCOMES
    );
    expect(liveAfterZ1A).toHaveLength(2);
    expect(liveAfterZ1A.map((o) => o.code)).toEqual(['O1 (A, A)', 'O3 (A, B)']);
    expect(liveAfterZ1A.map((o) => o.title)).toEqual([
      'Quiet Stroke of Midnight (12:00)',
      'Midnight Fireworks & Sky Lanterns (12:00)',
    ]);

    // 2. Dropping T(1,3) Side B (snowy pines with lanterns) into supported pocket (4,5) is accepted & narrows O_live to O3 (A, B)
    const dropZ2Entry = validateCandidatePlacement(
      boardSharedPlusZ1A,
      { boardR: 4, boardC: 5, homeR: 1, homeC: 3, side: 'B', rotSteps: 0 },
      MIDNIGHT_BELLTOWER_OUTCOMES
    );
    expect(dropZ2Entry.valid).toBe(true);
    expect(dropZ2Entry.compatibleOutcomes.map((o) => o.code)).toEqual([
      'O3 (A, B)',
    ]);

    // 3. Dropping T(4,5) Side A into (4,5) is also valid, narrowing O_live to O1 (A, A)
    const dropZ2SideA = validateCandidatePlacement(
      boardSharedPlusZ1A,
      { boardR: 4, boardC: 5, homeR: 4, homeC: 5, side: 'A', rotSteps: 0 },
      MIDNIGHT_BELLTOWER_OUTCOMES
    );
    expect(dropZ2SideA.valid).toBe(true);
    expect(dropZ2SideA.compatibleOutcomes.map((o) => o.code)).toEqual([
      'O1 (A, A)',
    ]);
  });
});

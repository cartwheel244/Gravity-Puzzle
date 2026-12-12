import { describe, expect, it } from 'vitest';
import {
  ALL_OUTCOMES,
  cellScreenCenter,
  createShuffledGame,
  findPlayableFieldTiles,
  getCompatibleOutcomes,
  getSupportedOpenPockets,
  isDragonZoneCell,
  isExposedTopEdgeTile,
  isOwlZoneCell,
  isSharedWoodlandCell,
  rcToUv,
  resolveTargetPocketForDropX,
  uvKey,
  uvToRc,
  validateCandidatePlacement,
} from './puzzleLogic';
import type { OutcomeId, PlacedTile, TileSide } from '../types/puzzle';

function buildCompleteBoardForOutcome(
  outcomeId: OutcomeId,
  sharedSide: TileSide = 'A'
): Array<{
  boardR: number;
  boardC: number;
  homeR: number;
  homeC: number;
  side: TileSide;
  rotSteps: 0;
}> {
  const outcome = ALL_OUTCOMES.find((o) => o.id === outcomeId)!;
  const placements: Array<{
    boardR: number;
    boardC: number;
    homeR: number;
    homeC: number;
    side: TileSide;
    rotSteps: 0;
  }> = [];

  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      if (isSharedWoodlandCell(r, c)) {
        placements.push({
          boardR: r,
          boardC: c,
          homeR: r,
          homeC: c,
          side: r === 5 && c === 1 ? 'A' : sharedSide,
          rotSteps: 0,
        });
      } else if (isOwlZoneCell(r, c)) {
        if (outcome.centerState === 'EGG_CENTER') {
          placements.push({
            boardR: r,
            boardC: c,
            homeR: r,
            homeC: c,
            side: 'A',
            rotSteps: 0,
          });
        } else {
          // OWL_CENTER cross-paired hinge: (2,3) <-> (3,4)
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
      } else if (isDragonZoneCell(r, c)) {
        if (outcome.canopyState === 'WOODLAND_CANOPY') {
          placements.push({
            boardR: r,
            boardC: c,
            homeR: r,
            homeC: c,
            side: 'A',
            rotSteps: 0,
          });
        } else {
          // DRAGON_CANOPY cross-paired hinges: (1,3)<->(4,5), (1,4)<->(3,5)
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
      }
    }
  }
  return placements;
}

describe('Woodland Hollow Board Geometry & Lattice Math', () => {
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

  it('partitions the 25 tiles into 15 Shared + 4 Owl + 6 Dragon disjoint cells', () => {
    let shared = 0;
    let owl = 0;
    let dragon = 0;
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        const s = isSharedWoodlandCell(r, c);
        const o = isOwlZoneCell(r, c);
        const d = isDragonZoneCell(r, c);
        expect(Number(s) + Number(o) + Number(d)).toBe(1);
        if (s) shared++;
        if (o) owl++;
        if (d) dragon++;
      }
    }
    expect(shared).toBe(15);
    expect(owl).toBe(4);
    expect(dragon).toBe(6);
  });
});

describe('Multi-State 4-Outcome Dynamic Validator', () => {
  it.each([
    'UNHATCHED_EGG',
    'HATCHING_OWL',
    'GUARDIAN_DRAGON',
    'OWL_AND_DRAGON',
  ] as OutcomeId[])(
    'uniquely validates full 25-tile completion for outcome %s (and uses each physical tile once)',
    (outcomeId) => {
      const board = buildCompleteBoardForOutcome(outcomeId, 'B'); // Also tests Twin-Face Equivalence with Side B on shared tiles!
      expect(board).toHaveLength(25);

      const uniquePhysicalTiles = new Set(
        board.map((p) => `${p.homeR},${p.homeC}`)
      );
      expect(uniquePhysicalTiles.size).toBe(25);

      const compatible = getCompatibleOutcomes(board);
      expect(compatible).toHaveLength(1);
      expect(compatible[0].id).toBe(outcomeId);
    }
  );

  it('enforces rotSteps === 0 and rejects incompatible branch mixtures, while allowing dynamic undo & branch switch', () => {
    const { starterTile, fieldTiles } = createShuffledGame();
    expect(fieldTiles).toHaveLength(24);
    expect(starterTile.boardR).toBe(5);
    expect(starterTile.boardC).toBe(1);

    let board: PlacedTile[] = [starterTile];
    expect(getCompatibleOutcomes(board)).toHaveLength(4);

    // Non-zero rotation is always rejected even for right tile & home cell
    const badRot = validateCandidatePlacement(board, {
      boardR: 4,
      boardC: 1,
      homeR: 4,
      homeC: 1,
      side: 'A',
      rotSteps: 1,
    });
    expect(badRot.valid).toBe(false);

    // Commit an OWL_CENTER placement at (3,3) showing Side B -> narrows outcomes to 2 (OWL_CENTER x {WOODLAND, DRAGON})
    const owlStep = validateCandidatePlacement(board, {
      boardR: 3,
      boardC: 3,
      homeR: 3,
      homeC: 3,
      side: 'B',
      rotSteps: 0,
    });
    expect(owlStep.valid).toBe(true);
    expect(owlStep.compatibleOutcomes.map((o) => o.id).sort()).toEqual([
      'HATCHING_OWL',
      'OWL_AND_DRAGON',
    ]);

    board = [
      ...board,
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
    ];

    // Now attempting EGG_CENTER tile T(2,3) side A at (2,3) conflicts with T(3,3) side B!
    const conflictingEgg = validateCandidatePlacement(board, {
      boardR: 2,
      boardC: 3,
      homeR: 2,
      homeC: 3,
      side: 'A',
      rotSteps: 0,
    });
    expect(conflictingEgg.valid).toBe(false);

    // Whereas cross-paired hinge T(3,4) side B at board (2,3) IS valid!
    const validOwlCross = validateCandidatePlacement(board, {
      boardR: 2,
      boardC: 3,
      homeR: 3,
      homeC: 4,
      side: 'B',
      rotSteps: 0,
    });
    expect(validOwlCross.valid).toBe(true);

    // Lift/remove T(3,3) from the board -> compatibleOutcomes dynamically re-expands to all 4!
    board = [starterTile];
    expect(getCompatibleOutcomes(board)).toHaveLength(4);
    const nowValidEgg = validateCandidatePlacement(board, {
      boardR: 2,
      boardC: 3,
      homeR: 2,
      homeC: 3,
      side: 'A',
      rotSteps: 0,
    });
    expect(nowValidEgg.valid).toBe(true);
  });
});

describe('Gravity V-Pockets, ±45° Ridge Terrain & Top-Edge Mobility', () => {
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

    // Ridge separating (1,0) and (0,1) sits directly at cx0 = 300
    expect(pockets[0].rightRidgeX).toBe(300);
    expect(pockets[1].leftRidgeX).toBe(300);

    // Dropping left of cx0 slides into (1,0); dropping right of cx0 slides into (0,1)
    const leftDrop = resolveTargetPocketForDropX(pockets, 280)!;
    expect([leftDrop.pocket.u, leftDrop.pocket.v]).toEqual([1, 0]);
    expect(leftDrop.contactY).toBeCloseTo(leftDrop.pocket.y - Math.abs(280 - 250));

    const rightDrop = resolveTargetPocketForDropX(pockets, 315)!;
    expect([rightDrop.pocket.u, rightDrop.pocket.v]).toEqual([0, 1]);

    // Starter tile (0,0) is permanently locked even when uncovered
    expect(isExposedTopEdgeTile(0, 0, occ)).toBe(false);
  });

  it('locks interior covered tiles and unlocks exposed top-edge tiles', () => {
    const occ = new Set<string>([
      uvKey(0, 0),
      uvKey(1, 0),
      uvKey(0, 1),
      uvKey(1, 1),
    ]);
    // (1,0) and (0,1) now support (1,1), so neither is movable; (1,1) IS movable
    expect(isExposedTopEdgeTile(1, 0, occ)).toBe(false);
    expect(isExposedTopEdgeTile(0, 1, occ)).toBe(false);
    expect(isExposedTopEdgeTile(1, 1, occ)).toBe(true);
  });

  it('finds exact currently playable Field tiles for Hint only when their currently displayed face is valid', () => {
    const { starterTile, fieldTiles } = createShuffledGame();
    const occ = new Set<string>([uvKey(0, 0)]);
    const openPockets = getSupportedOpenPockets(occ, 300, 500, 50);
    // Open pockets are (u=1,v=0) -> (r=4,c=1) and (u=0,v=1) -> (r=5,c=2) (both Shared tiles: A or B valid)
    const playable = findPlayableFieldTiles([starterTile], fieldTiles, openPockets);
    const ids = playable.map((f) => f.tileId).sort();
    expect(ids).toEqual(['T-4-1', 'T-5-2']);

    // Once OWL_CENTER is committed via T(3,3) Side B, only Side B of T(3,4) is valid at board (2,3).
    // If T(3,4) is currently showing Side A in the Field, it must NOT be highlighted as a Hint!
    const boardWithOwl: PlacedTile[] = [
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
    ];
    const pocketAt23 = [{ r: 2, c: 3 }];
    const fieldTileSideA = [
      {
        tileId: 'T-3-4',
        homeR: 3,
        homeC: 4,
        slotIndex: 0,
        side: 'A' as const,
        rotSteps: 0 as const,
        visualRotSteps: 0,
      },
    ];
    expect(
      findPlayableFieldTiles(boardWithOwl, fieldTileSideA, pocketAt23)
    ).toEqual([]);

    const fieldTileSideB = [{ ...fieldTileSideA[0], side: 'B' as const }];
    expect(
      findPlayableFieldTiles(boardWithOwl, fieldTileSideB, pocketAt23).map(
        (f) => f.tileId
      )
    ).toEqual(['T-3-4']);
  });
});

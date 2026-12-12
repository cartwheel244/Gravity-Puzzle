export type TileSide = 'A' | 'B';
export type RotSteps = 0 | 1 | 2 | 3;

export type CenterState = 'EGG_CENTER' | 'OWL_CENTER';
export type CanopyState = 'WOODLAND_CANOPY' | 'DRAGON_CANOPY';

export type OutcomeId =
  | 'UNHATCHED_EGG'
  | 'HATCHING_OWL'
  | 'GUARDIAN_DRAGON'
  | 'OWL_AND_DRAGON';

export interface OutcomeDefinition {
  id: OutcomeId;
  title: string;
  subtitle: string;
  centerState: CenterState;
  canopyState: CanopyState;
}

export interface TileArtwork {
  id: string; // "T-r-c"
  homeR: number; // 1..5
  homeC: number; // 1..5
  sideAUrl: string;
  sideBUrl: string;
}

export interface PlacedTile {
  tileId: string;
  homeR: number;
  homeC: number;
  u: number; // 0..4 (5 - boardR)
  v: number; // 0..4 (boardC - 1)
  boardR: number; // 1..5
  boardC: number; // 1..5
  side: TileSide;
  rotSteps: RotSteps;
  visualRotSteps: number;
  locked: boolean;
}

export interface FieldTile {
  tileId: string;
  homeR: number;
  homeC: number;
  slotIndex: number; // 0..23
  side: TileSide;
  rotSteps: RotSteps;
  visualRotSteps: number;
}

export type TileOrigin =
  | {
      type: 'field';
      slotIndex: number;
      side: TileSide;
      rotSteps: RotSteps;
      visualRotSteps: number;
    }
  | {
      type: 'board';
      u: number;
      v: number;
      boardR: number;
      boardC: number;
      side: TileSide;
      rotSteps: RotSteps;
      visualRotSteps: number;
    };

export interface VPocket {
  u: number;
  v: number;
  r: number;
  c: number;
  x: number;
  y: number;
  leftRidgeX: number;
  rightRidgeX: number;
}

export interface DropResolution {
  pocket: VPocket;
  clampedDropX: number;
  contactX: number;
  contactY: number;
}

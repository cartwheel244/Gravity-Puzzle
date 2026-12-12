import { ALL_OUTCOMES } from '../engine/puzzleLogic';
import type { OutcomeDefinition } from '../types/puzzle';

export interface PuzzleLibraryEntry {
  id: string;
  name: string;
  description: string;
  frontAssetPath: string;
  backAssetPath: string;
  applyBasswoodTint: boolean;
  discoveredStorageKey: string;
  outcomes: readonly OutcomeDefinition[];
}

const SECRET_CITY_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    title: 'The Geodesic Crater City',
    subtitle:
      'A bustling subterranean metropolis nestled beneath its gleaming glass dome and starry skyway.',
    centerState: 'EGG_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'HATCHING_OWL',
    title: 'The Giant Retro Robot',
    subtitle:
      'A towering clockwork automaton rises from the heart of the secret crater city.',
    centerState: 'OWL_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'GUARDIAN_DRAGON',
    title: 'The Orbital Space Train',
    subtitle:
      'An interplanetary express streaks across the constellations above the glass dome.',
    centerState: 'EGG_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
  {
    id: 'OWL_AND_DRAGON',
    title: 'Giant Robot & Orbital Express',
    subtitle:
      'Both hidden marvels awaken together across the subterranean metropolis and starry sky.',
    centerState: 'OWL_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
] as const;

export const PUZZLE_LIBRARY: readonly PuzzleLibraryEntry[] = [
  {
    id: 'color-woodland',
    name: 'Color Woodland',
    description:
      'Hand-tinted botanical woodcut with emerald dragon, autumn oak leaves, and golden acorns.',
    frontAssetPath: 'assets/color_woodland_5x5_front.jpg',
    backAssetPath: 'assets/color_woodland_5x5_back.jpg',
    applyBasswoodTint: false,
    discoveredStorageKey: 'woodland_hollow_discovered_outcomes_v1',
    outcomes: ALL_OUTCOMES,
  },
  {
    id: 'greyscale-woodland',
    name: 'Greyscale Woodland',
    description: 'Classic monochrome charcoal engraving on pale basswood.',
    frontAssetPath: 'assets/woodland_hollow_5x5_front.jpg',
    backAssetPath: 'assets/woodland_hollow_5x5_back.jpg',
    applyBasswoodTint: true,
    discoveredStorageKey: 'woodland_hollow_discovered_outcomes_v1',
    outcomes: ALL_OUTCOMES,
  },
  {
    id: 'secret-city',
    name: 'Secret City',
    description:
      'Retro sci-fi crater metropolis concealing a giant robot and an orbital space train.',
    frontAssetPath: 'assets/secret_city_5x5_front.jpg',
    backAssetPath: 'assets/secret_city_5x5_back.jpg',
    applyBasswoodTint: false,
    discoveredStorageKey: 'secret_city_discovered_outcomes_v1',
    outcomes: SECRET_CITY_OUTCOMES,
  },
] as const;

export const DEFAULT_PUZZLE_ID = PUZZLE_LIBRARY[0].id;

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

const WINTER_VILLAGE_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    title: 'The Candlelit Winter Village',
    subtitle:
      'A cozy snowy village beneath its glowing Christmas tree and quiet starry sky.',
    centerState: 'EGG_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'HATCHING_OWL',
    title: 'The Clockwork Nutcracker',
    subtitle:
      'A grand mechanical Nutcracker awakens amid the boughs of the village Christmas tree.',
    centerState: 'OWL_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'GUARDIAN_DRAGON',
    title: "Santa's Aurora Sky Parade",
    subtitle:
      "Santa's reindeer sleigh, airships, and parachuting gifts glide beneath the Northern Lights.",
    centerState: 'EGG_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
  {
    id: 'OWL_AND_DRAGON',
    title: 'Nutcracker & Aurora Sky Parade',
    subtitle:
      'Both holiday wonders come alive together under the glowing Northern Lights.',
    centerState: 'OWL_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
] as const;

const MIDNIGHT_BELLTOWER_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    title: 'Five Minutes to Midnight',
    subtitle:
      'A snowy town square waits beneath the crescent moon as the clocktower nears twelve.',
    centerState: 'EGG_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'HATCHING_OWL',
    title: 'The Midnight Bell Rings',
    subtitle:
      'The clock strikes twelve as the golden belfry bell rings and balcony trumpeters herald the new year.',
    centerState: 'OWL_CENTER',
    canopyState: 'WOODLAND_CANOPY',
  },
  {
    id: 'GUARDIAN_DRAGON',
    title: 'Fireworks Over the Spire',
    subtitle:
      'Radiant bursts of fireworks and glowing lanterns illuminate the wintry sky above the spire.',
    centerState: 'EGG_CENTER',
    canopyState: 'DRAGON_CANOPY',
  },
  {
    id: 'OWL_AND_DRAGON',
    title: 'Happy New Year!',
    subtitle:
      'Golden bells, heralding trumpeters, fireworks, and floating lanterns celebrate the New Year together.',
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
  {
    id: 'winter-village',
    name: 'Winter Village',
    description:
      'Snowy holiday village concealing a giant clockwork Nutcracker and Santa’s aurora sky parade.',
    frontAssetPath: 'assets/winter_village_5x5_front.jpg',
    backAssetPath: 'assets/winter_village_5x5_back.jpg',
    applyBasswoodTint: false,
    discoveredStorageKey: 'winter_village_discovered_outcomes_v1',
    outcomes: WINTER_VILLAGE_OUTCOMES,
  },
  {
    id: 'midnight-belltower',
    name: 'Midnight Belltower',
    description:
      'Snowy clocktower square concealing the ringing midnight bell, heralding trumpeters, and a fireworks sky.',
    frontAssetPath: 'assets/new_years_front.jpg',
    backAssetPath: 'assets/new_years_back.jpg',
    applyBasswoodTint: false,
    discoveredStorageKey: 'midnight_belltower_discovered_outcomes_v1',
    outcomes: MIDNIGHT_BELLTOWER_OUTCOMES,
  },
] as const;

export const DEFAULT_PUZZLE_ID = PUZZLE_LIBRARY[0].id;

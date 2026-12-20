import {
  ALL_OUTCOMES,
  MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES,
} from '../engine/puzzleLogic';
import type { OutcomeDefinition, ZoneCount } from '../types/puzzle';

export interface PuzzleLibraryEntry {
  id: string;
  name: string;
  zoneCount: ZoneCount;
  description: string;
  frontAssetPath: string;
  backAssetPath: string;
  frontAssetAliases?: readonly string[];
  backAssetAliases?: readonly string[];
  assetCacheKey: string;
  applyBasswoodTint: boolean;
  discoveredStorageKey: string;
  outcomes: readonly OutcomeDefinition[];
}

export const WOODLAND_HOLLOW_OUTCOMES = ALL_OUTCOMES;

export const SECRET_CITY_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Closed Geodesic Citadel',
    subtitle:
      'A subterranean sci-fi citadel sealed beneath its gleaming geodesic dome and desert canyon rim.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Citadel Mecha-Robot',
    subtitle:
      'A towering retro mecha-robot rises from the central core of the geodesic crater citadel.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Galactic Monorail & Spaceport Hangar',
    subtitle:
      'An orbital monorail express and busy spaceport hangar bustle across the starry skyway above.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Mecha-Robot & Galactic Monorail',
    subtitle:
      'Both retro-futuristic marvels awaken together across the subterranean citadel and spaceport sky.',
    zones: ['B', 'B'],
  },
] as const;

export const YULETIDE_MANOR_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Evergreen Manor & Chapel',
    subtitle:
      'A snow-draped Tudor manor, candlelit Christmas tree, and hillside chapel beneath a quiet winter sky.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Pipe-Organ Nutcracker Theatre',
    subtitle:
      'A golden pipe-organ and grand clockwork Nutcracker stage open at the heart of the manor.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Santa Dirigible, Astrolabe & Hot-Air Balloon',
    subtitle:
      'A festive Santa dirigible, brass celestial astrolabe, and hot-air balloons glide across the aurora.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Clockwork Christmas Eve',
    subtitle:
      'Pipe-organ Nutcracker theatre, brass astrolabe, and Santa’s aurora sky fleet celebrate together.',
    zones: ['B', 'B'],
  },
] as const;

export const IMPOSSIBLE_ATRIUM_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'ATRIUM_AA',
    code: 'O1 (A, A)',
    title: 'Penrose Courtyard & Sky-Bird Tessellation',
    subtitle:
      'Paradoxical Escherian staircases frame a tranquil Penrose courtyard beneath tessellated sky-birds.',
    zones: ['A', 'A'],
  },
  {
    id: 'ATRIUM_BA',
    code: 'O2 (B, A)',
    title: 'Metamorphosis Geckos & Sky-Birds',
    subtitle:
      'Interlocking golden geckos and a Möbius lantern ring emerge below the tessellated sky-birds.',
    zones: ['B', 'A'],
  },
  {
    id: 'ATRIUM_AB',
    code: 'O3 (A, B)',
    title: 'Penrose Courtyard & Inverted Gear Clocktower',
    subtitle:
      'Gravity-defying arches and an inverted gear clocktower loom above the tranquil Penrose courtyard.',
    zones: ['A', 'B'],
  },
  {
    id: 'ATRIUM_BB',
    code: 'O4 (B, B)',
    title: 'Metamorphosis Geckos & Inverted Gear Clocktower',
    subtitle:
      'Both Escherian illusions unite as metamorphosis geckos swirl beneath the inverted gear clocktower.',
    zones: ['B', 'B'],
  },
] as const;

/**
 * 3-Zone, 5-Outcome configuration for Neon Horizon (Retro Synthwave).
 * Allowed: O1 (A, A, A), O2 (B, A, A), O3 (A, B, A), O4 (A, A, B), O5 (B, B, B).
 * Disallowed combinations (B, B, A), (B, A, B), and (A, B, B) are omitted so O_live prunes them dynamically.
 */
export const NEON_HORIZON_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'NEON_O1_AAA',
    code: 'O1 (A, A, A)',
    title: 'Classic Outrun',
    subtitle:
      'Laser-grid synthwave highway racing between wireframe mountains and chrome skyline toward a striped sun.',
    zones: ['A', 'A', 'A'],
  },
  {
    id: 'NEON_O2_BAA',
    code: 'O2 (B, A, A)',
    title: 'Cyber Dusk',
    subtitle:
      'An eclipsed neon cyan solar ring glows above the classic outrun horizon.',
    zones: ['B', 'A', 'A'],
  },
  {
    id: 'NEON_O3_ABA',
    code: 'O3 (A, B, A)',
    title: 'Emerald Orbital Megacity',
    subtitle:
      'Emerald spacecraft and an orbital ring megastructure soar across the upper synthwave sky.',
    zones: ['A', 'B', 'A'],
  },
  {
    id: 'NEON_O4_AAB',
    code: 'O4 (A, A, B)',
    title: 'Golden Sky-Ramp',
    subtitle:
      'A golden gull-wing turbo coupe launches up an amber sky-ramp past glowing horizon crystals.',
    zones: ['A', 'A', 'B'],
  },
  {
    id: 'NEON_O5_BBB',
    code: 'O5 (B, B, B)',
    title: 'Full Matrix Overdrive',
    subtitle:
      'All three synthwave zones ignite together: eclipsed cyber sun, emerald orbital megacity, and golden sky-ramp.',
    zones: ['B', 'B', 'B'],
  },
] as const;

/**
 * 3-Zone, 4-Outcome Logical-OR Midnight Clock configuration for Midnight Belltower (New Year's Eve).
 * Z3 = Z1 OR Z2 (clock dial at (2,4) reads 11:55 on Side A iff Z1=A and Z2=A, and 12:00 on Side B whenever Z1=B or Z2=B).
 * Allowed: O1 (A, A, A), O2 (B, A, B), O3 (A, B, B), O4 (B, B, B).
 * Disallowed (pruned automatically by O_live): (A, A, B), (B, A, A), (A, B, A), (B, B, A).
 */
export const MIDNIGHT_BELLTOWER_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A, A)',
    title: 'Five Minutes to Midnight (11:55)',
    subtitle:
      'A snowy town square waits beneath the crescent moon as the belfry clock nears 11:55.',
    zones: ['A', 'A', 'A'],
    zoneTopologies: MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES,
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A, B)',
    title: 'Midnight Chime & Trumpeters (12:00)',
    subtitle:
      'The clock strikes 12:00 as the golden belfry bell chimes and balcony trumpeters herald midnight.',
    zones: ['B', 'A', 'B'],
    zoneTopologies: MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES,
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B, B)',
    title: 'Midnight Fireworks & Sky Lanterns (12:00)',
    subtitle:
      'The clock strikes 12:00 as radiant fireworks and floating lanterns illuminate the wintry sky.',
    zones: ['A', 'B', 'B'],
    zoneTopologies: MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES,
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B, B)',
    title: "Grand New Year's Midnight (12:00)",
    subtitle:
      'Midnight chime, heralding trumpeters, fireworks, and floating sky lanterns celebrate 12:00 together.',
    zones: ['B', 'B', 'B'],
    zoneTopologies: MIDNIGHT_BELLTOWER_ZONE_TOPOLOGIES,
  },
] as const;

export const PUZZLE_LIBRARY: readonly PuzzleLibraryEntry[] = [
  {
    id: 'woodland-hollow-gray',
    name: 'Woodland Hollow (Monochrome)',
    zoneCount: 2,
    description:
      'Laser-etched monochrome woodcut hollow concealing a hatching owlet, guardian dragon, and brass lantern.',
    frontAssetPath: 'assets/woodland_hollow_gray_v2_front.jpg',
    backAssetPath: 'assets/woodland_hollow_gray_v2_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: true,
    discoveredStorageKey: 'woodland_hollow_gray_v2_discovered_outcomes',
    outcomes: WOODLAND_HOLLOW_OUTCOMES,
  },
  {
    id: 'color-woodland',
    name: 'Woodland Hollow (Color)',
    zoneCount: 2,
    description:
      'Hand-tinted botanical woodcut with emerald dragon, brass lantern, autumn oak leaves, and golden acorns.',
    frontAssetPath: 'assets/woodland_hollow_color_v2_front.jpg',
    backAssetPath: 'assets/woodland_hollow_color_v2_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: false,
    discoveredStorageKey: 'woodland_hollow_discovered_outcomes_v1',
    outcomes: WOODLAND_HOLLOW_OUTCOMES,
  },
  {
    id: 'secret-city',
    name: 'Secret City',
    zoneCount: 2,
    description:
      'Retro sci-fi geodesic citadel concealing a towering mecha-robot and galactic monorail spaceport.',
    frontAssetPath: 'assets/secret_city_v2_front.jpg',
    backAssetPath: 'assets/secret_city_v2_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: false,
    discoveredStorageKey: 'secret_city_discovered_outcomes_v1',
    outcomes: SECRET_CITY_OUTCOMES,
  },
  {
    id: 'winter-village',
    name: 'The Clockwork Yuletide Manor',
    zoneCount: 2,
    description:
      'Snowy Tudor holiday manor concealing a pipe-organ Nutcracker theatre, brass astrolabe, and Santa dirigible.',
    frontAssetPath: 'assets/yuletide_manor_v2_front.jpg',
    backAssetPath: 'assets/yuletide_manor_v2_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: false,
    discoveredStorageKey: 'winter_village_discovered_outcomes_v1',
    outcomes: YULETIDE_MANOR_OUTCOMES,
  },
  {
    id: 'impossible-atrium',
    name: 'Impossible Atrium (M.C. Escher)',
    zoneCount: 2,
    description:
      'Escher-inspired architectural labyrinth with a Penrose courtyard, metamorphosis geckos, and inverted gear clocktower.',
    frontAssetPath: 'assets/impossible_atrium_v2_front.jpg',
    backAssetPath: 'assets/impossible_atrium_v2_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: false,
    discoveredStorageKey: 'impossible_atrium_discovered_outcomes_v1',
    outcomes: IMPOSSIBLE_ATRIUM_OUTCOMES,
  },
  {
    id: 'neon-horizon',
    name: 'Neon Horizon (Retro Synthwave)',
    zoneCount: 3,
    description:
      '3-Zone, 5-Outcome upright-diamond synthwave horizon across Cyber Dusk, Emerald Orbital Megacity, Golden Sky-Ramp, and Matrix Overdrive.',
    frontAssetPath: 'assets/neon_horizon_diamond_v2_front.jpg',
    backAssetPath: 'assets/neon_horizon_diamond_v2_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: false,
    discoveredStorageKey: 'neon_horizon_discovered_outcomes_v1',
    outcomes: NEON_HORIZON_OUTCOMES,
  },
  {
    id: 'midnight-belltower',
    name: "Midnight Belltower (New Year's Eve)",
    zoneCount: 3,
    description:
      '3-Zone, 4-Outcome Logical-OR midnight clocktower square with 11:55 vs. 12:00 dial, trumpeters, and fireworks.',
    frontAssetPath: 'assets/new_years_front.jpg',
    backAssetPath: 'assets/new_years_back.jpg',
    assetCacheKey: 'v4.6-logical-or-belltower',
    applyBasswoodTint: false,
    discoveredStorageKey: 'midnight_belltower_discovered_outcomes_v1',
    outcomes: MIDNIGHT_BELLTOWER_OUTCOMES,
  },
] as const;

export const DEFAULT_PUZZLE_ID = 'winter-village';

import { ALL_OUTCOMES } from '../engine/puzzleLogic';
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

export const SECRET_CITY_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: '(A,A)',
    title: 'The Geodesic Crater City',
    subtitle:
      'A bustling subterranean metropolis nestled beneath its gleaming glass dome and starry skyway.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: '(B,A)',
    title: 'The Giant Retro Robot',
    subtitle:
      'A towering clockwork automaton rises from the heart of the secret crater city.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: '(A,B)',
    title: 'The Orbital Space Train',
    subtitle:
      'An interplanetary express streaks across the constellations above the glass dome.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: '(B,B)',
    title: 'Giant Robot & Orbital Express',
    subtitle:
      'Both hidden marvels awaken together across the subterranean metropolis and starry sky.',
    zones: ['B', 'B'],
  },
] as const;

export const YULETIDE_MANOR_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: '(A,A)',
    title: 'The Candlelit Yuletide Manor',
    subtitle:
      'A cozy snow-draped Tudor manor beneath its glowing Christmas tree and quiet starry sky.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: '(B,A)',
    title: 'The Clockwork Nutcracker',
    subtitle:
      'A grand mechanical Nutcracker awakens amid the boughs above the Yuletide manor.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: '(A,B)',
    title: "Santa's Aurora Sky Parade",
    subtitle:
      "Santa's reindeer sleigh, airships, and parachuting gifts glide beneath the Northern Lights.",
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: '(B,B)',
    title: 'Nutcracker & Aurora Sky Parade',
    subtitle:
      'Both clockwork holiday wonders come alive together under the glowing Northern Lights.',
    zones: ['B', 'B'],
  },
] as const;

export const IMPOSSIBLE_ATRIUM_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'ATRIUM_AA',
    code: '(A,A)',
    title: 'Penrose Courtyard + Sky & Water',
    subtitle:
      'Paradoxical stone staircases frame an Escherian Penrose courtyard beneath tessellated birds and fish.',
    zones: ['A', 'A'],
  },
  {
    id: 'ATRIUM_BA',
    code: '(B,A)',
    title: 'Metamorphosis Vortex + Sky & Water',
    subtitle:
      'A spiraling architectural vortex opens at the atrium core while Sky & Water tessellations soar overhead.',
    zones: ['B', 'A'],
  },
  {
    id: 'ATRIUM_AB',
    code: '(A,B)',
    title: 'Penrose Courtyard + Inverted Pendulum Clocktower',
    subtitle:
      'Gravity-defying gears and an inverted pendulum clocktower loom above the tranquil Penrose courtyard.',
    zones: ['A', 'B'],
  },
  {
    id: 'ATRIUM_BB',
    code: '(B,B)',
    title: 'Metamorphosis Vortex + Inverted Pendulum Clocktower',
    subtitle:
      'Both Escherian illusions unite as the metamorphosis vortex swirls beneath the inverted pendulum clocktower.',
    zones: ['B', 'B'],
  },
] as const;

/**
 * 3-Zone, 5-Outcome configuration for Neon Horizon (Retro Synthwave).
 * Allowed: O1(A,A,A), O2(B,A,A), O3(A,B,A), O4(A,A,B), O5(B,B,B).
 * Disallowed chimeric combinations (B,B,A), (B,A,B), and (A,B,B) are omitted and pruned live.
 */
export const NEON_HORIZON_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'NEON_O1_AAA',
    code: 'O1(A,A,A)',
    title: 'Classic Outrun',
    subtitle:
      'Magenta laser grid highway racing toward a striped synthwave sunset and chrome skyline.',
    zones: ['A', 'A', 'A'],
  },
  {
    id: 'NEON_O2_BAA',
    code: 'O2(B,A,A)',
    title: 'Cyber Dusk',
    subtitle:
      'Electric cyan portal rings pulse at the core of the synthwave sun above the classic highway.',
    zones: ['B', 'A', 'A'],
  },
  {
    id: 'NEON_O3_ABA',
    code: 'O3(A,B,A)',
    title: 'Emerald Drift',
    subtitle:
      'Emerald digital rain and matrix light-streams cascade across the upper synthwave sky.',
    zones: ['A', 'B', 'A'],
  },
  {
    id: 'NEON_O4_AAB',
    code: 'O4(A,A,B)',
    title: 'Golden Ridge',
    subtitle:
      'Sunlit amber megastructures and golden ridge towers illuminate the lower horizon.',
    zones: ['A', 'A', 'B'],
  },
  {
    id: 'NEON_O5_BBB',
    code: 'O5(B,B,B)',
    title: 'Full Matrix Overdrive',
    subtitle:
      'All three synthwave zones ignite simultaneously in cyan portal rings, emerald sky, and golden ridge.',
    zones: ['B', 'B', 'B'],
  },
] as const;

export const PUZZLE_LIBRARY: readonly PuzzleLibraryEntry[] = [
  {
    id: 'woodland-hollow-gray',
    name: 'Woodland Hollow (Monochrome)',
    zoneCount: 2,
    description:
      'Laser-etched monochrome woodcut hollow concealing a hatching owlet and winged guardian dragon.',
    frontAssetPath: 'assets/greyscale_woodland_hollow_front.jpeg',
    backAssetPath: 'assets/greyscale_woodland_hollow_back.jpeg',
    frontAssetAliases: ['assets/woodland_hollow_gray_v2_front.jpg'],
    backAssetAliases: ['assets/woodland_hollow_gray_v2_back.jpg'],
    assetCacheKey: 'v4.0',
    applyBasswoodTint: true,
    discoveredStorageKey: 'woodland_hollow_gray_v2_discovered_outcomes',
    outcomes: ALL_OUTCOMES,
  },
  {
    id: 'color-woodland',
    name: 'Woodland Hollow (Color)',
    zoneCount: 2,
    description:
      'Hand-tinted botanical woodcut with emerald dragon, autumn oak leaves, and golden acorns.',
    frontAssetPath: 'assets/woodland_hollow_front.jpeg',
    backAssetPath: 'assets/woodland_hollow_back.jpeg',
    frontAssetAliases: ['assets/woodland_hollow_color_v2_front.jpg'],
    backAssetAliases: ['assets/woodland_hollow_color_v2_back.jpg'],
    assetCacheKey: 'v4.0',
    applyBasswoodTint: false,
    discoveredStorageKey: 'woodland_hollow_discovered_outcomes_v1',
    outcomes: ALL_OUTCOMES,
  },
  {
    id: 'secret-city',
    name: 'Secret City',
    zoneCount: 2,
    description:
      'Retro sci-fi crater metropolis concealing a giant robot and an orbital space train.',
    frontAssetPath: 'assets/secret_city_front.jpeg',
    backAssetPath: 'assets/secret_city_back.jpeg',
    frontAssetAliases: ['assets/secret_city_v2_front.jpg'],
    backAssetAliases: ['assets/secret_city_v2_back.jpg'],
    assetCacheKey: 'v4.0',
    applyBasswoodTint: false,
    discoveredStorageKey: 'secret_city_discovered_outcomes_v1',
    outcomes: SECRET_CITY_OUTCOMES,
  },
  {
    id: 'winter-village',
    name: 'The Clockwork Yuletide Manor',
    zoneCount: 2,
    description:
      'Snowy Tudor holiday manor concealing a giant clockwork Nutcracker and Santa’s aurora sky parade.',
    frontAssetPath: 'assets/winter_village_front.jpeg',
    backAssetPath: 'assets/winter_village_back.jpeg',
    frontAssetAliases: ['assets/yuletide_manor_v2_front.jpg'],
    backAssetAliases: ['assets/yuletide_manor_v2_back.jpg'],
    assetCacheKey: 'v4.0',
    applyBasswoodTint: false,
    discoveredStorageKey: 'winter_village_discovered_outcomes_v1',
    outcomes: YULETIDE_MANOR_OUTCOMES,
  },
  {
    id: 'impossible-atrium',
    name: 'Impossible Atrium',
    zoneCount: 2,
    description:
      'M.C. Escher-inspired architectural labyrinth with a Penrose courtyard, metamorphosis vortex, and inverted clocktower.',
    frontAssetPath: 'assets/impossible_atrium_front.jpeg',
    backAssetPath: 'assets/impossible_atrium_back.jpeg',
    frontAssetAliases: ['assets/impossible_atrium_v2_front.jpg'],
    backAssetAliases: ['assets/impossible_atrium_v2_back.jpg'],
    assetCacheKey: 'v4.0',
    applyBasswoodTint: false,
    discoveredStorageKey: 'impossible_atrium_discovered_outcomes_v1',
    outcomes: IMPOSSIBLE_ATRIUM_OUTCOMES,
  },
  {
    id: 'neon-horizon',
    name: 'Neon Horizon',
    zoneCount: 3,
    description:
      '3-Zone, 5-Outcome upright-diamond retro synthwave horizon with live branch filtering across Cyber Dusk, Emerald Drift, Golden Ridge, and Full Matrix Overdrive.',
    frontAssetPath: 'assets/neon_horizon_front.jpeg',
    backAssetPath: 'assets/neon_horizon_back.jpeg',
    frontAssetAliases: ['assets/neon_horizon_diamond_v2_front.jpg'],
    backAssetAliases: ['assets/neon_horizon_diamond_v2_back.jpg'],
    assetCacheKey: 'v4.1-diamond',
    applyBasswoodTint: false,
    discoveredStorageKey: 'neon_horizon_discovered_outcomes_v1',
    outcomes: NEON_HORIZON_OUTCOMES,
  },
] as const;

export const DEFAULT_PUZZLE_ID = 'winter-village';

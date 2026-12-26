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

/**
 * Rulebook v5.0: Standard 2-Zone, 4-Outcome Full Cartesian ({A, B} × {A, B}) for Midnight Belltower (New Year's Eve).
 * All 4 outcomes read 12:00 Midnight on the belfry clock dial:
 * - Z_shared (15 tiles): accept ["A", "B"]
 * - Z1 (4 tiles): (3,3), (2,3)<->(3,4), (2,4)
 * - Z2 (6 tiles): (1,3)<->(4,5), (1,4)<->(3,5), (2,5), (1,5)
 */
export const MIDNIGHT_BELLTOWER_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Quiet Stroke of Midnight (12:00)',
    subtitle:
      'A snowy town square greets 12:00 beneath the crescent moon as the belfry clock strikes midnight.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Midnight Chime & Trumpeters (12:00)',
    subtitle:
      'The clock strikes 12:00 as the golden belfry bell chimes and balcony trumpeters herald midnight.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Midnight Fireworks & Sky Lanterns (12:00)',
    subtitle:
      'The clock strikes 12:00 as radiant fireworks and floating lanterns illuminate the wintry sky.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: "Grand New Year's Midnight (12:00)",
    subtitle:
      'Midnight chime, heralding trumpeters, fireworks, and floating sky lanterns celebrate 12:00 together.',
    zones: ['B', 'B'],
  },
] as const;

export const PAPER_LANTERN_PAVILION_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Quiet Dawn Tea House',
    subtitle:
      'A shuttered timber pavilion with an unlit rooftop cupola rests above the stone koi bridge beneath misty jade peaks and a pale full moon.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Lantern Hearth Welcome',
    subtitle:
      'The shoji screens slide wide open, flooding the vermilion tea pavilion and rooftop cupola with warm hearthlight beneath the full moon.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Festival of Cranes',
    subtitle:
      'Giant crimson-and-gold origami cranes, ribbons, and glowing sky lanterns sweep around the golden harvest moon above the quiet pavilion.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Lantern Eve',
    subtitle:
      'The glowing tea pavilion hearth, lit cupola, and moonlit sky of floating lanterns and origami cranes shine together as one.',
    zones: ['B', 'B'],
  },
] as const;

export const HILLTOP_ICE_CREAM_TRAIN_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Sleepy Little Station',
    subtitle:
      'A cozy blue-roofed crayon train station rests beside curving hillside tracks beneath a smiling sun, diamond kite, and gliding songbirds.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Sundae Express Engine',
    subtitle:
      'A candy-striped steam locomotive loaded with giant strawberry, mint, and chocolate ice-cream scoops bursts from the central station bay.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Cotton-Candy Carnival Sky',
    subtitle:
      'Swirling pink cotton-candy clouds, a striped hot-air balloon, festive bunting, and a giant rainbow Ferris wheel rise behind the quiet station.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Sweet-Tooth Carnival',
    subtitle:
      'The Sundae Express locomotive, ice-cream scoops, cotton-candy clouds, hot-air balloon, carnival bunting, and rainbow Ferris wheel celebrate together.',
    zones: ['B', 'B'],
  },
] as const;

export const STARLIGHT_DRIVE_IN_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Quiet Twilight Drive-In',
    subtitle:
      'A closed 1950s Googie soda-fountain kiosk rests on a checkered desert patio beneath a golden crescent moon, shooting star, and twilight clouds.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Jukebox Jump',
    subtitle:
      'A glowing chrome, cherry-red, and amber-gold Wurlitzer jukebox erupts from the center bay with spinning 45rpm vinyls and a musical-wave halo.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Boomerang Neon Sky',
    subtitle:
      'A Googie boomerang starburst crest, chrome atomic rocket, ringed Saturn planet, curving neon arrow, and glowing flying saucer light up the desert sky.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Saturday Night Sock Hop',
    subtitle:
      'The blazing Wurlitzer jukebox, spinning vinyls, atomic rocket, neon arrow, ringed Saturn, and flying saucer celebrate together in retro Googie style.',
    zones: ['B', 'B'],
  },
] as const;

export const SIERRA_TEMPEST_OVERLOOK_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'High-Country Summer Clearing',
    subtitle:
      'From a fractured granite overlook, a silver braided river threads dark conifer timber below sunlit cathedral spires and sculpted cumulus clouds.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Thundering Cataracts & Valley Inversion',
    subtitle:
      'A roaring multi-tiered snowmelt waterfall plunges down storm-darkened granite cliffs into a luminous misty cirque beneath clear summer cumulus.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'High-Crest Lightning Tempest',
    subtitle:
      'Roiling black supercell thunderheads, twin branching fork lightning strikes, falling virga, and snow-mantled distant crests electrify the sky above the calm river valley.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Lightning Winter Tempest',
    subtitle:
      'Thundering central cataracts, swirling cirque mist, snow-mantled alpine crests, roiling black thunderheads, and twin forked lightning strikes unite across the Sierra.',
    zones: ['B', 'B'],
  },
] as const;

export const PACIFIC_BREAKER_HEADLAND_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Low-Tide Daylight Calm',
    subtitle:
      'From a Monterey cypress basalt bluff, mirror-still low-tide reef channels reflect a towering sea-stack arch and needles beneath sunlit marine cumulus.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Exploding King-Tide Breaker Surge',
    subtitle:
      'Colossal King-Tide breakers slam the sea-stack arch in towering curtains of white splashing surf and spray jets beneath clear daylight cumulus.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Pacific Gale & Sunburst over Mirror Cove',
    subtitle:
      'Roiling dark Pacific squall clouds part at the zenith, pouring radiant crepuscular sunburst shafts and coastal mist above the mirror-still low-tide cove.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Pacific Gale & Breaker Tempest',
    subtitle:
      'Explosive King-Tide whitewater splash walls, foaming archway surges, roiling Pacific gale clouds, and blazing crepuscular sunburst rays unite across the cove.',
    zones: ['B', 'B'],
  },
] as const;

export const PICASSO_CUBIST_ATELIER_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Blue-Period Nocturne Atelier',
    subtitle:
      'Inside a marquetry-framed studio diamond alcove, a fractured cobalt guitar, mandolin, carafe, and score rest beneath a moonlit indigo skylight vault.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Midnight Harlequin Serenade',
    subtitle:
      'A blazing crimson-and-gold Synthetic Cubist Harlequin trumpeter performs inside the diamond studio alcove beneath the nocturnal crescent-moon skylight.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Solar Dove & Blue Mandolin',
    subtitle:
      'A golden Cubist sunburst mandala, soaring Dove of Peace, and crimson musical-clef skylight facets illuminate the quiet Blue-Period mandolin still life.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Cubist Carnival Rhapsody',
    subtitle:
      'The fiery Harlequin trumpeter, golden sunburst mandala, soaring Cubist Dove of Peace, and musical skylight facets unite in full Picasso oil impasto.',
    zones: ['B', 'B'],
  },
] as const;

export const COBBLESTONE_BROOK_COTTAGE_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Silent Frost at Cobblestone Brook',
    subtitle:
      'Beneath starlit indigo winter clouds and a silver crescent moon, a shuttered fieldstone cottage sleeps above a lantern-lit cobblestone arch bridge.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Hearthlight & Yuletide Sleigh',
    subtitle:
      'Molten golden hearthlight blazes from every cottage window as a candlelit Christmas tree, glowing smoke, and horse-drawn crimson sleigh warm the night.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Cathedral Alpenglow Dawn',
    subtitle:
      'Radiant golden-rose sunburst rays and fiery copper alpenglow ignite the high alpine sky and granite crags above the sleeping frostbound cottage.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Painter-of-Light Winter Eve',
    subtitle:
      'Blazing golden cottage windows, the festive Christmas tree, and the horse-drawn crimson sleigh unite with radiant golden-rose cathedral sunburst rays.',
    zones: ['B', 'B'],
  },
] as const;

export const ROSE_ARBOR_GARDEN_COTTAGE_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Moonlit Slumber at Swan Brook',
    subtitle:
      'Beneath a silver full moon and starry indigo clouds, an unlit thatched cottage and Victorian glasshouse dome sleep above a mossy arch bridge and two white swans.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Golden Glasshouse & Rose Gazebo',
    subtitle:
      'The Victorian glasshouse conservatory dome, clock-lantern turret, rose gazebo, orangery cupola, thatched cottage, and candlelit tea parasol glow beneath the moon.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Rainbow Sunburst & Hillside Chapel',
    subtitle:
      'A blazing golden-rose cathedral sunburst and luminous rainbow arc down onto the glowing hillside stone chapel above the sleeping blue-hour glasshouse estate.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Painter-of-Light Garden Eve',
    subtitle:
      'The glowing Victorian glasshouse dome, rose gazebo, candlelit tea parasol, cathedral sunburst, luminous rainbow, and lit hillside chapel shine together seamlessly.',
    zones: ['B', 'B'],
  },
] as const;

export const POLAR_EXPRESS_VIADUCT_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Quiet Moonlit Tracks',
    subtitle:
      'Beneath a silver full moon and sculpted winter clouds, a single sweeping stone-arch railway viaduct winds quietly from its mountain tunnel toward the lantern-lit foreground.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: '1225 Polar Express Locomotive',
    subtitle:
      'The gleaming black-and-brass 1225 steam locomotive emerges from the mountain tunnel along the sweeping stone viaduct with blazing headlamp, lit passenger coaches, and firelit golden steam.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Aurora, Santa’s Sleigh & Lit North Pole City',
    subtitle:
      'Emerald-and-violet Aurora Borealis curtains, the blazing Golden North Star, Santa’s reindeer sleigh, and the glowing golden North Pole Citadel illuminate the sky above the quiet viaduct.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Polar Express Arrival',
    subtitle:
      'The thundering 1225 Polar Express locomotive and glowing passenger coaches unite with sweeping Aurora Borealis curtains, the Golden North Star, Santa’s sleigh, and the blazing North Pole Citadel.',
    zones: ['B', 'B'],
  },
] as const;

export const RETRO_PINBALL_PLAYFIELD_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Coin-Drop Ready',
    subtitle:
      'A vintage 1970s/1980s pinball playfield gleams with lit lower slingshots, wireform habitrails, and a coiled-spring plunger framing an unlit cobalt 100-point pop-bumper well and standby A-B-C rollover arch.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Multiball Bumper Frenzy',
    subtitle:
      'Three blazing cherry-red 1000-point pop bumpers, a glowing brass-and-magenta starburst gear turret, and three streaking chrome pinballs ignite the central diamond arena below the dark standby rollover arch.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'High-Voltage Bonus Arch',
    subtitle:
      'Golden A-B-C top rollover lanes, a lit JACKPOT marquee, glowing magenta-amber-cyan bonus arrow inserts, and an electrified MILLION wireform speed-ramp with a streaking silverball blaze above the quiet 100-point bumper well.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Wizard-Mode Jackpot',
    subtitle:
      'Blazing 1000-point multiball pop bumpers, streaking chrome silverballs, the glowing JACKPOT A-B-C rollover arch, neon bonus inserts, and the electrified MILLION speed-ramp erupt together in full wizard mode.',
    zones: ['B', 'B'],
  },
] as const;

export const GERMAN_NUTCRACKER_MANTEL_OUTCOMES: readonly OutcomeDefinition[] = [
  {
    id: 'UNHATCHED_EGG',
    code: 'O1 (A, A)',
    title: 'Quiet Advent Eve Parlor',
    subtitle:
      'Flanking Erzgebirge nutcrackers, a smoking woodsman Räuchermann, and a walnut Adventskranz frame a moonlit music-box carousel shrine beneath an unlit Schwibbogen candle arch and shuttered cuckoo clock.',
    zones: ['A', 'A'],
  },
  {
    id: 'HATCHING_OWL',
    code: 'O2 (B, A)',
    title: 'Royal Nutcracker King’s Stage',
    subtitle:
      'The carved diamond shrine blazes open with a scarlet-and-gold German Hussar Nutcracker King, golden crown, scepter, saber, royal drum, and velvet curtains beneath the quiet frosted Schwibbogen arch.',
    zones: ['B', 'A'],
  },
  {
    id: 'GUARDIAN_DRAGON',
    code: 'O3 (A, B)',
    title: 'Herrnhuter Star & Schwibbogen Glow',
    subtitle:
      'A radiant golden Herrnhuter Advent star, blazing Schwibbogen candles, crimson-and-gold trumpeter angels, glowing stained glass, and an open Black Forest cuckoo clock illuminate the crown above the sleeping shrine.',
    zones: ['A', 'B'],
  },
  {
    id: 'OWL_AND_DRAGON',
    code: 'O4 (B, B)',
    title: 'Grand Erzgebirge Christmas Eve',
    subtitle:
      'The blazing Royal Crimson-and-Gold Nutcracker King stage unites with the glowing Herrnhuter Advent star, lit Schwibbogen trumpeter angels, ruby-amber stained glass, and heralding Black Forest cuckoo clock.',
    zones: ['B', 'B'],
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
    assetCacheKey: 'v5.0',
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
    assetCacheKey: 'v5.0',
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
    assetCacheKey: 'v5.0-sc-tower',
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
    assetCacheKey: 'v5.0',
    applyBasswoodTint: false,
    discoveredStorageKey: 'winter_village_discovered_outcomes_v1',
    outcomes: YULETIDE_MANOR_OUTCOMES,
  },
  {
    id: 'midnight-belltower',
    name: "Midnight Belltower (New Year's Eve)",
    zoneCount: 2,
    description:
      '2-Zone, 4-Outcome Full Cartesian midnight clocktower square — all outcomes read 12:00 with trumpeters and fireworks.',
    frontAssetPath: 'assets/new_years_front.jpg',
    backAssetPath: 'assets/new_years_back.jpg',
    assetCacheKey: 'v5.1-ny-hd',
    applyBasswoodTint: false,
    discoveredStorageKey: 'midnight_belltower_discovered_outcomes_v1',
    outcomes: MIDNIGHT_BELLTOWER_OUTCOMES,
  },
  {
    id: 'paper-lantern-pavilion',
    name: 'Paper-Lantern Tea Pavilion',
    zoneCount: 2,
    description:
      'Watercolor-and-ink koi pond and wooden tea house concealing a glowing lantern hearth and twilight sky of origami cranes.',
    frontAssetPath: 'assets/paper_lantern_pavilion_front.jpg',
    backAssetPath: 'assets/paper_lantern_pavilion_back.jpg',
    assetCacheKey: 'v5.4-plp-fullmoon',
    applyBasswoodTint: false,
    discoveredStorageKey: 'paper_lantern_pavilion_discovered_outcomes_v1',
    outcomes: PAPER_LANTERN_PAVILION_OUTCOMES,
  },
  {
    id: 'hilltop-ice-cream-train',
    name: 'Hilltop Ice-Cream Train',
    zoneCount: 2,
    description:
      'Hand-drawn wax crayon hilltop station concealing the candy-striped Sundae Express locomotive and a cotton-candy carnival sky with a rainbow Ferris wheel.',
    frontAssetPath: 'assets/hilltop_ice_cream_train_front.jpg',
    backAssetPath: 'assets/hilltop_ice_cream_train_back.jpg',
    assetCacheKey: 'v5.3-hict-crayon',
    applyBasswoodTint: false,
    discoveredStorageKey: 'hilltop_ice_cream_train_discovered_outcomes_v1',
    outcomes: HILLTOP_ICE_CREAM_TRAIN_OUTCOMES,
  },
  {
    id: 'starlight-drive-in',
    name: 'Starlight Drive-In & Jukebox',
    zoneCount: 2,
    description:
      '1950s Googie retro screenprint desert drive-in concealing a glowing Wurlitzer jukebox and an atomic boomerang neon sky.',
    frontAssetPath: 'assets/starlight_drive_in_front.jpg',
    backAssetPath: 'assets/starlight_drive_in_back.jpg',
    assetCacheKey: 'v5.1-sdi-retro',
    applyBasswoodTint: false,
    discoveredStorageKey: 'starlight_drive_in_discovered_outcomes_v1',
    outcomes: STARLIGHT_DRIVE_IN_OUTCOMES,
  },
  {
    id: 'sierra-tempest-overlook',
    name: 'Sierra Tempest Overlook',
    zoneCount: 2,
    description:
      'Ansel Adams-inspired silver-gelatin alpine vista transforming across thundering valley cataracts, snow-mantled crests, and forked supercell lightning.',
    frontAssetPath: 'assets/sierra_tempest_overlook_front.jpg',
    backAssetPath: 'assets/sierra_tempest_overlook_back.jpg',
    assetCacheKey: 'v5.2-sto-lightning',
    applyBasswoodTint: false,
    discoveredStorageKey: 'sierra_tempest_overlook_discovered_outcomes_v1',
    outcomes: SIERRA_TEMPEST_OVERLOOK_OUTCOMES,
  },
  {
    id: 'pacific-breaker-headland',
    name: 'Pacific Breaker Headland',
    zoneCount: 2,
    description:
      'Ansel Adams-inspired silver-gelatin Pacific coast bluff and basalt sea-stack arch transforming across explosive King-Tide surf splashes and a storm-sunburst gale.',
    frontAssetPath: 'assets/pacific_breaker_headland_front.jpg',
    backAssetPath: 'assets/pacific_breaker_headland_back.jpg',
    assetCacheKey: 'v5.2-pbh-sunburst',
    applyBasswoodTint: false,
    discoveredStorageKey: 'pacific_breaker_headland_discovered_outcomes_v1',
    outcomes: PACIFIC_BREAKER_HEADLAND_OUTCOMES,
  },
  {
    id: 'picasso-cubist-atelier',
    name: 'Picasso’s Cubist Atelier',
    zoneCount: 2,
    description:
      'Pablo Picasso-inspired Cubist oil painting transforming between a Blue-Period mandolin nocturne, a crimson-and-gold Harlequin trumpeter, and a sunburst Dove of Peace.',
    frontAssetPath: 'assets/picasso_cubist_atelier_front.jpg',
    backAssetPath: 'assets/picasso_cubist_atelier_back.jpg',
    assetCacheKey: 'v5.1-pca-cubist',
    applyBasswoodTint: false,
    discoveredStorageKey: 'picasso_cubist_atelier_discovered_outcomes_v1',
    outcomes: PICASSO_CUBIST_ATELIER_OUTCOMES,
  },
  {
    id: 'cobblestone-brook-cottage',
    name: 'Cobblestone Brook Winter Cottage',
    zoneCount: 2,
    description:
      'Thomas Kinkade-inspired luminous winter oil painting transforming across a blazing golden cottage hearth, horse-drawn sleigh, and cathedral alpenglow sky.',
    frontAssetPath: 'assets/cobblestone_brook_cottage_front.jpg',
    backAssetPath: 'assets/cobblestone_brook_cottage_back.jpg',
    assetCacheKey: 'v5.1-cbc-kinkade',
    applyBasswoodTint: false,
    discoveredStorageKey: 'cobblestone_brook_cottage_discovered_outcomes_v1',
    outcomes: COBBLESTONE_BROOK_COTTAGE_OUTCOMES,
  },
  {
    id: 'rose-arbor-garden-cottage',
    name: 'Rose-Arbor Garden Cottage',
    zoneCount: 2,
    description:
      'Thomas Kinkade-inspired springtime flower-garden oil painting transforming seamlessly across a glowing Victorian glasshouse dome, rose gazebo, rainbow sunburst, and hillside chapel.',
    frontAssetPath: 'assets/rose_arbor_garden_cottage_front.jpg',
    backAssetPath: 'assets/rose_arbor_garden_cottage_back.jpg',
    assetCacheKey: 'v5.2-ragc-glasshouse',
    applyBasswoodTint: false,
    discoveredStorageKey: 'rose_arbor_garden_cottage_discovered_outcomes_v1',
    outcomes: ROSE_ARBOR_GARDEN_COTTAGE_OUTCOMES,
  },
  {
    id: 'polar-express-viaduct',
    name: 'The Midnight Polar Express',
    zoneCount: 2,
    description:
      'Polar Express-inspired painterly winter nocturne uniting a single sweeping S-curve mountain railway viaduct and the emerging 1225 steam locomotive with Aurora Borealis curtains, Santa’s sleigh, and the glowing North Pole Citadel.',
    frontAssetPath: 'assets/polar_express_viaduct_front.jpg',
    backAssetPath: 'assets/polar_express_viaduct_back.jpg',
    assetCacheKey: 'v5.3-pev-singletrack',
    applyBasswoodTint: false,
    discoveredStorageKey: 'polar_express_viaduct_discovered_outcomes_v1',
    outcomes: POLAR_EXPRESS_VIADUCT_OUTCOMES,
  },
  {
    id: 'retro-pinball-playfield',
    name: 'Retro Silverball Pinball',
    zoneCount: 2,
    description:
      '1970s/1980s Bally/Williams-inspired retro pinball playing field transforming across a blazing 3-ball multiball 1000-point pop-bumper arena, an electrified JACKPOT A-B-C rollover arch, and a MILLION wireform speed-ramp.',
    frontAssetPath: 'assets/retro_pinball_playfield_front.jpg',
    backAssetPath: 'assets/retro_pinball_playfield_back.jpg',
    assetCacheKey: 'v5.1-rpp-pinball',
    applyBasswoodTint: false,
    discoveredStorageKey: 'retro_pinball_playfield_discovered_outcomes_v1',
    outcomes: RETRO_PINBALL_PLAYFIELD_OUTCOMES,
  },
  {
    id: 'german-nutcracker-mantel',
    name: 'Erzgebirge Nutcracker Mantel',
    zoneCount: 2,
    description:
      'Classic German Erzgebirge Christmas woodcraft parlor uniting flanking Hussar nutcrackers, a smoking woodsman Räuchermann, and a walnut Adventskranz with a Royal Crimson Nutcracker King stage, glowing Herrnhuter Advent star, Schwibbogen trumpeter angels, and Black Forest cuckoo clock.',
    frontAssetPath: 'assets/german_nutcracker_mantel_front.jpg',
    backAssetPath: 'assets/german_nutcracker_mantel_back.jpg',
    assetCacheKey: 'v5.1-gnm-erzgebirge',
    applyBasswoodTint: false,
    discoveredStorageKey: 'german_nutcracker_mantel_discovered_outcomes_v1',
    outcomes: GERMAN_NUTCRACKER_MANTEL_OUTCOMES,
  },
] as const;

export const DEFAULT_PUZZLE_ID = 'winter-village';

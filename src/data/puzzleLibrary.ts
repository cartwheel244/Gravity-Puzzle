export interface PuzzleLibraryEntry {
  id: string;
  name: string;
  description: string;
  frontAssetPath: string;
  backAssetPath: string;
  applyBasswoodTint: boolean;
}

export const PUZZLE_LIBRARY: readonly PuzzleLibraryEntry[] = [
  {
    id: 'color-woodland',
    name: 'Color Woodland',
    description:
      'Hand-tinted botanical woodcut with emerald dragon, autumn oak leaves, and golden acorns.',
    frontAssetPath: 'assets/color_woodland_5x5_front.jpg',
    backAssetPath: 'assets/color_woodland_5x5_back.jpg',
    applyBasswoodTint: false,
  },
  {
    id: 'greyscale-woodland',
    name: 'Greyscale Woodland',
    description:
      'Classic monochrome charcoal engraving on pale basswood.',
    frontAssetPath: 'assets/woodland_hollow_5x5_front.jpg',
    backAssetPath: 'assets/woodland_hollow_5x5_back.jpg',
    applyBasswoodTint: true,
  },
] as const;

export const DEFAULT_PUZZLE_ID = PUZZLE_LIBRARY[0].id;

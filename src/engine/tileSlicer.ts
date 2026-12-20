import type { TileArtwork } from '../types/puzzle';
import type { PuzzleLibraryEntry } from '../data/puzzleLibrary';
import { makeTileId } from './puzzleLogic';

const TILE_CANVAS_SIZE = 300; // Matches 1500x1500 v2 sheets (300x300 px per tile) 1:1 with zero downsampling blur

// Warm pale basswood tint multipliers (turns stark #ffffff JPEG paper into pale laser-etched basswood #f6ebd7 uniformly across all edges)
const BASSWOOD_R = 246 / 255;
const BASSWOOD_G = 235 / 255;
const BASSWOOD_B = 215 / 255;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function loadFileAsImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode image file: ${file.name}`));
    };
    img.src = url;
  });
}

function cropAndTintTile(
  source: CanvasImageSource,
  imgW: number,
  imgH: number,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  applyBasswoodTint = true
): string {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_CANVAS_SIZE;
  canvas.height = TILE_CANVAS_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: applyBasswoodTint });
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }

  // Clamp source rect safely within source dimensions
  const clampedSx = Math.max(0, Math.min(imgW - 1, sx));
  const clampedSy = Math.max(0, Math.min(imgH - 1, sy));
  const clampedSw = Math.min(sw, imgW - clampedSx);
  const clampedSh = Math.min(sh, imgH - clampedSy);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = applyBasswoodTint ? '#ffffff' : '#2a2118';
  ctx.fillRect(0, 0, TILE_CANVAS_SIZE, TILE_CANVAS_SIZE);
  ctx.drawImage(
    source,
    clampedSx,
    clampedSy,
    clampedSw,
    clampedSh,
    0,
    0,
    TILE_CANVAS_SIZE,
    TILE_CANVAS_SIZE
  );

  if (applyBasswoodTint) {
    // Uniform warm basswood tone so white background becomes pale basswood with zero seam variation between tiles
    const imageData = ctx.getImageData(0, 0, TILE_CANVAS_SIZE, TILE_CANVAS_SIZE);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      data[i] = Math.round(r * BASSWOOD_R);
      data[i + 1] = Math.round(g * BASSWOOD_G);
      data[i + 2] = Math.round(b * BASSWOOD_B);
    }
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Slices front (Side A) and back (Side B) 1:1 square sheets into 25 physical tiles T(r, c) (r, c in 1..5):
 * - Side A: row r, col c -> sx = (c - 1) * tileW, sy = (r - 1) * tileH
 * - Side B: row r, mirrored col index (6 - c) -> sx = (5 - c) * tileW, sy = (r - 1) * tileH
 */
export function sliceSheetsIntoTiles(
  frontSource: CanvasImageSource,
  frontW: number,
  frontH: number,
  backSource: CanvasImageSource,
  backW: number,
  backH: number,
  options?: { applyBasswoodTint?: boolean }
): Record<string, TileArtwork> {
  const applyBasswoodTint = options?.applyBasswoodTint ?? true;
  const tileWA = frontW / 5;
  const tileHA = frontH / 5;
  const tileWB = backW / 5;
  const tileHB = backH / 5;

  const map: Record<string, TileArtwork> = {};

  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const id = makeTileId(r, c);
      const sideAUrl = cropAndTintTile(
        frontSource,
        frontW,
        frontH,
        (c - 1) * tileWA,
        (r - 1) * tileHA,
        tileWA,
        tileHA,
        applyBasswoodTint
      );
      const sideBUrl = cropAndTintTile(
        backSource,
        backW,
        backH,
        (5 - c) * tileWB,
        (r - 1) * tileHB,
        tileWB,
        tileHB,
        applyBasswoodTint
      );
      map[id] = {
        id,
        homeR: r,
        homeC: c,
        sideAUrl,
        sideBUrl,
      };
    }
  }

  return map;
}

/**
 * High-contrast procedural botanical woodblock SVG/Canvas fallback so the game runs immediately
 * even if external JPEGs are absent, preserving all 4 multi-state cross-paired outcomes!
 */
function buildProceduralBotanicalSheets(): {
  frontCanvas: HTMLCanvasElement;
  backCanvas: HTMLCanvasElement;
} {
  const SIZE = 1000;
  const CELL = SIZE / 5; // 200px

  const drawBaseWoodcutScene = (
    ctx: CanvasRenderingContext2D,
    mode: 'EGG_WOODLAND' | 'OWL_DRAGON'
  ) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.strokeStyle = '#1b1612';
    ctx.fillStyle = '#1b1612';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Flowing hollow oak bark lines surrounding center nest
    for (let ring = 0; ring < 26; ring++) {
      ctx.beginPath();
      ctx.lineWidth = ring % 3 === 0 ? 3.2 : 1.6;
      const radX = 275 + ring * 13;
      const radY = 300 + ring * 13;
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.08) {
        const wobble =
          Math.sin(a * 5 + ring * 0.4) * 14 + Math.cos(a * 3 - ring * 0.2) * 10;
        const px = 490 + Math.cos(a) * (radX + wobble);
        const py = 490 + Math.sin(a) * (radY + wobble);
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Dark recessed hollow interior
    const hollowGrad = ctx.createRadialGradient(510, 480, 40, 510, 480, 310);
    hollowGrad.addColorStop(0, '#2a231d');
    hollowGrad.addColorStop(0.8, '#3b322a');
    hollowGrad.addColorStop(1, '#ffffff');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(510, 485, 285, 295, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = hollowGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#18130f';
    ctx.stroke();
    ctx.restore();

    // Woven twig nest around bottom of hollow (rows 3..4, cols 2..4)
    ctx.save();
    for (let i = 0; i < 65; i++) {
      const a1 = Math.PI * 0.08 + (i / 65) * Math.PI * 0.85;
      const a2 = a1 + 0.42 + ((i % 5) - 2) * 0.05;
      const r1 = 185 + (i % 7) * 11;
      const r2 = 190 + ((i + 3) % 7) * 11;
      ctx.beginPath();
      ctx.moveTo(505 + Math.cos(a1) * r1, 515 + Math.sin(a1) * (r1 * 0.78));
      ctx.quadraticCurveTo(
        505 + Math.cos((a1 + a2) / 2) * (r1 + 18),
        535 + Math.sin((a1 + a2) / 2) * (r2 * 0.82),
        505 + Math.cos(a2) * r2,
        515 + Math.sin(a2) * (r2 * 0.78)
      );
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = '#1b1612';
      ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#efe7da';
      ctx.stroke();
    }
    ctx.restore();

    // Bottom-left (r=5, c=1): Three Striped Acorns (Starter Tile!)
    const acorns = [
      { x: 74, y: 845, rot: -0.5 },
      { x: 64, y: 932, rot: 0.35 },
      { x: 146, y: 926, rot: -0.25 },
    ];
    for (const ac of acorns) {
      ctx.save();
      ctx.translate(ac.x, ac.y);
      ctx.rotate(ac.rot);
      // Nut body
      ctx.fillStyle = '#f2eadc';
      ctx.strokeStyle = '#18130f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 10, 26, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Stripes on acorn
      ctx.lineWidth = 1.6;
      for (let s = -16; s <= 16; s += 6) {
        ctx.beginPath();
        ctx.moveTo(s * 0.6, -16);
        ctx.quadraticCurveTo(s, 12, 0, 43);
        ctx.stroke();
      }
      // Crosshatched cap
      ctx.fillStyle = '#5a4d41';
      ctx.beginPath();
      ctx.ellipse(0, -16, 29, 15, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(0, -4, -29, -16);
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    }

    // Bottom-right (r=5, c=5): Pinecone & Fiddlehead Ferns
    ctx.save();
    ctx.translate(895, 895);
    for (let row = -3; row <= 3; row++) {
      for (let col = -2; col <= 2; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#dcd1bf' : '#b8aa96';
        ctx.strokeStyle = '#18130f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(col * 18, row * 19, 17, 12, col * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Top-left ivy leaves (r=1..2, c=1)
    const drawIvyLeaf = (lx: number, ly: number, sc: number, rot: number) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#e7decb';
      ctx.strokeStyle = '#18130f';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.lineTo(18, -14);
      ctx.lineTo(36, -16);
      ctx.lineTo(22, 8);
      ctx.lineTo(26, 28);
      ctx.lineTo(0, 18);
      ctx.lineTo(-26, 28);
      ctx.lineTo(-22, 8);
      ctx.lineTo(-36, -16);
      ctx.lineTo(-18, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -30);
      ctx.moveTo(0, 4);
      ctx.lineTo(24, -10);
      ctx.moveTo(0, 4);
      ctx.lineTo(-24, -10);
      ctx.stroke();
      ctx.restore();
    };
    drawIvyLeaf(56, 65, 1.0, 0.2);
    drawIvyLeaf(145, 55, 0.9, -0.3);
    drawIvyLeaf(96, 150, 1.1, 0.1);
    drawIvyLeaf(58, 255, 0.85, -0.2);

    // CENTER OWL ZONE: Z_owl = {(2,3),(2,4),(3,3),(3,4)} -> x in [400..800], y in [200..600]
    if (mode === 'EGG_WOODLAND') {
      ctx.save();
      ctx.translate(545, 445);
      ctx.rotate(0.28);
      ctx.fillStyle = '#f5efe3';
      ctx.strokeStyle = '#18130f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 130, 175, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Speckles
      for (let i = 0; i < 95; i++) {
        const sx = Math.sin(i * 12.7) * 98;
        const sy = Math.cos(i * 7.3) * 140;
        if ((sx * sx) / (115 * 115) + (sy * sy) / (155 * 155) < 0.92) {
          ctx.fillStyle = '#261f1a';
          ctx.beginPath();
          ctx.ellipse(
            sx,
            sy,
            3 + (i % 5) * 1.4,
            2 + (i % 4) * 1.2,
            i,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      ctx.restore();
    } else {
      // Hatching Baby Owl inside cracked speckled shell!
      ctx.save();
      ctx.translate(555, 450);
      // Lower & upper shell halves
      ctx.fillStyle = '#f2eadc';
      ctx.strokeStyle = '#18130f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 15, 132, 165, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark opening with fluffy owlet head
      ctx.fillStyle = '#231c16';
      ctx.beginPath();
      ctx.ellipse(18, -18, 96, 102, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy owlet face
      ctx.fillStyle = '#e8decb';
      ctx.beginPath();
      ctx.ellipse(22, -6, 82, 84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big expressive owl eyes
      for (const ex of [-10, 52]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, -16, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#14100c';
        ctx.beginPath();
        ctx.arc(ex, -16, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 4, -20, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Beak
      ctx.fillStyle = '#4c4035';
      ctx.beginPath();
      ctx.moveTo(21, -6);
      ctx.lineTo(31, 10);
      ctx.lineTo(21, 24);
      ctx.lineTo(11, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // UPPER-RIGHT DRAGON ZONE: Z_dragon = {(1,3),(1,4),(1,5),(2,5),(3,5),(4,5)}
    if (mode === 'EGG_WOODLAND') {
      // Woodland ivy canopy in upper-right
      drawIvyLeaf(785, 65, 1.05, -0.2);
      drawIvyLeaf(905, 95, 1.15, 0.25);
      drawIvyLeaf(850, 195, 1.0, -0.35);
      drawIvyLeaf(938, 305, 0.95, 0.15);
    } else {
      // Winged Guardian Dragon perched along right canopy (cols 4..5, rows 1..4)
      ctx.save();
      ctx.fillStyle = '#dcd0bc';
      ctx.strokeStyle = '#18130f';
      ctx.lineWidth = 3.5;

      // Smoke plume in (1,4) [x:600..800, y:0..200]
      ctx.strokeStyle = '#cfc3ae';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(720, 92);
      ctx.bezierCurveTo(675, 78, 690, 35, 665, 18);
      ctx.stroke();

      ctx.strokeStyle = '#18130f';
      ctx.lineWidth = 3.5;
      // Dragon head & horns across (1,4)-(1,5)
      ctx.beginPath();
      ctx.moveTo(725, 88);
      ctx.lineTo(815, 52);
      ctx.lineTo(955, 24); // horn tip in (1,5)
      ctx.lineTo(855, 84);
      ctx.quadraticCurveTo(915, 160, 885, 290); // neck & chest in (2,5)
      ctx.quadraticCurveTo(950, 470, 945, 650); // tail down into (4,5)
      ctx.arc(892, 660, 42, 0, Math.PI * 1.65); // curled tail spiral in (4,5)
      ctx.stroke();

      // Dragon wing in (1,5)-(2,5)
      ctx.fillStyle = '#cfc1ab';
      ctx.beginPath();
      ctx.moveTo(875, 190);
      ctx.lineTo(965, 85);
      ctx.quadraticCurveTo(985, 245, 965, 385);
      ctx.quadraticCurveTo(915, 310, 875, 255);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  // 1. Render completed Front scene (Outcome 1: EGG_CENTER + WOODLAND_CANOPY)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = SIZE;
  frontCanvas.height = SIZE;
  const fCtx = frontCanvas.getContext('2d')!;
  drawBaseWoodcutScene(fCtx, 'EGG_WOODLAND');

  // 2. Render completed Owl+Dragon scene onto helper canvas so we can pack Side B into backCanvas
  // honoring the exact cross-paired hinges and (6 - c) column layout!
  const owlDragonCanvas = document.createElement('canvas');
  owlDragonCanvas.width = SIZE;
  owlDragonCanvas.height = SIZE;
  const odCtx = owlDragonCanvas.getContext('2d')!;
  drawBaseWoodcutScene(odCtx, 'OWL_DRAGON');

  // Map physical tile (r, c) -> which board cell (boardR, boardC) its Side B depicts in Outcome 4:
  const sideBBoardSourceForTile = (
    r: number,
    c: number
  ): { br: number; bc: number; fromScene: HTMLCanvasElement } => {
    const key = `${r},${c}`;
    // Owl cross-pair: T(2,3) sideB sits at board (3,4); T(3,4) sideB sits at board (2,3)
    if (key === '3,3') return { br: 3, bc: 3, fromScene: owlDragonCanvas };
    if (key === '2,3') return { br: 3, bc: 4, fromScene: owlDragonCanvas };
    if (key === '3,4') return { br: 2, bc: 3, fromScene: owlDragonCanvas };
    if (key === '2,4') return { br: 2, bc: 4, fromScene: owlDragonCanvas };

    // Dragon cross-pairs: T(1,3)<->(4,5), T(1,4)<->(3,5), plus (2,5), (1,5)
    if (key === '1,3') return { br: 4, bc: 5, fromScene: owlDragonCanvas };
    if (key === '4,5') return { br: 1, bc: 3, fromScene: owlDragonCanvas };
    if (key === '1,4') return { br: 3, bc: 5, fromScene: owlDragonCanvas };
    if (key === '3,5') return { br: 1, bc: 4, fromScene: owlDragonCanvas };
    if (key === '2,5') return { br: 2, bc: 5, fromScene: owlDragonCanvas };
    if (key === '1,5') return { br: 1, bc: 5, fromScene: owlDragonCanvas };

    // Shared Woodland tiles: identical artwork on sideA and sideB
    return { br: r, bc: c, fromScene: frontCanvas };
  };

  const backCanvas = document.createElement('canvas');
  backCanvas.width = SIZE;
  backCanvas.height = SIZE;
  const bCtx = backCanvas.getContext('2d')!;

  for (let r = 1; r <= 5; r++) {
    for (let c = 1; c <= 5; c++) {
      const { br, bc, fromScene } = sideBBoardSourceForTile(r, c);
      // Place physical tile T(r, c)'s Side B at row r, mirrored column index (6 - c), i.e. dx = (5 - c) * CELL
      bCtx.drawImage(
        fromScene,
        (bc - 1) * CELL,
        (br - 1) * CELL,
        CELL,
        CELL,
        (5 - c) * CELL,
        (r - 1) * CELL,
        CELL,
        CELL
      );
    }
  }

  return { frontCanvas, backCanvas };
}

async function loadFirstAvailableImage(
  candidateUrls: readonly string[]
): Promise<{ img: HTMLImageElement; resolvedUrl: string }> {
  let lastErr: unknown = null;
  for (const url of candidateUrls) {
    try {
      const img = await loadImageElement(url);
      return { img, resolvedUrl: url };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('No candidate image URLs provided');
}

export async function loadLibraryPuzzleTiles(
  entry: PuzzleLibraryEntry
): Promise<{
  tiles: Record<string, TileArtwork>;
  frontPreviewUrl: string;
  usingFallback: boolean;
}> {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const cacheQuery = entry.assetCacheKey
    ? `?v=${encodeURIComponent(entry.assetCacheKey)}`
    : '';
  const frontCandidates = [
    entry.frontAssetPath,
    ...(entry.frontAssetAliases ?? []),
  ].map((p) => `${normalizedBase}${p}${cacheQuery}`);
  const backCandidates = [
    entry.backAssetPath,
    ...(entry.backAssetAliases ?? []),
  ].map((p) => `${normalizedBase}${p}${cacheQuery}`);

  try {
    const [frontLoaded, backLoaded] = await Promise.all([
      loadFirstAvailableImage(frontCandidates),
      loadFirstAvailableImage(backCandidates),
    ]);
    const frontImg = frontLoaded.img;
    const backImg = backLoaded.img;
    const tiles = sliceSheetsIntoTiles(
      frontImg,
      frontImg.naturalWidth,
      frontImg.naturalHeight,
      backImg,
      backImg.naturalWidth,
      backImg.naturalHeight,
      { applyBasswoodTint: entry.applyBasswoodTint }
    );
    return {
      tiles,
      frontPreviewUrl: frontLoaded.resolvedUrl,
      usingFallback: false,
    };
  } catch {
    const { frontCanvas, backCanvas } = buildProceduralBotanicalSheets();
    const tiles = sliceSheetsIntoTiles(
      frontCanvas,
      frontCanvas.width,
      frontCanvas.height,
      backCanvas,
      backCanvas.width,
      backCanvas.height,
      { applyBasswoodTint: true }
    );
    return {
      tiles,
      frontPreviewUrl: frontCanvas.toDataURL('image/png'),
      usingFallback: true,
    };
  }
}

export async function loadDefaultPuzzleTiles(): Promise<{
  tiles: Record<string, TileArtwork>;
  usingFallback: boolean;
}> {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const frontUrl = `${normalizedBase}assets/woodland_hollow_color_v2_front.jpg`;
  const backUrl = `${normalizedBase}assets/woodland_hollow_color_v2_back.jpg`;

  try {
    const [frontImg, backImg] = await Promise.all([
      loadImageElement(frontUrl),
      loadImageElement(backUrl),
    ]);
    const tiles = sliceSheetsIntoTiles(
      frontImg,
      frontImg.naturalWidth,
      frontImg.naturalHeight,
      backImg,
      backImg.naturalWidth,
      backImg.naturalHeight
    );
    return { tiles, usingFallback: false };
  } catch {
    const { frontCanvas, backCanvas } = buildProceduralBotanicalSheets();
    const tiles = sliceSheetsIntoTiles(
      frontCanvas,
      frontCanvas.width,
      frontCanvas.height,
      backCanvas,
      backCanvas.width,
      backCanvas.height
    );
    return { tiles, usingFallback: true };
  }
}

export async function loadCustomPuzzleFiles(
  frontFile: File,
  backFile: File
): Promise<{
  tiles: Record<string, TileArtwork>;
  frontPreviewUrl: string;
}> {
  const [frontImg, backImg] = await Promise.all([
    loadFileAsImage(frontFile),
    loadFileAsImage(backFile),
  ]);
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = frontImg.naturalWidth;
  previewCanvas.height = frontImg.naturalHeight;
  const pCtx = previewCanvas.getContext('2d');
  pCtx?.drawImage(frontImg, 0, 0);

  const tiles = sliceSheetsIntoTiles(
    frontImg,
    frontImg.naturalWidth,
    frontImg.naturalHeight,
    backImg,
    backImg.naturalWidth,
    backImg.naturalHeight
  );
  return {
    tiles,
    frontPreviewUrl: previewCanvas.toDataURL('image/jpeg', 0.92),
  };
}

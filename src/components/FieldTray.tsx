import React, { useEffect, useRef, useState } from 'react';
import type { FieldTile, TileArtwork } from '../types/puzzle';
import { DiamondTile } from './DiamondTile';
import {
  FlipHorizontal2,
  CornerDownLeft,
  Lightbulb,
  X,
  Sparkles,
  RotateCw,
} from 'lucide-react';

export interface HeldTileSummary {
  tileId: string;
  fromBoard: boolean;
}

export type TouchTapMode = 'rotate' | 'flip';

export interface FieldTrayProps {
  tilesArtwork: Record<string, TileArtwork>;
  fieldTiles: FieldTile[];
  selectedTile: HeldTileSummary | null;
  hintedTileId: string | null;
  activeFlightTileId: string | null;
  globalFlipWaveId: number;
  isTouchUI: boolean;
  touchTapMode: TouchTapMode;
  lastReturnedSlotIndex: number | null;
  canRequestHint: boolean;
  onRequestHint: () => void;
  canFlipAll: boolean;
  nudgeFlipAll: boolean;
  onFlipAllFieldTiles: () => void;
  onTouchTapModeChange: (mode: TouchTapMode) => void;
  onFieldTilePointerDown: (
    tile: FieldTile,
    e: React.PointerEvent<HTMLDivElement>
  ) => void;
  onFlipFieldTile: (slotIndex: number) => void;
  onEmptySlotClick: (slotIndex: number) => void;
  onFlipSelected: () => void;
  onReturnSelectedToField: () => void;
  onCancelSelected: () => void;
  onHoverTile: (tileId: string | null) => void;
  registerSlotElement: (slotIndex: number, el: HTMLDivElement | null) => void;
  onFieldTileSizeChange: (sizePx: number) => void;
}

const TOTAL_FIELD_SLOTS = 24;
const MOBILE_PAGE_SLOTS = 12; // 2 clean non-scrolling pages of 12 (4x3) on portrait phones

export const FieldTray: React.FC<FieldTrayProps> = ({
  tilesArtwork,
  fieldTiles,
  selectedTile,
  hintedTileId,
  activeFlightTileId,
  globalFlipWaveId,
  isTouchUI,
  touchTapMode,
  lastReturnedSlotIndex,
  canRequestHint,
  onRequestHint,
  canFlipAll,
  nudgeFlipAll,
  onFlipAllFieldTiles,
  onTouchTapModeChange,
  onFieldTilePointerDown,
  onFlipFieldTile,
  onEmptySlotClick,
  onFlipSelected,
  onReturnSelectedToField,
  onCancelSelected,
  onHoverTile,
  registerSlotElement,
  onFieldTileSizeChange,
}) => {
  const gridWrapperRef = useRef<HTMLDivElement | null>(null);
  const [tileSizePx, setTileSizePx] = useState<number>(52);
  const [cols, setCols] = useState<number>(6);
  const [isPagedMobile, setIsPagedMobile] = useState<boolean>(false);
  const [mobilePage, setMobilePage] = useState<0 | 1>(0);
  const swipeStartXRef = useRef<number | null>(null);

  const lastWaveRef = useRef<number>(0);
  const isWaveActive = globalFlipWaveId !== lastWaveRef.current;

  useEffect(() => {
    lastWaveRef.current = globalFlipWaveId;
  }, [globalFlipWaveId]);

  // Auto-switch mobile tray page whenever Hint highlights a tile on the other page
  useEffect(() => {
    if (!isPagedMobile || !hintedTileId) return;
    const match = fieldTiles.find((f) => f.tileId === hintedTileId);
    if (!match) return;
    const targetPage: 0 | 1 = match.slotIndex >= MOBILE_PAGE_SLOTS ? 1 : 0;
    setMobilePage(targetPage);
  }, [isPagedMobile, hintedTileId, fieldTiles]);

  // Auto-switch mobile tray page when a board tile is returned to a slot on the other page
  useEffect(() => {
    if (!isPagedMobile || lastReturnedSlotIndex === null) return;
    const targetPage: 0 | 1 =
      lastReturnedSlotIndex >= MOBILE_PAGE_SLOTS ? 1 : 0;
    setMobilePage(targetPage);
  }, [isPagedMobile, lastReturnedSlotIndex]);

  useEffect(() => {
    const el = gridWrapperRef.current;
    if (!el) return;

    const compute = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(240, rect.width);
      const h = Math.max(150, rect.height);

      // Use 2-page 4x3 layout on all portrait phone containers so tiles stay large & non-scrolling
      const usePaged = w < 620 && h < 560;
      setIsPagedMobile(usePaged);

      const nextCols = usePaged ? 4 : w >= 540 ? 6 : 4;
      const nextRows = usePaged ? 3 : TOTAL_FIELD_SLOTS / nextCols;
      setCols(nextCols);

      const gap = usePaged ? 6 : 8;
      const pad = usePaged ? 12 : 16;
      const cellW = (w - gap * (nextCols - 1) - pad) / nextCols;
      const cellH = (h - gap * (nextRows - 1) - pad) / nextRows;

      const maxDiamond = Math.max(40, Math.min(cellW - 6, cellH - 6));
      const computedS = Math.max(28, Math.min(78, maxDiamond / Math.SQRT2));

      setTileSizePx(computedS);
      onFieldTileSizeChange(computedS);
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    window.addEventListener('resize', compute);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [onFieldTileSizeChange]);

  const bySlot = new Map<number, FieldTile>();
  let page0Count = 0;
  let page1Count = 0;
  for (const ft of fieldTiles) {
    bySlot.set(ft.slotIndex, ft);
    if (ft.slotIndex < MOBILE_PAGE_SLOTS) page0Count++;
    else page1Count++;
  }

  const diamondBoxPx = Math.ceil(tileSizePx * Math.SQRT2);
  const startSlot = isPagedMobile ? mobilePage * MOBILE_PAGE_SLOTS : 0;
  const slotCount = isPagedMobile ? MOBILE_PAGE_SLOTS : TOTAL_FIELD_SLOTS;

  return (
    <div className="w-full h-full flex flex-col rounded-2xl border border-[#3a281a]/80 bg-[linear-gradient(180deg,#21160e_0%,#170f09_100%)] shadow-[inset_0_1px_0_rgba(255,225,180,0.06),0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden">
      {/* Tray Header: Mobile Page Tabs + Tap Mode Toggle OR Desktop Tray Title + Hints + Flip All */}
      <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 border-b border-[#342316] bg-[#1c120b]/90 flex flex-wrap items-center justify-between gap-1.5 min-h-[40px] sm:min-h-[44px]">
        {isPagedMobile ? (
          <>
            {/* Mobile Tray Page Switcher (Tray 1/2 & 2/2) */}
            <div
              role="tablist"
              aria-label="Tile Tray Pages"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#120b07] border border-[#3f2b1b]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobilePage === 0}
                onClick={() => setMobilePage(0)}
                className={[
                  'px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer',
                  mobilePage === 0
                    ? 'bg-amber-600/30 text-amber-100 border border-amber-400/50'
                    : 'text-[#a88e70] hover:text-amber-100',
                ].join(' ')}
              >
                Tray 1 <span className="text-[10px] opacity-80">({page0Count})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobilePage === 1}
                onClick={() => setMobilePage(1)}
                className={[
                  'px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer',
                  mobilePage === 1
                    ? 'bg-amber-600/30 text-amber-100 border border-amber-400/50'
                    : 'text-[#a88e70] hover:text-amber-100',
                ].join(' ')}
              >
                Tray 2 <span className="text-[10px] opacity-80">({page1Count})</span>
              </button>
            </div>

            {/* One-Handed Touch Tap Action Mode Switcher (Tap: Rotate vs Tap: Flip) */}
            <div
              role="group"
              aria-label="Tile tap action"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#120b07] border border-[#3f2b1b]"
            >
              <button
                type="button"
                onClick={() => onTouchTapModeChange('rotate')}
                className={[
                  'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer',
                  touchTapMode === 'rotate'
                    ? 'bg-[#3b2717] text-amber-100 border border-amber-500/40'
                    : 'text-[#9e8466]',
                ].join(' ')}
                title="Tapping a tile rotates it 90° clockwise"
              >
                <RotateCw className="w-3 h-3 text-amber-300" />
                <span>Tap: Rotate</span>
              </button>
              <button
                type="button"
                onClick={() => onTouchTapModeChange('flip')}
                className={[
                  'inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer',
                  touchTapMode === 'flip'
                    ? 'bg-amber-600/30 text-amber-100 border border-amber-400/55'
                    : 'text-[#9e8466]',
                ].join(' ')}
                title="Tapping a tile flips it 180° to its other side"
              >
                <FlipHorizontal2 className="w-3 h-3 text-amber-300" />
                <span>Tap: Flip</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-[#cfa977]">
                Tile Field Tray
              </span>
              <span className="text-xs text-[#9c8265]">
                ({fieldTiles.length}{' '}
                {fieldTiles.length === 1 ? 'tile' : 'tiles'})
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap justify-end">
              {selectedTile ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-amber-300 font-medium mr-1">
                    Held Tile:
                  </span>
                  <button
                    type="button"
                    onClick={onFlipSelected}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600/25 hover:bg-amber-500/35 border border-amber-400/50 text-xs text-amber-100 font-medium transition cursor-pointer"
                    title="Flip Tile 180°"
                  >
                    <FlipHorizontal2 className="w-3 h-3" />
                    <span>Flip</span>
                  </button>
                  {selectedTile.fromBoard && (
                    <button
                      type="button"
                      onClick={onReturnSelectedToField}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-900/45 hover:bg-emerald-800/55 border border-emerald-500/40 text-xs text-emerald-100 transition cursor-pointer"
                      title="Place tile back into Field tray"
                    >
                      <CornerDownLeft className="w-3 h-3" />
                      <span>To Tray</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCancelSelected}
                    className="inline-flex items-center p-1 rounded bg-[#2a1c12] hover:bg-[#3c281a] text-[#bca182] hover:text-amber-100 transition cursor-pointer"
                    title="Deselect"
                    aria-label="Deselect held tile"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : isTouchUI ? (
                <span className="text-[11px] text-[#9b8266] hidden xl:inline">
                  Tap tile to rotate 90° • Tap corner icon to flip
                </span>
              ) : (
                <span className="text-[11px] text-[#9b8266] hidden xl:inline">
                  Hover any tile:{' '}
                  <kbd className="px-1 py-0.5 rounded bg-[#2b1d13] border border-[#453020] text-[#dcc5a5]">
                    F
                  </kbd>{' '}
                  flip •{' '}
                  <kbd className="px-1 py-0.5 rounded bg-[#2b1d13] border border-[#453020] text-[#dcc5a5]">
                    R
                  </kbd>{' '}
                  or click to rotate 90°
                </span>
              )}

              {/* Hint & Flip All Field Tiles Actions side-by-side inside Tile Field Tray */}
              <div className="inline-flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!canRequestHint}
                  onClick={onRequestHint}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#2e2212] hover:bg-[#423018] border border-amber-400/45 text-amber-200 hover:text-amber-100 font-medium text-xs shrink-0 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  title="Highlight a currently playable face-up tile in the Field tray"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                  <span>Hint</span>
                </button>

                <button
                  type="button"
                  disabled={!canFlipAll}
                  onClick={onFlipAllFieldTiles}
                  className={[
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:from-amber-600 active:to-amber-700 text-[#1b1108] font-semibold text-xs shrink-0 shadow-[0_2px_10px_rgba(245,158,11,0.28)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                    nudgeFlipAll ? 'hint-slot-glow ring-2 ring-amber-200' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>Flip All Field Tiles</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Organized Non-Overlapping Diamond Slots */}
      <div
        ref={gridWrapperRef}
        onPointerDown={(e) => {
          if (!isPagedMobile) return;
          // Allow horizontal swipe on empty tray background to switch between Tray 1 and Tray 2
          if ((e.target as HTMLElement).closest('.tile-draggable, button')) {
            swipeStartXRef.current = null;
            return;
          }
          swipeStartXRef.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (!isPagedMobile || swipeStartXRef.current === null) return;
          const dx = e.clientX - swipeStartXRef.current;
          swipeStartXRef.current = null;
          if (dx < -45 && mobilePage === 0) setMobilePage(1);
          else if (dx > 45 && mobilePage === 1) setMobilePage(0);
        }}
        className="flex-1 p-1.5 sm:p-3 overflow-hidden"
      >
        <div
          className="grid gap-1.5 sm:gap-2 w-full h-full place-items-center"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: slotCount }, (_, offset) => {
            const slotIndex = startSlot + offset;
            const tile = bySlot.get(slotIndex);
            const isHiddenInFlight =
              tile && activeFlightTileId === tile.tileId;
            const isSelected =
              Boolean(tile) && selectedTile?.tileId === tile?.tileId;
            const isHinted =
              Boolean(tile) &&
              !isHiddenInFlight &&
              hintedTileId === tile?.tileId;
            const row = Math.floor(offset / cols);
            const col = offset % cols;
            const waveDelayMs = isWaveActive ? (row + col) * 34 : 0;

            return (
              <div
                key={slotIndex}
                onClick={() => {
                  if (!tile && selectedTile) {
                    onEmptySlotClick(slotIndex);
                  }
                }}
                className={[
                  'group/slot relative w-full h-full flex flex-col items-center justify-center rounded-xl transition-colors',
                  isHinted
                    ? 'bg-amber-950/55 border border-amber-400/90 hint-slot-glow z-10'
                    : tile && !isHiddenInFlight
                      ? 'bg-[#23170e]/55 hover:bg-[#2c1d12]/85 border border-[#382618]/70 hover:border-[#5b3f27]'
                      : selectedTile
                        ? 'bg-[#1a110a]/45 hover:bg-amber-950/30 border border-dashed border-amber-500/35 cursor-pointer'
                        : 'bg-[#181009]/35 border border-dashed border-[#2d1e13]/65',
                ].join(' ')}
              >
                {isHinted && (
                  <span className="pointer-events-none absolute top-1 right-1 z-20 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400/95 text-[#1a1008] text-[9px] font-bold uppercase tracking-wider shadow">
                    <Sparkles className="w-2.5 h-2.5" />
                    Hint
                  </span>
                )}

                {/* Diamond Bounding Socket */}
                <div
                  ref={(el) => registerSlotElement(slotIndex, el)}
                  className="relative flex items-center justify-center shrink-0"
                  style={{
                    width: `${diamondBoxPx}px`,
                    height: `${diamondBoxPx}px`,
                  }}
                >
                  {tile && !isHiddenInFlight && tilesArtwork[tile.tileId] ? (
                    <DiamondTile
                      artwork={tilesArtwork[tile.tileId]}
                      side={tile.side}
                      visualRotSteps={tile.visualRotSteps}
                      sizePx={tileSizePx}
                      variant="field"
                      isMovable={true}
                      isSelected={isSelected}
                      flipDelayMs={waveDelayMs}
                      onPointerDown={(e) => onFieldTilePointerDown(tile, e)}
                      onPointerEnter={() => onHoverTile(tile.tileId)}
                      onPointerLeave={() => onHoverTile(null)}
                      ariaLabel="Field puzzle tile. Tap to rotate or flip, drag up to drop into the V-Frame."
                    />
                  ) : (
                    <div
                      className="rounded-[2px] border border-[#332216]/60 bg-[#130c07]/50"
                      style={{
                        width: `${tileSizePx * 0.7}px`,
                        height: `${tileSizePx * 0.7}px`,
                        transform: 'rotate(-45deg)',
                      }}
                    />
                  )}
                </div>

                {/* Thumb-Friendly Corner Flip Icon Badge */}
                {tile && !isHiddenInFlight && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onFlipFieldTile(slotIndex);
                    }}
                    title="Flip tile 180°"
                    aria-label="Flip tile to opposite face"
                    className={[
                      'touch-flip-btn absolute bottom-1 right-1 z-20 w-7 h-7 sm:w-6 sm:h-6 rounded-full flex items-center justify-center',
                      'bg-[#2c1d12]/95 hover:bg-amber-600/85 active:scale-95 border border-[#68472b] hover:border-amber-300',
                      'text-[#ead5b7] hover:text-[#1a1008] shadow-md transition-all duration-150 cursor-pointer',
                      isTouchUI || isSelected
                        ? 'opacity-90'
                        : 'opacity-20 group-hover/slot:opacity-100 focus-visible:opacity-100',
                    ].join(' ')}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Dedicated Thumb-Friendly Mobile Bottom Bar for "Hint" + "Flip All Field Tiles" right under the Tile Field */}
      {isPagedMobile && (
        <div className="shrink-0 px-2.5 py-1.5 border-t border-[#342316] bg-[#1a110a]/95 flex items-center gap-2">
          <button
            type="button"
            disabled={!canRequestHint}
            onClick={onRequestHint}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2e2212] hover:bg-[#423018] active:bg-[#4d381c] border border-amber-400/50 text-amber-200 font-semibold text-xs shrink-0 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            title="Highlight a currently playable face-up tile in the Field tray"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
            <span>Hint</span>
          </button>

          <button
            type="button"
            disabled={!canFlipAll}
            onClick={onFlipAllFieldTiles}
            className={[
              'flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:from-amber-600 active:to-amber-700 text-[#1b1108] font-semibold text-xs shadow-[0_2px_12px_rgba(245,158,11,0.28)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
              nudgeFlipAll ? 'hint-slot-glow ring-2 ring-amber-200' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span>Flip All Field Tiles</span>
          </button>
        </div>
      )}
    </div>
  );
};

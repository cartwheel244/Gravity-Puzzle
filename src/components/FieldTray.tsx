import React, { useEffect, useRef, useState } from 'react';
import type { FieldTile, TileArtwork } from '../types/puzzle';
import { DiamondTile } from './DiamondTile';
import {
  FlipHorizontal2,
  CornerDownLeft,
  X,
  Sparkles,
} from 'lucide-react';

export interface HeldTileSummary {
  tileId: string;
  fromBoard: boolean;
}

export interface FieldTrayProps {
  tilesArtwork: Record<string, TileArtwork>;
  fieldTiles: FieldTile[];
  selectedTile: HeldTileSummary | null;
  hintedTileId: string | null;
  activeFlightTileId: string | null;
  globalFlipWaveId: number;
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

export const FieldTray: React.FC<FieldTrayProps> = ({
  tilesArtwork,
  fieldTiles,
  selectedTile,
  hintedTileId,
  activeFlightTileId,
  globalFlipWaveId,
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
  const [tileSizePx, setTileSizePx] = useState<number>(56);
  const [cols, setCols] = useState<number>(6);
  const lastWaveRef = useRef<number>(0);
  const isWaveActive = globalFlipWaveId !== lastWaveRef.current;

  useEffect(() => {
    lastWaveRef.current = globalFlipWaveId;
  }, [globalFlipWaveId]);

  useEffect(() => {
    const el = gridWrapperRef.current;
    if (!el) return;

    const compute = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(280, rect.width);
      const h = Math.max(300, rect.height);

      // Choose 6x4 on spacious wide layouts, 4x6 on narrower layouts
      const nextCols = w >= 540 ? 6 : 4;
      const nextRows = TOTAL_FIELD_SLOTS / nextCols;
      setCols(nextCols);

      const gap = 8;
      const cellW = (w - gap * (nextCols - 1) - 16) / nextCols;
      const cellH = (h - gap * (nextRows - 1) - 16) / nextRows;

      // With the clean corner flip icon, the entire slot height is available for the diamond!
      const maxDiamond = Math.max(48, Math.min(cellW - 8, cellH - 8));
      const computedS = Math.max(34, Math.min(78, maxDiamond / Math.SQRT2));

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
  for (const ft of fieldTiles) {
    bySlot.set(ft.slotIndex, ft);
  }

  const diamondBoxPx = Math.ceil(tileSizePx * Math.SQRT2);

  return (
    <div className="w-full h-full flex flex-col rounded-2xl border border-[#3a281a]/80 bg-[linear-gradient(180deg,#21160e_0%,#170f09_100%)] shadow-[inset_0_1px_0_rgba(255,225,180,0.06),0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden">
      {/* Tray Header / Active Held Tile Action Bar */}
      <div className="px-4 py-2.5 border-b border-[#342316] bg-[#1c120b]/85 flex flex-wrap items-center justify-between gap-2 min-h-[46px]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#cfa977]">
            Tile Field Tray
          </span>
          <span className="text-xs text-[#9c8265]">
            ({fieldTiles.length} {fieldTiles.length === 1 ? 'tile' : 'tiles'})
          </span>
        </div>

        {selectedTile ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-amber-300 font-medium mr-1">
              Held Tile:
            </span>
            <span className="text-[11px] text-[#cbb495] mr-1 hidden sm:inline">
              Click or <kbd className="px-1 py-0.5 rounded bg-[#2b1d13] border border-[#453020] text-[#dcc5a5]">R</kbd> rotate 90°
            </span>
            <button
              type="button"
              onClick={onFlipSelected}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600/25 hover:bg-amber-500/35 border border-amber-400/50 text-xs text-amber-100 font-medium transition cursor-pointer"
              title="Flip Tile 180° (F)"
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
              title="Deselect (Esc)"
              aria-label="Deselect held tile"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-[#9b8266]">
            Hover any tile: <kbd className="px-1 py-0.5 rounded bg-[#2b1d13] border border-[#453020] text-[#dcc5a5]">F</kbd> flip •{' '}
            <kbd className="px-1 py-0.5 rounded bg-[#2b1d13] border border-[#453020] text-[#dcc5a5]">R</kbd> or click to rotate 90°
          </span>
        )}
      </div>

      {/* 24 Organized Diamond Slots */}
      <div ref={gridWrapperRef} className="flex-1 p-2 sm:p-3 overflow-y-auto">
        <div
          className="grid gap-2 w-full h-full place-items-center"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: TOTAL_FIELD_SLOTS }, (_, slotIndex) => {
            const tile = bySlot.get(slotIndex);
            const isHiddenInFlight =
              tile && activeFlightTileId === tile.tileId;
            const isSelected =
              Boolean(tile) && selectedTile?.tileId === tile?.tileId;
            const isHinted =
              Boolean(tile) &&
              !isHiddenInFlight &&
              hintedTileId === tile?.tileId;
            const row = Math.floor(slotIndex / cols);
            const col = slotIndex % cols;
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
                  <span className="pointer-events-none absolute top-1 right-1.5 z-20 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400/95 text-[#1a1008] text-[9px] font-bold uppercase tracking-wider shadow">
                    <Sparkles className="w-2.5 h-2.5" />
                    Hint
                  </span>
                )}
                {/* Diamond Bounding Socket (guarantees neighboring tiles never overlap) */}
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
                      ariaLabel="Field puzzle tile. Click to rotate 90 degrees clockwise, drag to drop, press F to flip or R to rotate."
                    />
                  ) : (
                    /* Recessed diamond socket silhouette */
                    <div
                      className="rounded-[2px] border border-[#332216]/60 bg-[#130c07]/50"
                      style={{
                        width: `${tileSizePx * 0.72}px`,
                        height: `${tileSizePx * 0.72}px`,
                        transform: 'rotate(-45deg)',
                      }}
                    />
                  )}
                </div>

                {/* Minimal Corner Flip Icon Badge (tucked cleanly in open bottom-right corner outside the diamond) */}
                {tile && !isHiddenInFlight && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onFlipFieldTile(slotIndex);
                    }}
                    title="Flip tile 180° (F)"
                    aria-label="Flip tile to opposite face"
                    className={[
                      'absolute bottom-1.5 right-1.5 z-20 w-6 h-6 rounded-full flex items-center justify-center',
                      'bg-[#2a1c12]/90 hover:bg-amber-600/80 border border-[#5a3e26] hover:border-amber-300',
                      'text-[#dec8a9] hover:text-[#1a1008] shadow-sm transition-all duration-150 cursor-pointer',
                      isSelected
                        ? 'opacity-90'
                        : 'opacity-20 group-hover/slot:opacity-100 focus-visible:opacity-100',
                    ].join(' ')}
                  >
                    <FlipHorizontal2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

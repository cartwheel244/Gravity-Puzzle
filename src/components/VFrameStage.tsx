import React, { useEffect, useRef, useState } from 'react';
import {
  cellScreenCenter,
  getRequiredTileForOutcomeCell,
  isExposedTopEdgeTile,
  makeTileId,
  uvKey,
} from '../engine/puzzleLogic';
import type {
  DropResolution,
  OutcomeDefinition,
  PlacedTile,
  TileArtwork,
  VPocket,
} from '../types/puzzle';
import { DiamondTile } from './DiamondTile';
import { Sparkles, RotateCcw, Eye, EyeOff } from 'lucide-react';

export interface StageGeometry {
  width: number;
  height: number;
  tileSize: number; // S
  halfDiag: number; // h = S / Math.SQRT2
  cx0: number;
  cy0: number;
}

export interface VFrameStageProps {
  tilesArtwork: Record<string, TileArtwork>;
  placedTiles: PlacedTile[];
  occupiedUvKeys: ReadonlySet<string>;
  openPockets: VPocket[];
  activeDropResolution: DropResolution | null;
  isHoldingOrDragging: boolean;
  heldCursorStagePos: { x: number; y: number } | null;
  selectedBoardUvKey: string | null;
  completedOutcome: OutcomeDefinition | null;
  discoveredCount: number;
  totalOutcomes: number;
  referenceOutcome: OutcomeDefinition | null;
  frontPreviewUrl: string | null;
  showReferenceOverlay: boolean;
  isTouchUI?: boolean;
  onGeometryChange: (geom: StageGeometry, el: HTMLDivElement | null) => void;
  onBoardTilePointerDown: (
    tile: PlacedTile,
    e: React.PointerEvent<HTMLDivElement>
  ) => void;
  onHoverTile: (tileId: string | null) => void;
  onStagePointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onStagePointerLeave: () => void;
  onStageClickToDrop: (e: React.MouseEvent<HTMLDivElement>) => void;
  onNewGame: () => void;
}

export const VFrameStage: React.FC<VFrameStageProps> = ({
  tilesArtwork,
  placedTiles,
  occupiedUvKeys,
  openPockets,
  activeDropResolution,
  isHoldingOrDragging,
  heldCursorStagePos,
  selectedBoardUvKey,
  completedOutcome,
  discoveredCount,
  totalOutcomes,
  referenceOutcome,
  frontPreviewUrl,
  showReferenceOverlay,
  isTouchUI = false,
  onGeometryChange,
  onBoardTilePointerDown,
  onHoverTile,
  onStagePointerMove,
  onStagePointerLeave,
  onStageClickToDrop,
  onNewGame,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [geom, setGeom] = useState<StageGeometry>({
    width: 580,
    height: 680,
    tileSize: 66,
    halfDiag: 66 / Math.SQRT2,
    cx0: 290,
    cy0: 540,
  });
  const [bannerMinimized, setBannerMinimized] = useState(false);

  // Reset banner minimize whenever a new completion happens
  useEffect(() => {
    if (completedOutcome) {
      setBannerMinimized(false);
    }
  }, [completedOutcome]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const compute = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(260, rect.width);
      const hgt = Math.max(230, rect.height);
      const compact = w < 500 || hgt < 430;

      // Compact portrait phone uses tighter margins so the 5x5 V-frame fills the upper half crisply
      const maxHFromWidth = w / (compact ? 11.05 : 11.85);
      const maxHFromHeight = hgt / (compact ? 11.35 : 12.35);
      const halfDiag = Math.max(16, Math.min(58, maxHFromWidth, maxHFromHeight));
      const tileSize = halfDiag * Math.SQRT2;

      const cx0 = w / 2;
      const cy0 = hgt - (compact ? 2.15 : 2.55) * halfDiag;

      const nextGeom: StageGeometry = {
        width: w,
        height: hgt,
        tileSize,
        halfDiag,
        cx0,
        cy0,
      };
      setGeom(nextGeom);
      onGeometryChange(nextGeom, el);
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    window.addEventListener('resize', compute);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [onGeometryChange]);

  const { cx0, cy0, halfDiag: h, tileSize: S, width, height } = geom;
  const isCompleted = Boolean(completedOutcome);

  // Key V-frame geometric points:
  // Inner 90° V-apex (where bottom tip of T(5,1) rests):
  const apexX = cx0;
  const apexY = cy0 + h;
  // Left & Right inner V-rails (extending 5.38 * h along ±45° to cradle all 5 tiles cleanly):
  const railReach = 5.36 * h;
  const leftInnerTipX = apexX - railReach;
  const leftInnerTipY = apexY - railReach;
  const rightInnerTipX = apexX + railReach;
  const rightInnerTipY = apexY - railReach;

  // Walnut rail thickness perpendicular to 45° rail:
  const railThick = Math.max(16, 0.56 * h);
  // Perpendicular outward normal to Left Rail (-1/√2, +1/√2): dx = -railThick / √2, dy = +railThick / √2
  const perp = railThick / Math.SQRT2;

  const outerApexX = apexX;
  const outerApexY = apexY + railThick * Math.SQRT2;

  // 5x5 Diamond recessed backing board vertices
  const diamondBottom = `${cx0},${cy0 + h}`;
  const diamondLeft = `${cx0 - 5 * h},${cy0 - 4 * h}`;
  const diamondTop = `${cx0},${cy0 - 9 * h}`;
  const diamondRight = `${cx0 + 5 * h},${cy0 - 4 * h}`;

  // Plumb-and-slide trajectory preview when holding/dragging over V-frame mouth
  let trajectoryPath = '';
  if (isHoldingOrDragging && activeDropResolution && !isCompleted) {
    const startY = heldCursorStagePos
      ? Math.min(heldCursorStagePos.y, activeDropResolution.contactY - 6)
      : activeDropResolution.contactY - 1.8 * h;
    const cx = activeDropResolution.contactX;
    const cy = activeDropResolution.contactY;
    const px = activeDropResolution.pocket.x;
    const py = activeDropResolution.pocket.y;
    trajectoryPath = `M ${cx} ${startY} L ${cx} ${cy} L ${px} ${py}`;
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={onStagePointerMove}
      onPointerLeave={onStagePointerLeave}
      onClick={onStageClickToDrop}
      className={[
        'relative w-full h-full flex items-center justify-center overflow-hidden rounded-2xl border border-[#3a281a]/80',
        'bg-[radial-gradient(circle_at_50%_38%,#2a1d13_0%,#19110b_68%,#110b07_100%)]',
        'shadow-[inset_0_1px_0_rgba(255,225,180,0.07),0_20px_50px_rgba(0,0,0,0.65)]',
        isHoldingOrDragging && activeDropResolution && !isCompleted
          ? 'cursor-pointer'
          : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Subtle drop-zone prompt OR completion "Shuffle & Discover Another" button at the top of the V-frame */}
      <div
        className={[
          'absolute top-2 sm:top-3 left-1/2 -translate-x-1/2 z-30 max-w-[94%] whitespace-nowrap transition-all duration-200',
          isCompleted ? 'pointer-events-auto' : 'pointer-events-none',
        ].join(' ')}
        style={{
          opacity: isCompleted || isHoldingOrDragging ? 1 : 0.55,
        }}
      >
        {isCompleted ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNewGame();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:from-amber-600 active:to-amber-700 text-[#1a1008] font-semibold text-xs shadow-[0_6px_20px_rgba(245,158,11,0.38)] border border-amber-300/70 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Shuffle &amp; Discover Another
          </button>
        ) : (
          <div
            className={[
              'px-3 py-0.5 sm:px-3.5 sm:py-1 rounded-full text-[11px] sm:text-xs tracking-wide font-medium border backdrop-blur-sm truncate transition-colors',
              isHoldingOrDragging && activeDropResolution
                ? 'bg-amber-900/65 border-amber-400/70 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.28)]'
                : 'bg-[#22170f]/80 border-[#4b3421]/60 text-[#cbb597]',
            ].join(' ')}
          >
            {isHoldingOrDragging
              ? isTouchUI
                ? 'Release to drop into glowing V-pocket'
                : 'Release to drop • Press R to rotate 90° • F to flip'
              : 'Gravity Cradle • Drag any tile here to drop'}
          </div>
        )}
      </div>

      {/* Walnut V-Frame & Diamond Grid SVG Layer */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="pointer-events-none absolute inset-0 block"
      >
        <defs>
          {/* Rich American Walnut Linear Gradients for Left & Right V-Rails */}
          <linearGradient id="walnutLeftRail" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6b4426" />
            <stop offset="28%" stopColor="#4f3019" />
            <stop offset="65%" stopColor="#3c2311" />
            <stop offset="100%" stopColor="#2a170b" />
          </linearGradient>

          <linearGradient id="walnutRightRail" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#754b2a" />
            <stop offset="32%" stopColor="#56351c" />
            <stop offset="70%" stopColor="#3e2512" />
            <stop offset="100%" stopColor="#28160a" />
          </linearGradient>

          <linearGradient id="walnutPedestal" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4c2e18" />
            <stop offset="45%" stopColor="#341e0e" />
            <stop offset="100%" stopColor="#1d1007" />
          </linearGradient>

          <linearGradient id="brassInlay" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="45%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>

          <radialGradient id="cradleRecess" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#23170f" />
            <stop offset="100%" stopColor="#170f09" />
          </radialGradient>

          <filter id="frameShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="12"
              stdDeviation="12"
              floodColor="#050302"
              floodOpacity="0.78"
            />
          </filter>
        </defs>

        {/* Recessed 5x5 Diamond Backing Board */}
        <polygon
          points={`${diamondBottom} ${diamondLeft} ${diamondTop} ${diamondRight}`}
          fill="url(#cradleRecess)"
          stroke="rgba(180, 134, 84, 0.22)"
          strokeWidth="1.2"
        />

        {/* Translucent Ghosted Reference Image Underlay for Selected Reachable Outcome (muted & low-contrast so 100%-opaque placed tiles pop unmistakably on top) */}
        {(referenceOutcome || frontPreviewUrl) && !isCompleted && (
          <g
            transform={`translate(${cx0}, ${cy0 - 4 * h}) rotate(-45)`}
            style={{
              opacity: showReferenceOverlay ? 0.3 : 0,
              filter: 'saturate(0.78) brightness(0.82) contrast(0.95)',
              transition: 'opacity 240ms ease',
            }}
          >
            {referenceOutcome && tilesArtwork[makeTileId(5, 1)] ? (
              [1, 2, 3, 4, 5].map((r) =>
                [1, 2, 3, 4, 5].map((c) => {
                  const req = getRequiredTileForOutcomeCell(
                    referenceOutcome,
                    r,
                    c
                  );
                  const art = tilesArtwork[makeTileId(req.homeR, req.homeC)];
                  const href =
                    req.side === 'A' ? art?.sideAUrl : art?.sideBUrl;
                  if (!href) return null;
                  return (
                    <image
                      key={`ref-${r}-${c}`}
                      href={href}
                      x={(-2.5 + (c - 1)) * S}
                      y={(-2.5 + (r - 1)) * S}
                      width={c < 5 ? S + 0.45 : S}
                      height={r < 5 ? S + 0.45 : S}
                      preserveAspectRatio="none"
                    />
                  );
                })
              )
            ) : frontPreviewUrl ? (
              <image
                href={frontPreviewUrl}
                x={-2.5 * S}
                y={-2.5 * S}
                width={5 * S}
                height={5 * S}
                preserveAspectRatio="none"
              />
            ) : null}
          </g>
        )}

        {/* Subtle Laser-Scored Empty Lattice Guidelines inside 5x5 Diamond */}
        {!isCompleted &&
          [1, 2, 3, 4].map((k) => {
            // Lines parallel to left rail (constant v = k)
            const p1x = cx0 + k * h;
            const p1y = cy0 + (1 - k) * h;
            const p2x = cx0 + (k - 5) * h;
            const p2y = cy0 - (4 + k) * h;

            // Lines parallel to right rail (constant u = k)
            const q1x = cx0 - k * h;
            const q1y = cy0 + (1 - k) * h;
            const q2x = cx0 + (5 - k) * h;
            const q2y = cy0 - (4 + k) * h;

            return (
              <g
                key={k}
                stroke={
                  showReferenceOverlay
                    ? 'rgba(225, 180, 120, 0.26)'
                    : 'rgba(205, 162, 110, 0.11)'
                }
                strokeWidth="1"
                strokeDasharray="3 4"
              >
                <line x1={p1x} y1={p1y} x2={p2x} y2={p2y} />
                <line x1={q1x} y1={q1y} x2={q2x} y2={q2y} />
              </g>
            );
          })}

        {/* Walnut Pedestal Base Stand beneath V-Apex */}
        <g filter="url(#frameShadow)">
          <path
            d={`M ${cx0 - 3.3 * h} ${outerApexY + 0.32 * h}
                L ${cx0 - 2.3 * h} ${outerApexY - 0.55 * h}
                L ${cx0 + 2.3 * h} ${outerApexY - 0.55 * h}
                L ${cx0 + 3.3 * h} ${outerApexY + 0.32 * h}
                Z`}
            fill="url(#walnutPedestal)"
            stroke="#6e4728"
            strokeWidth="1"
          />

          {/* Left Walnut V-Rail (-45° wall) */}
          <polygon
            points={`
              ${apexX},${apexY}
              ${leftInnerTipX},${leftInnerTipY}
              ${leftInnerTipX - perp * 0.45},${leftInnerTipY - perp * 0.45}
              ${leftInnerTipX - perp},${leftInnerTipY + perp}
              ${outerApexX},${outerApexY}
            `}
            fill="url(#walnutLeftRail)"
            stroke="#7c5230"
            strokeWidth="1"
          />

          {/* Right Walnut V-Rail (+45° wall) */}
          <polygon
            points={`
              ${apexX},${apexY}
              ${rightInnerTipX},${rightInnerTipY}
              ${rightInnerTipX + perp * 0.45},${rightInnerTipY - perp * 0.45}
              ${rightInnerTipX + perp},${rightInnerTipY + perp}
              ${outerApexX},${outerApexY}
            `}
            fill="url(#walnutRightRail)"
            stroke="#855834"
            strokeWidth="1"
          />

          {/* Subtle Woodgrain Striations along Left & Right Walnut Rails */}
          {[0.25, 0.5, 0.75].map((t, idx) => (
            <g key={idx} stroke="rgba(22, 11, 4, 0.34)" strokeWidth="1.1">
              <line
                x1={apexX - perp * t * 0.9}
                y1={apexY + perp * t * 1.3}
                x2={leftInnerTipX - perp * t}
                y2={leftInnerTipY + perp * t * 0.85}
              />
              <line
                x1={apexX + perp * t * 0.9}
                y1={apexY + perp * t * 1.3}
                x2={rightInnerTipX + perp * t}
                y2={rightInnerTipY + perp * t * 0.85}
              />
            </g>
          ))}

          {/* Mitre Joint & Brass Spline Inlay at 90° Bottom V-Apex */}
          <line
            x1={apexX}
            y1={apexY}
            x2={outerApexX}
            y2={outerApexY}
            stroke="rgba(18, 9, 3, 0.7)"
            strokeWidth="1.5"
          />
          <line
            x1={apexX - 8}
            y1={apexY + (outerApexY - apexY) * 0.48}
            x2={apexX + 8}
            y2={apexY + (outerApexY - apexY) * 0.48}
            stroke="url(#brassInlay)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Inner Brass/Champagne Ledge Trim along ±45° Sliding Faces */}
          <polyline
            points={`${leftInnerTipX},${leftInnerTipY} ${apexX},${apexY} ${rightInnerTipX},${rightInnerTipY}`}
            fill="none"
            stroke="url(#brassInlay)"
            strokeWidth="1.6"
            strokeOpacity="0.65"
          />
        </g>

        {/* Supported Open V-Pockets Subtle Indicators & Active Target Warm Glow */}
        {!isCompleted &&
          openPockets.map((pocket) => {
            const isTarget =
              isHoldingOrDragging &&
              activeDropResolution?.pocket.u === pocket.u &&
              activeDropResolution?.pocket.v === pocket.v;

            const pTop = `${pocket.x},${pocket.y - h}`;
            const pRight = `${pocket.x + h},${pocket.y}`;
            const pBottom = `${pocket.x},${pocket.y + h}`;
            const pLeft = `${pocket.x - h},${pocket.y}`;

            return (
              <g key={uvKey(pocket.u, pocket.v)}>
                {isTarget ? (
                  <>
                    <polygon
                      points={`${pTop} ${pRight} ${pBottom} ${pLeft}`}
                      fill="rgba(245, 158, 11, 0.22)"
                      stroke="rgba(251, 191, 36, 0.9)"
                      strokeWidth="2.2"
                    />
                    {/* Warm V-cradle accent on lower two supporting edges */}
                    <polyline
                      points={`${pLeft} ${pBottom} ${pRight}`}
                      fill="none"
                      stroke="#fde68a"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  isHoldingOrDragging && (
                    <polyline
                      points={`${pocket.x - h * 0.45},${pocket.y + h * 0.55} ${pocket.x},${pocket.y + h} ${pocket.x + h * 0.45},${pocket.y + h * 0.55}`}
                      fill="none"
                      stroke="rgba(245, 180, 90, 0.28)"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  )
                )}
              </g>
            );
          })}

        {/* Gravity Plumb + 45° Slide Trajectory Guide */}
        {trajectoryPath && (
          <g>
            <path
              d={trajectoryPath}
              fill="none"
              stroke="rgba(253, 224, 71, 0.55)"
              strokeWidth="1.75"
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {activeDropResolution && (
              <circle
                cx={activeDropResolution.pocket.x}
                cy={activeDropResolution.pocket.y}
                r={3.5}
                fill="#fde047"
              />
            )}
          </g>
        )}
      </svg>

      {/* Pale Basswood Backing Under-Layer behind Occupied Cells (prevents any diagonal GPU AA seam and casts subtle depth shadow over reference underlay!) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          filter:
            showReferenceOverlay && !isCompleted
              ? 'drop-shadow(0 0 6px rgba(0, 0, 0, 0.85))'
              : 'none',
        }}
      >
        {placedTiles.map((pt) => {
          const { x, y } = cellScreenCenter(pt.u, pt.v, cx0, cy0, h);
          return (
            <div
              key={`backing-${pt.u}-${pt.v}`}
              className="absolute bg-[#f5ead6]"
              style={{
                width: `${S + 0.5}px`,
                height: `${S + 0.5}px`,
                left: `${x}px`,
                top: `${y}px`,
                transform: 'translate(-50%, -50%) rotate(-45deg)',
              }}
            />
          );
        })}
      </div>

      {/* Resting Placed Tiles Layer */}
      <div className="absolute inset-0">
        {placedTiles.map((pt) => {
          const artwork = tilesArtwork[pt.tileId];
          if (!artwork) return null;
          const { x, y } = cellScreenCenter(pt.u, pt.v, cx0, cy0, h);
          const key = uvKey(pt.u, pt.v);
          const movable =
            !isCompleted && isExposedTopEdgeTile(pt.u, pt.v, occupiedUvKeys);
          const isSelected = selectedBoardUvKey === key;

          return (
            <div
              key={`${pt.tileId}-${key}`}
              className="absolute"
              style={{
                left: `${x}px`,
                top: `${y}px`,
                transform: 'translate(-50%, -50%)',
                zIndex: isSelected ? 25 : movable ? 15 : 10,
                pointerEvents: movable ? 'auto' : 'none',
              }}
            >
              <DiamondTile
                artwork={artwork}
                side={pt.side}
                visualRotSteps={pt.visualRotSteps}
                sizePx={S}
                variant="board"
                isMovable={movable}
                isSelected={isSelected}
                isCompleted={isCompleted}
                isLockedStarter={pt.locked}
                onPointerDown={(e) => onBoardTilePointerDown(pt, e)}
                onPointerEnter={() => {
                  if (movable) onHoverTile(pt.tileId);
                }}
                onPointerLeave={() => {
                  if (movable) onHoverTile(null);
                }}
                ariaLabel={
                  movable
                    ? 'Movable top-edge board tile. Drag or click to lift, press F to flip, Q or E to rotate.'
                    : undefined
                }
              />
            </div>
          );
        })}
      </div>

      {/* Seamless Completion Light Sweep */}
      {isCompleted && (
        <div
          className="pointer-events-none absolute overflow-hidden z-20"
          style={{
            width: `${S * 5}px`,
            height: `${S * 5}px`,
            left: `${cx0}px`,
            top: `${cy0 - 4 * h}px`,
            transform: 'translate(-50%, -50%) rotate(-45deg)',
          }}
        >
          <div
            className="animate-engraving-sheen w-1/2 h-[220%] -top-1/2 relative"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,244,214,0.45) 50%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Celebratory Outcome Reveal Banner */}
      {completedOutcome && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md">
          {bannerMinimized ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setBannerMinimized(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#24170e]/92 hover:bg-[#312014] border border-amber-400/55 text-amber-100 text-xs font-medium shadow-xl backdrop-blur-md transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-amber-300" />
                <span>{completedOutcome.title}</span>
                <span className="text-amber-300/80">
                  • {discoveredCount} / {totalOutcomes}
                </span>
              </button>
            </div>
          ) : (
            <div
              onClick={(e) => e.stopPropagation()}
              className="rounded-xl bg-gradient-to-b from-[#2b1c11]/95 to-[#1b110a]/96 border border-amber-400/60 p-4 shadow-[0_18px_45px_rgba(0,0,0,0.82),0_0_30px_rgba(245,158,11,0.2)] backdrop-blur-md text-center"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  <Sparkles className="w-3 h-3" />
                  Secret Scene Unveiled
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-amber-200/90 bg-[#3a2718] px-2.5 py-0.5 rounded-full border border-amber-500/30">
                    Discovered: {discoveredCount} / {totalOutcomes}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBannerMinimized(true)}
                    title="Minimize banner to admire engraving"
                    aria-label="Minimize completion banner"
                    className="p-1 rounded-md text-[#cbb495] hover:text-amber-200 hover:bg-white/5 transition cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h2 className="font-display text-lg sm:text-xl font-bold text-amber-100 tracking-wide mt-1">
                {completedOutcome.title}
              </h2>
              <p className="text-xs text-[#d6c2a5] mt-1 leading-relaxed">
                {completedOutcome.subtitle}
              </p>

              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setBannerMinimized(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#352315] hover:bg-[#442e1c] border border-[#5c4028] text-[#ebd9bf] font-medium text-xs transition cursor-pointer"
                >
                  Admire Engraving
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

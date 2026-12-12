import React from 'react';
import type { TileArtwork, TileSide } from '../types/puzzle';

export interface DiamondTileProps {
  artwork: TileArtwork;
  side: TileSide;
  visualRotSteps: number;
  sizePx: number;
  variant: 'field' | 'board' | 'floating';
  isMovable?: boolean;
  isSelected?: boolean;
  isCompleted?: boolean;
  isRejecting?: boolean;
  isLockedStarter?: boolean;
  flipDelayMs?: number;
  disableTransitions?: boolean;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  ariaLabel?: string;
}

/**
 * Renders a double-sided square basswood tile strictly in diamond orientation:
 * - Outer container applies 2D diamond rotation: rotate(-45 + visualRotSteps * 90 deg)
 * - Inner 3D card flipper applies: rotateY(side === 'B' ? 180 : 0 deg) with preserve-3d
 * - Face A at rotateY(0deg), Face B at rotateY(180deg) with backface-visibility: hidden
 */
export const DiamondTile: React.FC<DiamondTileProps> = ({
  artwork,
  side,
  visualRotSteps,
  sizePx,
  variant,
  isMovable = false,
  isSelected = false,
  isCompleted = false,
  isRejecting = false,
  isLockedStarter = false,
  flipDelayMs = 0,
  disableTransitions = false,
  onPointerDown,
  onPointerEnter,
  onPointerLeave,
  ariaLabel,
}) => {
  const angleDeg = -45 + visualRotSteps * 90;
  const isBoard = variant === 'board';

  const outerShadow =
    variant === 'floating'
      ? '0 18px 34px rgba(0, 0, 0, 0.65), 0 4px 10px rgba(0, 0, 0, 0.45)'
      : variant === 'field'
        ? isSelected
          ? '0 12px 26px rgba(0, 0, 0, 0.62), 0 0 0 2.5px rgba(245, 158, 11, 0.92)'
          : '0 7px 16px rgba(0, 0, 0, 0.48)'
        : isSelected
          ? '0 0 0 2.5px rgba(245, 158, 11, 0.92), 0 8px 20px rgba(0,0,0,0.45)'
          : 'none';

  return (
    <div
      role={isMovable ? 'button' : undefined}
      tabIndex={isMovable ? 0 : undefined}
      aria-label={ariaLabel}
      onPointerDown={isMovable ? onPointerDown : undefined}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      className={[
        'relative select-none',
        !isBoard ? 'tile-perspective' : '',
        isMovable ? 'tile-draggable group' : '',
        isRejecting ? 'animate-reject-shake' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
      }}
    >
      {/* Outer 2D Diamond Rotation Container */}
      <div
        className={[
          'w-full h-full',
          isBoard && isMovable && !isSelected
            ? 'transition-transform duration-200 group-hover:scale-[1.035] group-hover:z-20'
            : '',
          variant === 'field' && isMovable && !isSelected
            ? 'group-hover:scale-[1.04]'
            : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          transform: `rotate(${angleDeg}deg)`,
          transition: disableTransitions
            ? 'none'
            : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease',
          boxShadow: outerShadow,
          borderRadius: isBoard ? '0px' : '2px',
        }}
      >
        {/* Inner 3D Flipper Container */}
        <div
          className="tile-flipper"
          style={{
            transform: `rotateY(${side === 'B' ? 180 : 0}deg)`,
            transition: disableTransitions
              ? 'none'
              : `transform 430ms cubic-bezier(0.34, 1.22, 0.64, 1) ${flipDelayMs}ms`,
          }}
        >
          {/* Side A */}
          <div
            className={`tile-face tile-face-a ${isBoard ? 'tile-face-board' : 'rounded-[2px]'}`}
          >
            <img
              src={artwork.sideAUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none select-none"
            />
          </div>

          {/* Side B */}
          <div
            className={`tile-face tile-face-b ${isBoard ? 'tile-face-board' : 'rounded-[2px]'}`}
          >
            <img
              src={artwork.sideBUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none select-none"
            />
          </div>
        </div>

        {/* Subtle basswood chamfer / bevel overlay (fades to 0 upon 25/25 completion!) */}
        <div
          className={[
            'pointer-events-none absolute inset-0 transition-opacity duration-900',
            isRejecting ? 'tile-reject-ring z-30' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            opacity: isBoard && isCompleted && !isRejecting ? 0 : 1,
            boxShadow: isRejecting
              ? undefined
              : isBoard
                ? isMovable
                  ? 'inset 0 0 0 0.85px rgba(82, 54, 28, 0.32), inset 0 0 10px rgba(245, 180, 75, 0.08)'
                  : 'inset 0 0 0 0.55px rgba(72, 47, 24, 0.20)'
                : 'inset 0 0 0 1.2px rgba(96, 65, 34, 0.42), inset 0 1px 2px rgba(255, 248, 232, 0.45)',
          }}
        />

        {/* Hover highlight rim for movable top-edge board tiles */}
        {isBoard && isMovable && !isCompleted && !isRejecting && (
          <div
            className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
            style={{
              boxShadow:
                'inset 0 0 0 2px rgba(245, 158, 11, 0.85), 0 0 14px rgba(245, 158, 11, 0.35)',
            }}
          />
        )}

        {/* Discreet brass anchor pin on the permanently locked starter tile at (r=5, c=1) */}
        {isBoard && isLockedStarter && (
          <div
            title="Starter Tile (Permanently Anchored)"
            className="pointer-events-none absolute bottom-[3px] left-[3px] w-[7px] h-[7px] rounded-full transition-opacity duration-700"
            style={{
              opacity: isCompleted ? 0 : 0.85,
              background:
                'radial-gradient(circle at 35% 35%, #fde68a 0%, #d97706 60%, #78350f 100%)',
              boxShadow: '0 1px 2px rgba(0,0,0,0.65)',
            }}
          />
        )}
      </div>
    </div>
  );
};

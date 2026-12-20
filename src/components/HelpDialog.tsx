import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  HelpCircle,
  Lightbulb,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';

export interface HelpDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface HelpStep {
  id: number;
  shortTitle: string;
  title: string;
  description: string;
  tip: string;
}

const HELP_STEPS: readonly HelpStep[] = [
  {
    id: 0,
    shortTitle: '1. Drag',
    title: 'Drag a Tile from the Tray',
    description:
      'Touch and drag (or click and hold) any diamond tile from the Tile Field Tray up over the Gravity Cradle.',
    tip: 'Uncovered top-edge tiles already on the board can also be dragged back down to the tray anytime.',
  },
  {
    id: 1,
    shortTitle: '2. Rotate & Flip',
    title: 'Tap to Rotate 90° & Flip Sides',
    description:
      'Tap any tile in the tray to rotate it 90° clockwise. Tap its bottom-right circular flip icon (or switch to "Tap: Flip" mode on mobile) to flip 180° to its hidden back side.',
    tip: 'Every tile is double-sided — flipping reveals alternate secret scenes hidden inside the puzzle.',
  },
  {
    id: 2,
    shortTitle: '3. Flip All',
    title: 'Flip All Field Tiles at Once',
    description:
      'Click "Flip All Field Tiles" in the Tile Field Tray bar to flip every tile remaining in the tray simultaneously in a smooth wave.',
    tip: 'Great for quickly scanning the opposite faces of all your remaining pieces.',
  },
  {
    id: 3,
    shortTitle: '4. Hint',
    title: 'Use a Non-Spoiler Hint',
    description:
      'Stuck? Tap "Hint" next to "Flip All Field Tiles" in the Tile Field Tray bar to highlight a tile whose currently displayed face can be placed right now.',
    tip: 'Tap Hint again to cycle through other playable tiles. If no face-up tile fits, the Flip All button pulses.',
  },
  {
    id: 4,
    shortTitle: '5. Gravity Drop',
    title: 'Drop by Gravity into the V-Frame',
    description:
      'Hold and drag a tile above the open mouth of the walnut V-Frame, then release. Gravity pulls the tile down and slides it along the 45° slope into the glowing V-pocket.',
    tip: 'Valid placements lock with a wooden clack. Mismatches flash crimson, shake, and return to their slot. Complete all 25 tiles to unveil one of the puzzle’s secret outcomes!',
  },
] as const;

const STEP_DURATION_MS = 4600;

export const HelpDialog: React.FC<HelpDialogProps> = ({ isOpen, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [phaseTick, setPhaseTick] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      setStepIdx(0);
      setIsPlaying(true);
      setPhaseTick(0);
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers without native closedBy support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Sub-phase animation ticker (drives interactive stage beats every 750ms)
  useEffect(() => {
    if (!isOpen) return;
    setPhaseTick(0);
    const interval = window.setInterval(() => {
      setPhaseTick((t) => (t + 1) % 6);
    }, 750);
    return () => window.clearInterval(interval);
  }, [isOpen, stepIdx]);

  // Auto-advance between steps while playing
  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => (prev + 1) % HELP_STEPS.length);
    }, STEP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, isPlaying, stepIdx]);

  const currentStep = HELP_STEPS[stepIdx];

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="help-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="m-auto w-[94vw] max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#21160e] text-[#f3e7d3] border border-[#583c25] p-0 shadow-2xl"
    >
      <div className="p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#3a2718] pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-300" />
            <div>
              <h1
                id="help-dialog-title"
                className="font-display text-lg font-bold text-amber-100 leading-tight"
              >
                How to Play Gravity Puzzle
              </h1>
              <p className="text-[11px] text-[#b49b7d]">
                Animated walkthrough • 5 quick steps
              </p>
            </div>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close help dialog"
            className="p-1.5 rounded-lg text-[#bfa586] hover:text-amber-100 hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="grid grid-cols-5 gap-1.5">
          {HELP_STEPS.map((s, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setStepIdx(idx);
                  setIsPlaying(false);
                }}
                className={[
                  'px-2 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer truncate',
                  active
                    ? 'bg-amber-600/25 border-amber-400/65 text-amber-100 shadow-sm'
                    : 'bg-[#170f09] hover:bg-[#271a10] border-[#382618] text-[#ad9374] hover:text-amber-100',
                ].join(' ')}
              >
                {s.shortTitle}
              </button>
            );
          })}
        </div>

        {/* Animated Visual Stage */}
        <div className="relative h-[230px] rounded-xl bg-[radial-gradient(circle_at_50%_40%,#2a1d13_0%,#150e09_80%)] border border-[#442f1e] overflow-hidden flex items-center justify-center">
          {/* STEP 1: SELECT OR DRAG A TILE */}
          {stepIdx === 0 && (
            <div className="relative flex items-center gap-7">
              {[0, 1, 2].map((i) => {
                const isTarget = i === 1;
                const isLifted = isTarget && phaseTick >= 2 && phaseTick <= 4;
                return (
                  <div
                    key={i}
                    className={[
                      'relative w-24 h-28 rounded-xl border flex flex-col items-center justify-center transition-all duration-300',
                      isLifted
                        ? 'bg-amber-950/35 border-amber-400/60'
                        : 'bg-[#1c120b]/80 border-[#3d291a]',
                    ].join(' ')}
                  >
                    <div
                      className="w-11 h-11 rounded-[2px] border border-[#6e4d2d] transition-all duration-500 flex items-center justify-center shadow-lg"
                      style={{
                        background:
                          i === 1
                            ? 'linear-gradient(135deg, #f3e6cf 0%, #c89d66 100%)'
                            : 'linear-gradient(135deg, #d8c6a8 0%, #9b7a52 100%)',
                        transform: isLifted
                          ? 'translateY(-16px) scale(1.14) rotate(-45deg)'
                          : 'translateY(0px) scale(1) rotate(-45deg)',
                        boxShadow: isLifted
                          ? '0 16px 26px rgba(0,0,0,0.7), 0 0 0 2.5px rgba(251,191,36,0.95)'
                          : '0 6px 12px rgba(0,0,0,0.45)',
                      }}
                    >
                      <div
                        className="w-4 h-4 rounded-full border-2 border-[#3b2716]/70"
                        style={{ transform: 'rotate(45deg)' }}
                      />
                    </div>

                    {/* Subtle corner flip icon matching live Field slots */}
                    <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-[#2a1c12]/80 border border-[#5a3e26]/70 text-[#dec8a9]/50 flex items-center justify-center">
                      <FlipHorizontal2 className="w-2.5 h-2.5" />
                    </span>

                    {/* Animated cursor dot */}
                    {isTarget && (
                      <div
                        className="pointer-events-none absolute w-4 h-4 rounded-full bg-amber-300/90 border-2 border-[#1a1008] shadow-md transition-all duration-500"
                        style={{
                          transform:
                            phaseTick === 0
                              ? 'translate(34px, 34px) scale(1)'
                              : phaseTick === 1
                                ? 'translate(0px, 2px) scale(0.85)'
                                : phaseTick <= 4
                                  ? 'translate(0px, -16px) scale(0.95)'
                                  : 'translate(34px, 34px) scale(1)',
                        }}
                      />
                    )}
                  </div>
                );
              })}
              <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-amber-200/90">
                {phaseTick >= 2 && phaseTick <= 4
                  ? 'Holding & dragging tile — release over V-Frame to drop!'
                  : 'Press and hold any tile in the Field Tray to drag it'}
              </span>
            </div>
          )}

          {/* STEP 2: CLICK TO ROTATE 90° & CORNER ICON TO FLIP 180° */}
          {stepIdx === 1 && (
            <div className="flex flex-col items-center justify-center gap-3">
              {/* Realistic Field Slot Card with corner Flip icon */}
              <div className="relative w-32 h-32 rounded-xl bg-[#23170e]/85 border border-[#5b3f27] flex items-center justify-center shadow-inner">
                <div className="tile-perspective">
                  <div
                    className="w-16 h-16 transition-transform duration-500"
                    style={{
                      transform: `rotate(${
                        -45 +
                        (phaseTick >= 1 ? 90 : 0) +
                        (phaseTick >= 2 ? 90 : 0)
                      }deg)`,
                    }}
                  >
                    <div
                      className="tile-flipper transition-transform duration-500"
                      style={{
                        transform: `rotateY(${phaseTick >= 3 && phaseTick <= 4 ? 180 : 0}deg)`,
                      }}
                    >
                      {/* Front Face A */}
                      <div className="tile-face tile-face-a rounded-[3px] border-2 border-[#7b5530] bg-gradient-to-br from-[#f6ebd7] to-[#d6b78a] flex items-center justify-center shadow-lg">
                        <div
                          className="flex flex-col items-center"
                          style={{ transform: 'rotate(45deg)' }}
                        >
                          <div className="w-5 h-6 rounded-full bg-[#e8d3b3] border-2 border-[#4d331d]" />
                          <span className="text-[8px] font-bold text-[#3f2916] mt-0.5">
                            SIDE A
                          </span>
                        </div>
                      </div>
                      {/* Back Face B */}
                      <div className="tile-face tile-face-b rounded-[3px] border-2 border-emerald-500/80 bg-gradient-to-br from-emerald-100 to-emerald-400 flex items-center justify-center shadow-lg">
                        <div
                          className="flex flex-col items-center"
                          style={{ transform: 'rotate(45deg)' }}
                        >
                          <Sparkles className="w-4 h-4 text-emerald-950" />
                          <span className="text-[8px] font-bold text-emerald-950 mt-0.5">
                            SIDE B
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Circular Corner Flip Icon Badge (bottom-right of slot) */}
                <span
                  className={[
                    'absolute bottom-2 right-2 w-7 h-7 rounded-full border flex items-center justify-center transition-all duration-200',
                    phaseTick === 3
                      ? 'bg-amber-500 border-amber-200 text-[#1a1008] scale-115 shadow-[0_0_16px_rgba(245,158,11,0.85)]'
                      : 'bg-[#2a1c12] border-[#5a3e26] text-[#dec8a9]',
                  ].join(' ')}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                </span>

                {/* Animated Cursor demonstrating Click-Tile (Rotate) -> Click-Corner-Icon (Flip) */}
                <div
                  className="pointer-events-none absolute w-4 h-4 rounded-full bg-amber-300/95 border-2 border-[#1a1008] shadow-md transition-all duration-500"
                  style={{
                    transform:
                      phaseTick === 0
                        ? 'translate(-4px, -4px) scale(1)'
                        : phaseTick === 1 || phaseTick === 2
                          ? 'translate(0px, 0px) scale(0.82)'
                          : phaseTick === 3
                            ? 'translate(42px, 42px) scale(0.82)'
                            : phaseTick === 4
                              ? 'translate(42px, 42px) scale(1)'
                              : 'translate(-4px, -4px) scale(1)',
                  }}
                />
              </div>

              {/* Compact Keyboard Shortcut Pills */}
              <div className="flex items-center gap-3 text-[11px] text-[#d6c2a5]">
                <span
                  className={[
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded border transition-colors',
                    phaseTick === 1 || phaseTick === 2
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                      : 'bg-[#1a110a] border-[#3d291a]',
                  ].join(' ')}
                >
                  Click tile or <kbd className="font-semibold text-amber-200">R</kbd>: Rotate 90°
                </span>
                <span
                  className={[
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded border transition-colors',
                    phaseTick === 3 || phaseTick === 4
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                      : 'bg-[#1a110a] border-[#3d291a]',
                  ].join(' ')}
                >
                  Corner icon or <kbd className="font-semibold text-amber-200">F</kbd>: Flip 180°
                </span>
              </div>

              <span className="text-[11px] font-medium text-amber-200/90">
                {phaseTick === 1 || phaseTick === 2
                  ? 'Clicking the tile rotates it 90° clockwise…'
                  : phaseTick >= 3 && phaseTick <= 4
                    ? 'Clicking the corner icon flips 180° to Side B!'
                    : 'Click a tile to rotate 90°, or tap its corner icon to flip'}
              </span>
            </div>
          )}

          {/* STEP 3: FLIP ALL FIELD TILES */}
          {stepIdx === 2 && (
            <div className="flex flex-col items-center gap-4">
              <div
                className={[
                  'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-b from-amber-500 to-amber-600 text-[#1b1108] font-semibold text-xs transition-all duration-200',
                  phaseTick === 1
                    ? 'scale-105 ring-2 ring-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.75)]'
                    : 'shadow-md',
                ].join(' ')}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>Flip All Field Tiles</span>
              </div>

              <div className="grid grid-cols-4 gap-5">
                {[0, 1, 2, 3].map((i) => {
                  const flipped = phaseTick >= 2 && phaseTick <= 4;
                  return (
                    <div key={i} className="tile-perspective">
                      <div
                        className="w-10 h-10"
                        style={{ transform: 'rotate(-45deg)' }}
                      >
                        <div
                          className="tile-flipper"
                          style={{
                            transform: `rotateY(${flipped ? 180 : 0}deg)`,
                            transition: `transform 420ms cubic-bezier(0.34,1.22,0.64,1) ${i * 75}ms`,
                          }}
                        >
                          <div className="tile-face tile-face-a rounded-[2px] border border-[#7c5631] bg-gradient-to-br from-[#f6ebd7] to-[#cfa976]" />
                          <div className="tile-face tile-face-b rounded-[2px] border border-emerald-400/80 bg-gradient-to-br from-emerald-200 to-emerald-500" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <span className="text-[11px] font-medium text-amber-200/90">
                {phaseTick >= 2 && phaseTick <= 4
                  ? 'All remaining tray tiles flip in a staggered wave!'
                  : 'Flip every tile in the tray with one click'}
              </span>
            </div>
          )}

          {/* STEP 4: USE A HINT */}
          {stepIdx === 3 && (
            <div className="flex flex-col items-center gap-4">
              <div
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2e2212] border border-amber-400/55 text-amber-200 font-medium text-xs transition-all duration-200',
                  phaseTick === 1
                    ? 'scale-110 bg-amber-500/25 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.6)]'
                    : '',
                ].join(' ')}
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                <span>Hint (H)</span>
              </div>

              <div className="flex items-center gap-5">
                {[0, 1, 2].map((i) => {
                  const isHinted = i === 2 && phaseTick >= 2;
                  return (
                    <div
                      key={i}
                      className={[
                        'relative w-20 h-20 rounded-xl border flex items-center justify-center transition-all duration-300',
                        isHinted
                          ? 'bg-amber-950/55 border-amber-400/90 hint-slot-glow'
                          : 'bg-[#1c120b]/80 border-[#3d291a]',
                      ].join(' ')}
                    >
                      {isHinted && (
                        <span className="absolute -top-2 -right-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-[#1a1008] text-[9px] font-bold uppercase shadow">
                          <Sparkles className="w-2.5 h-2.5" />
                          Hint
                        </span>
                      )}
                      <div
                        className="w-9 h-9 rounded-[2px] border border-[#7c5631] bg-gradient-to-br from-[#f6ebd7] to-[#cfa976]"
                        style={{ transform: 'rotate(-45deg)' }}
                      />
                    </div>
                  );
                })}
              </div>
              <span className="text-[11px] font-medium text-amber-200/90">
                {phaseTick >= 2
                  ? 'A playable face-up tile lights up without spoiling where it goes!'
                  : 'Press Hint (or H) whenever you get stuck'}
              </span>
            </div>
          )}

          {/* STEP 5: GRAVITY DROP INTO V-FRAME */}
          {stepIdx === 4 && (
            <div className="relative w-full h-full flex items-center justify-center">
              <svg
                width="260"
                height="200"
                viewBox="0 0 260 200"
                className="block"
              >
                {/* Walnut V-Frame Left & Right Rails */}
                <polyline
                  points="36,72 130,166 224,72"
                  fill="none"
                  stroke="#6b4426"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points="36,72 130,166 224,72"
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="1.5"
                  strokeOpacity="0.65"
                />

                {/* Anchored Starter Tile at Bottom V-Apex (center 130, 140; h=26) */}
                <polygon
                  points="130,114 156,140 130,166 104,140"
                  fill="#efe0c6"
                  stroke="#5e3e22"
                  strokeWidth="1.5"
                />

                {/* Glowing Target Open V-Pocket on Left Rail (center 104, 114) */}
                <polygon
                  points="104,88 130,114 104,140 78,114"
                  fill={
                    phaseTick < 4
                      ? 'rgba(245, 158, 11, 0.25)'
                      : 'rgba(245, 158, 11, 0)'
                  }
                  stroke={
                    phaseTick < 4
                      ? 'rgba(251, 191, 36, 0.9)'
                      : 'transparent'
                  }
                  strokeWidth="2"
                />

                {/* Dashed Gravity + 45° Slide Trajectory */}
                {phaseTick <= 3 && (
                  <path
                    d="M 68 32 L 68 78 L 104 114"
                    fill="none"
                    stroke="rgba(253, 224, 71, 0.65)"
                    strokeWidth="1.8"
                    strokeDasharray="4 4"
                  />
                )}

                {/* Animated Dropping & Sliding Diamond Tile */}
                <g
                  style={{
                    transform:
                      phaseTick === 0
                        ? 'translate(68px, 32px)'
                        : phaseTick === 1
                          ? 'translate(68px, 78px)'
                          : phaseTick >= 2
                            ? 'translate(104px, 114px)'
                            : 'translate(68px, 32px)',
                    transition:
                      phaseTick === 0
                        ? 'none'
                        : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <polygon
                    points="0,-26 26,0 0,26 -26,0"
                    fill={phaseTick >= 3 ? '#f5ead6' : '#fde68a'}
                    stroke={phaseTick >= 3 ? '#5e3e22' : '#d97706'}
                    strokeWidth="2"
                  />
                </g>
              </svg>

              <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-amber-200/90">
                {phaseTick === 0
                  ? 'Release above the V-Frame mouth…'
                  : phaseTick === 1
                    ? 'Gravity drops the tile onto the 45° rail…'
                    : 'Slides downhill at 45° and locks into the pocket!'}
              </span>
            </div>
          )}
        </div>

        {/* Step Description & Tip */}
        <div className="space-y-1.5 min-h-[76px]">
          <h2 className="font-display text-base font-bold text-amber-100">
            {currentStep.title}
          </h2>
          <p className="text-xs text-[#e3d1b7] leading-relaxed">
            {currentStep.description}
          </p>
          <p className="text-[11px] text-amber-300/85 leading-relaxed">
            Tip: {currentStep.tip}
          </p>
        </div>

        {/* Playback Controls & Close */}
        <div className="pt-3 border-t border-[#3a2718] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(
                  (prev) => (prev - 1 + HELP_STEPS.length) % HELP_STEPS.length
                );
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2c1d12] hover:bg-[#3d291a] border border-[#4c3320] text-xs text-[#e5d2b7] transition cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2c1d12] hover:bg-[#3d291a] border border-[#4c3320] text-xs text-amber-200 transition cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Play
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx((prev) => (prev + 1) % HELP_STEPS.length);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2c1d12] hover:bg-[#3d291a] border border-[#4c3320] text-xs text-[#e5d2b7] transition cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-[#1a1008] font-semibold text-xs shadow transition cursor-pointer"
          >
            Got It — Let&apos;s Play
          </button>
        </div>
      </div>
    </dialog>
  );
};

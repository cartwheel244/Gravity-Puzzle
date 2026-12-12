import React, { useEffect, useRef } from 'react';
import type { OutcomeDefinition, OutcomeId } from '../types/puzzle';
import { Sparkles, Lock, X, RotateCcw } from 'lucide-react';

export interface DiscoveredDialogProps {
  isOpen: boolean;
  puzzleName: string;
  outcomes: readonly OutcomeDefinition[];
  discoveredIds: ReadonlySet<OutcomeId>;
  onClose: () => void;
  onResetDiscovered: () => void;
}

export const DiscoveredDialog: React.FC<DiscoveredDialogProps> = ({
  isOpen,
  puzzleName,
  outcomes,
  discoveredIds,
  onClose,
  onResetDiscovered,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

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

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="discovered-outcomes-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="m-auto w-[92vw] max-w-md rounded-2xl bg-[#21160e] text-[#f3e7d3] border border-[#543a24] p-0 shadow-2xl"
    >
      <div className="p-5">
        <div className="flex items-center justify-between border-b border-[#3a2718] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <h1
              id="discovered-outcomes-title"
              className="font-display text-lg font-bold text-amber-100"
            >
              {puzzleName} Archive ({discoveredIds.size} / 4)
            </h1>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close archive dialog"
            className="p-1.5 rounded-lg text-[#bfa586] hover:text-amber-100 hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#cbb597] mt-3 leading-relaxed">
          This puzzle conceals four distinct coherent scenes within its 25
          double-sided tiles. Undiscovered scenes remain veiled until you
          complete them.
        </p>

        <div className="mt-4 space-y-2.5">
          {outcomes.map((outcome, idx) => {
            const unlocked = discoveredIds.has(outcome.id);
            return (
              <div
                key={outcome.id}
                className={[
                  'p-3 rounded-xl border transition',
                  unlocked
                    ? 'bg-[#2b1c11] border-amber-500/45'
                    : 'bg-[#170f09]/70 border-[#332215]',
                ].join(' ')}
              >
                {unlocked ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-amber-100">
                        {outcome.title}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full">
                        Unveiled
                      </span>
                    </div>
                    <p className="text-xs text-[#d6c2a5] mt-1">
                      {outcome.subtitle}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 text-[#8d7459]">
                    <Lock className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#ad9375]">
                        Secret Outcome #{idx + 1} — Undiscovered
                      </div>
                      <div className="text-[11px] text-[#7c654c]">
                        Complete a new branch in the puzzle to unveil this scene.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-[#3a2718] flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={discoveredIds.size === 0}
            onClick={onResetDiscovered}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/45 hover:bg-red-900/60 border border-red-500/35 text-xs font-medium text-red-200 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to 0 / 4
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#332215] hover:bg-[#462f1d] border border-[#573b25] text-xs font-medium text-amber-100 transition cursor-pointer"
          >
            Back to Workbench
          </button>
        </div>
      </div>
    </dialog>
  );
};

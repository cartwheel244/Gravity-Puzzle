import React, { useEffect, useRef } from 'react';
import { Eye, X } from 'lucide-react';

export interface FrontReferenceDialogProps {
  isOpen: boolean;
  puzzleName: string;
  frontImageUrl: string | null;
  onClose: () => void;
}

export const FrontReferenceDialog: React.FC<FrontReferenceDialogProps> = ({
  isOpen,
  puzzleName,
  frontImageUrl,
  onClose,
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
      aria-labelledby="front-reference-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="m-auto w-[92vw] max-w-xl rounded-2xl bg-[#21160e] text-[#f3e7d3] border border-[#543a24] p-0 shadow-2xl"
    >
      <div className="p-5">
        <div className="flex items-center justify-between border-b border-[#3a2718] pb-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-300" />
            <div>
              <h1
                id="front-reference-title"
                className="font-display text-lg font-bold text-amber-100 leading-tight"
              >
                Front Reference Image
              </h1>
              <p className="text-[11px] text-[#b49b7d]">{puzzleName}</p>
            </div>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close reference image dialog"
            className="p-1.5 rounded-lg text-[#bfa586] hover:text-amber-100 hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Square bounding arena sized so a -45° rotated square (diagonal = side * √2) fits 100% with margin */}
        <div className="mt-4 flex items-center justify-center rounded-xl bg-[#150e09] border border-[#3a2718] p-4">
          {frontImageUrl ? (
            <div
              className="relative flex items-center justify-center aspect-square"
              style={{ width: 'min(78vw, 460px, 60vh)' }}
            >
              <img
                src={frontImageUrl}
                alt={`${puzzleName} front reference image at V-frame angle`}
                className="aspect-square rounded-[4px] border border-[#5a3e27] shadow-2xl object-cover"
                style={{
                  width: '68%',
                  height: '68%',
                  transform: 'rotate(-45deg)',
                }}
              />
            </div>
          ) : (
            <p className="text-xs text-[#a58b6d] py-16">
              Reference image unavailable.
            </p>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-[#3a2718] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#332215] hover:bg-[#462f1d] border border-[#573b25] text-xs font-medium text-amber-100 transition cursor-pointer"
          >
            Back to Puzzle
          </button>
        </div>
      </div>
    </dialog>
  );
};

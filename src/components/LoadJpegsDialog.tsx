import React, { useEffect, useRef, useState } from 'react';
import { Upload, RefreshCw, X, ArrowLeftRight } from 'lucide-react';

export interface LoadJpegsDialogProps {
  isOpen: boolean;
  usingFallback: boolean;
  isCustomLoaded: boolean;
  onClose: () => void;
  onLoadPair: (frontFile: File, backFile: File) => Promise<void>;
  onRestoreDefault: () => Promise<void>;
}

export const LoadJpegsDialog: React.FC<LoadJpegsDialogProps> = ({
  isOpen,
  usingFallback,
  isCustomLoaded,
  onClose,
  onLoadPair,
  onRestoreDefault,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers without native dialog closedBy support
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

  const handleBatchSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg(null);

    if (files.length >= 2) {
      const frontMatch = files.find((f) => /front|side[_-]?a/i.test(f.name));
      const backMatch = files.find((f) => /back|side[_-]?b/i.test(f.name));
      if (frontMatch && backMatch && frontMatch !== backMatch) {
        setFrontFile(frontMatch);
        setBackFile(backMatch);
      } else {
        setFrontFile(files[0]);
        setBackFile(files[1]);
      }
    } else if (files.length === 1) {
      const f = files[0];
      if (/back|side[_-]?b/i.test(f.name)) {
        setBackFile(f);
      } else {
        setFrontFile(f);
      }
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontFile || !backFile) {
      setErrorMsg('Please select both the Front (Side A) and Back (Side B) 5×5 square images.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await onLoadPair(frontFile, backFile);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to slice selected images.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await onRestoreDefault();
      setFrontFile(null);
      setBackFile(null);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="load-jpegs-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="m-auto w-[92vw] max-w-lg rounded-2xl bg-[#21160e] text-[#f3e7d3] border border-[#543a24] p-0 shadow-2xl"
    >
      <div className="p-5">
        <div className="flex items-center justify-between border-b border-[#3a2718] pb-3">
          <h1
            id="load-jpegs-title"
            className="font-display text-lg font-bold text-amber-100"
          >
            Load New Puzzle
          </h1>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#bfa586] hover:text-amber-100 hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#cbb597] mt-3 leading-relaxed">
          Select two <code className="text-amber-200">1:1</code> square{' '}
          <code className="text-amber-200">5×5</code> sheet images:{' '}
          <strong>Front (Side A)</strong> and{' '}
          <strong>Back (Side B, mirrored column index 6 − c)</strong>.
          {usingFallback
            ? ' Currently running with the procedural botanical woodblock fallback.'
            : isCustomLoaded
              ? ' Currently running with custom uploaded sheets.'
              : ' Currently running with the built-in Woodland Hollow engravings.'}
        </p>

        <form onSubmit={handleApply} className="mt-4 space-y-3">
          {/* Quick 2-file picker */}
          <label className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-xl border border-dashed border-amber-500/45 bg-[#19100a] hover:bg-[#271a10] transition cursor-pointer text-center">
            <Upload className="w-5 h-5 text-amber-300" />
            <span className="text-xs font-medium text-amber-100">
              Select Both Images Together (Front &amp; Back)
            </span>
            <span className="text-[11px] text-[#9d8366]">
              Auto-detects &ldquo;front&rdquo; and &ldquo;back&rdquo; filenames
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleBatchSelect}
              className="sr-only"
            />
          </label>

          {/* Individual Front / Back pickers + Swap */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-center">
            <label className="block p-2.5 rounded-lg bg-[#18100a] border border-[#3a2819] hover:border-[#5b3f28] cursor-pointer">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
                Side A (Front Sheet)
              </span>
              <span className="block text-xs text-[#e5d2b7] truncate mt-1">
                {frontFile ? frontFile.name : 'Choose front image…'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setFrontFile(f);
                }}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setFrontFile(backFile);
                setBackFile(frontFile);
              }}
              title="Swap Front & Back files"
              aria-label="Swap Front and Back image files"
              className="mx-auto p-2 rounded-lg bg-[#2c1d12] hover:bg-[#3e2919] border border-[#4a3220] text-[#d9c2a3] hover:text-amber-200 transition cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            <label className="block p-2.5 rounded-lg bg-[#18100a] border border-[#3a2819] hover:border-[#5b3f28] cursor-pointer">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
                Side B (Back Sheet)
              </span>
              <span className="block text-xs text-[#e5d2b7] truncate mt-1">
                {backFile ? backFile.name : 'Choose back image…'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setBackFile(f);
                }}
                className="sr-only"
              />
            </label>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-300 bg-red-950/50 border border-red-500/40 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#3a2718]">
            <button
              type="button"
              disabled={loading}
              onClick={handleRestore}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2d1e13] hover:bg-[#3d291a] border border-[#4d3422] text-xs text-[#dfd0b8] transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Restore Default Assets
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg bg-transparent hover:bg-white/5 text-xs text-[#cbb495] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !frontFile || !backFile}
                className="px-4 py-1.5 rounded-lg bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-[#1a1008] font-semibold text-xs shadow transition cursor-pointer disabled:opacity-45"
              >
                {loading ? 'Slicing 25 Tiles…' : 'Slice & Start Puzzle'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
};

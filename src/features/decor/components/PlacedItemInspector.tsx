import {
  ArchiveRestore,
  Move,
  RotateCcw,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  TABLE_FINISH_PRESETS,
  getDecorById,
  getDecorRotationDeg,
  getTableFinishPreset,
  isSeatingDecorId,
} from '../engine';
import type {
  BuildRotationMode,
  PlacedGridDecor,
  TableFinishId,
} from '../types/decor.types';
import { CATEGORY_COLOR, CATEGORY_LABEL } from './decorUiMeta';

export interface PlacedItemInspectorProps {
  entry: PlacedGridDecor;
  isMoving: boolean;
  buildRotationMode: BuildRotationMode;
  onClose: () => void;
  onToggleMove: () => void;
  onRotateStep: (deltaDeg: number) => void;
  onSetRotationDeg: (deg: number) => void;
  onSetFinish: (finishId: TableFinishId) => void;
  onStash: () => void;
  isGuestSeated: boolean;
  isDirtyTable: boolean;
  tabletopDecorName: string | null;
}

export function PlacedItemInspector({
  entry,
  isMoving,
  buildRotationMode,
  onClose,
  onToggleMove,
  onRotateStep,
  onSetRotationDeg,
  onSetFinish,
  onStash,
  isGuestSeated,
  isDirtyTable,
  tabletopDecorName,
}: PlacedItemInspectorProps) {
  const item = getDecorById(entry.decorId);
  if (!item) return null;

  const isSeating = isSeatingDecorId(entry.decorId);
  const activeFinish = getTableFinishPreset(entry.finishId);
  const displayDeg =
    ((Math.round(getDecorRotationDeg(entry.rotation, entry.rotationDeg)) % 360) +
      360) %
    360;

  return (
    <aside
      aria-label={`${item.name} Inspector`}
      className="ac-panel pointer-events-auto fixed bottom-[210px] left-3 z-30 flex w-[272px] flex-col gap-2.5 p-3.5 text-[#4A3525] sm:left-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525]/50 bg-[#FFF1B8] text-xl shadow-[0_2px_0_rgba(74,53,37,0.18)]">
            <span aria-hidden="true">{item.emoji}</span>
          </div>
          <div className="min-w-0">
            <h3 className="font-display truncate text-sm font-bold leading-tight text-[#4A3525]">
              {item.name}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <span
                className={`rounded-full border border-[#4A3525]/35 px-2 py-0.2 text-[9px] font-extrabold uppercase ${CATEGORY_COLOR[item.category]}`}
              >
                {CATEGORY_LABEL[item.category]}
              </span>
              <span className="rounded-full border border-[#4A3525]/30 bg-[#F8EFE0] px-1.5 py-0.2 text-[9px] font-extrabold text-[#7D6452] tabular-nums">
                {displayDeg}°
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="flex h-6.5 w-6.5 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525]/60 bg-[#FFFDF7] text-[#4A3525] hover:bg-[#FFF1B8]"
        >
          <X className="h-3.5 w-3.5 stroke-[2.75]" />
        </button>
      </div>

      {/* Live Seating Status & Tabletop Decor */}
      {isSeating && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
              isGuestSeated
                ? 'border-[#C96778]/60 bg-[#FCE4E8] text-[#7D2B3A]'
                : isDirtyTable
                  ? 'border-[#B88424]/60 bg-[#FFF1B8] text-[#5C3D12]'
                  : 'border-[#4A8054]/50 bg-[#DCF0E0] text-[#245130]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isGuestSeated
                  ? 'bg-[#C96778]'
                  : isDirtyTable
                    ? 'bg-[#D99B30]'
                    : 'bg-[#4E9A5F]'
              }`}
            />
            {isGuestSeated
              ? 'Guest seated'
              : isDirtyTable
                ? 'Dirty mug'
                : 'Ready for guests'}
          </span>

          {tabletopDecorName && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525]/30 bg-[#FBE4D8] px-2 py-0.5 text-[10px] font-extrabold text-[#7D3A22]">
              <Sparkles className="h-2.5 w-2.5" />
              <span className="max-w-[140px] truncate">
                On table: {tabletopDecorName}
              </span>
            </span>
          )}
        </div>
      )}

      {/* Dual-tone Wood / Accent Finish Swatches */}
      {isSeating && (
        <div className="rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFDF7]/90 px-2.5 py-2">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-[#6E5440]">
            <span>Finish</span>
            <span className="text-[#4A3525]">{activeFinish.name}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-1.5">
            {TABLE_FINISH_PRESETS.map((preset) => {
              const active = preset.id === activeFinish.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.name}
                  aria-label={`Set finish to ${preset.name}`}
                  aria-pressed={active}
                  onClick={() => onSetFinish(preset.id)}
                  style={{
                    background: `linear-gradient(135deg, ${preset.woodHex} 50%, ${preset.accentHex} 50%)`,
                  }}
                  className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-105 ${
                    active
                      ? 'scale-110 border-[#4A3525] ring-2 ring-[#F6C453]'
                      : 'border-[#4A3525]/45'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Move & Rotate Controls */}
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onToggleMove}
          className={`ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-[#4A3525] ${
            isMoving ? 'bg-[#F6C453]' : 'bg-[#FFF1B8] hover:bg-[#FFE693]'
          }`}
        >
          <Move className="h-3.5 w-3.5" />
          <span>{isMoving ? 'Placing… (Esc)' : 'Move'}</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onRotateStep(-45)}
            className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1 bg-[#FFFDF7] px-2.5 py-1.5 text-[11px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>-45°</span>
          </button>
          <button
            type="button"
            onClick={() => onRotateStep(45)}
            className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1 bg-[#FFFDF7] px-2.5 py-1.5 text-[11px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>+45°</span>
          </button>
        </div>

        {buildRotationMode === 'free' && (
          <div className="flex items-center gap-2 rounded-xl border-2 border-[#4A3525]/25 bg-[#FFFDF7]/90 px-2.5 py-1.5">
            <span className="text-[10px] font-extrabold text-[#6E5440]">
              Angle
            </span>
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={displayDeg}
              aria-label="Placed item rotation angle"
              onChange={(e) => onSetRotationDeg(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full border border-[#4A3525]/40 bg-[#FFF1B8] accent-[#F6C453]"
            />
            <span className="min-w-[2.5rem] text-right text-[10px] font-extrabold text-[#4A3525] tabular-nums">
              {displayDeg}°
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onStash}
          title={
            isGuestSeated
              ? 'Guest seated — finish serving before stashing this table'
              : 'Stash item back into your inventory'
          }
          className={`ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-extrabold ${
            isGuestSeated
              ? 'bg-[#EFE5D8] text-[#7D6452] opacity-80'
              : 'bg-[#FCE4DF] text-[#8E2A1B] hover:bg-[#F9D0C7]'
          }`}
        >
          <ArchiveRestore className="h-3.5 w-3.5" />
          <span>Stash to Inventory</span>
        </button>
      </div>
    </aside>
  );
}

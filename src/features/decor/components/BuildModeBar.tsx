import { useState } from 'react';
import { Check, Eraser, Grid3x3, Hammer, RotateCw, Store, Trash2 } from 'lucide-react';
import { getDecorById } from '../engine';
import { getCafePlotExpansionCost, getCafePlotSpec } from '@/features/world3d/engine';
import { playOrderDelight, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type { BuildRotationMode, DecorItemId } from '../types/decor.types';
import { CATEGORY_COLOR, CATEGORY_LABEL } from './decorUiMeta';

export interface BuildModeBarProps {
  selectedDecorId: DecorItemId | null;
  buildRotationDeg: number;
  buildRotationMode: BuildRotationMode;
  onToggleRotationMode: () => void;
  onChangeRotationDeg: (deg: number) => void;
  onRotate: (direction?: 1 | -1) => void;
  onSelectDecor: (decorId: DecorItemId | null) => void;
  onExitBuildMode: () => void;
  onOpenShop: () => void;
}

export function BuildModeBar({
  selectedDecorId,
  buildRotationDeg,
  buildRotationMode,
  onToggleRotationMode,
  onChangeRotationDeg,
  onRotate,
  onSelectDecor,
  onExitBuildMode,
  onOpenShop,
}: BuildModeBarProps) {
  const beans = useSteepStore((s) => s.beans);
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const cafePlotTier = useSteepStore((s) => s.cafePlotTier);
  const expandCafePlot = useSteepStore((s) => s.expandCafePlot);
  const clearGridDecor = useSteepStore((s) => s.clearGridDecor);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  const [plotNotice, setPlotNotice] = useState<string | null>(null);

  const plotSpec = getCafePlotSpec(cafePlotTier);
  const nextPlotSpec = getCafePlotSpec(cafePlotTier + 1);
  const nextPlotCost = getCafePlotExpansionCost(cafePlotTier + 1);

  const placedCountByItem = new Map<DecorItemId, number>();
  for (const entry of placedGridDecor) {
    placedCountByItem.set(
      entry.decorId,
      (placedCountByItem.get(entry.decorId) ?? 0) + 1
    );
  }
  let placedAnchorCount = 0;
  for (const decorId of Object.values(placedDecor)) {
    if (!decorId) continue;
    placedAnchorCount += 1;
    placedCountByItem.set(
      decorId,
      (placedCountByItem.get(decorId) ?? 0) + 1
    );
  }
  const totalPlacedCount = placedGridDecor.length + placedAnchorCount;

  const ownedItems = ownedDecorIds
    .map((id) => getDecorById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const selectedItem = selectedDecorId ? getDecorById(selectedDecorId) : null;
  const displayDeg = ((Math.round(buildRotationDeg) % 360) + 360) % 360;

  const handleExpandPlot = () => {
    const res = expandCafePlot();
    if (res.ok) {
      playOrderDelight(soundEnabled);
      setPlotNotice(`Expanded to ${res.gridLabel} Plot (${res.tableCount} Tables)!`);
    } else {
      playTapSound(soundEnabled);
      setPlotNotice(res.reason ?? `Need ${res.cost} Beans to expand plot.`);
    }
    window.setTimeout(() => {
      setPlotNotice(null);
    }, 2600);
  };

  const helperText = !selectedItem
    ? 'Remove Mode — Click any placed decor on the terrace or glowing anchor to remove it.'
    : selectedItem.category === 'hanging'
      ? `Hanging ${selectedItem.name} — Click any glowing overhead hook above the café!`
      : selectedItem.category === 'tabletop'
        ? `Placing ${selectedItem.name} — Click any glowing table/counter spot or green grid tile!`
        : buildRotationMode === 'free'
          ? `Placing ${selectedItem.emoji} ${selectedItem.name} (${selectedItem.gridSize.cols}×${selectedItem.gridSize.rows} tiles) — Hold [R] or Shift+Scroll to spin · [F] Snap 45°`
          : `Placing ${selectedItem.emoji} ${selectedItem.name} (${selectedItem.gridSize.cols}×${selectedItem.gridSize.rows} tiles) — Click any green tile · [R] Rotate 45° · [F] Free`;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 p-3 sm:p-4">
      {plotNotice && (
        <div className="pointer-events-none rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-3.5 py-1 text-xs font-extrabold text-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.22)]">
          {plotNotice}
        </div>
      )}

      <div className="pointer-events-auto flex items-center gap-2 rounded-full border-[2.5px] border-[#4A3525] bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] shadow-[0_4px_0_rgba(74,53,37,0.3)]">
        <Hammer className="h-4 w-4 text-[#F6C453]" />
        <span>{helperText}</span>
      </div>

      <div className="ac-panel pattern-cafe-beans pointer-events-auto flex w-full max-w-4xl flex-col gap-2.5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-bold text-[#4A3525]">
              Hotel Terrace Build Mode
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525]/35 bg-[#E1F2E4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#245130]">
              <Grid3x3 className="h-3 w-3" />
              {plotSpec.label} Plot · {plotSpec.tableCount} Tables
            </span>
            <button
              type="button"
              disabled={beans < nextPlotCost}
              onClick={handleExpandPlot}
              className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525] hover:bg-[#FFE693] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>
                + Expand Plot ({nextPlotSpec.label} · {nextPlotCost} Beans)
              </span>
            </button>
            <span className="rounded-full border-2 border-[#4A3525]/35 bg-[#F8EFE0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#7D6452]">
              {ownedItems.length} owned · {totalPlacedCount} placed
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onToggleRotationMode();
              }}
              className={`ac-pill-btn flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-[#4A3525] ${
                buildRotationMode === 'free' ? 'bg-[#F6C453]' : 'bg-[#FFFDF7]'
              }`}
            >
              <span>
                {buildRotationMode === 'free'
                  ? 'Free Angle [F]'
                  : '45° Snap [F]'}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                playTapSound(soundEnabled);
                onRotate(e.shiftKey ? -1 : 1);
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Rotate [R] · {displayDeg}°</span>
            </button>

            <button
              type="button"
              disabled={placedGridDecor.length === 0}
              onClick={() => {
                playTapSound(soundEnabled);
                clearGridDecor();
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FCE4DF] px-3 py-1.5 text-xs font-extrabold text-[#8E2A1B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Grid</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onOpenShop();
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-3.5 py-1.5 text-xs font-extrabold text-[#4A3525]"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Decor Shop</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onExitBuildMode();
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-4 py-1.5 text-xs font-extrabold text-[#FFFBF0]"
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
              <span>Done</span>
            </button>
          </div>
        </div>

        {buildRotationMode === 'free' && (
          <div className="flex items-center gap-3 rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFFDF7]/90 px-3 py-1.5">
            <span className="text-[11px] font-extrabold text-[#4A3525]">
              Angle
            </span>
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={displayDeg}
              aria-label="Free rotation angle"
              onChange={(e) => onChangeRotationDeg(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer appearance-none rounded-full border border-[#4A3525]/40 bg-[#FFF1B8] accent-[#F6C453]"
            />
            <span className="min-w-[3.25rem] rounded-full border-2 border-[#4A3525]/35 bg-[#FFF1B8] px-2 py-0.5 text-center text-[11px] font-extrabold text-[#4A3525] tabular-nums">
              {displayDeg}°
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onSelectDecor(null);
            }}
            className={`ac-card flex shrink-0 cursor-pointer flex-col items-center justify-center px-3.5 py-2 text-center transition-transform hover:-translate-y-0.5 ${
              selectedDecorId === null
                ? 'bg-[#C96778] text-[#FFFBF0]'
                : 'bg-[#FFFDF7] text-[#4A3525]'
            }`}
          >
            <Eraser className="h-4.5 w-4.5" />
            <span className="mt-1 text-[11px] font-extrabold">Remove</span>
            <span className="text-[9px] opacity-85">Click Item</span>
          </button>

          {ownedItems.map((item) => {
            const isSelected = selectedDecorId === item.id;
            const placedCount = placedCountByItem.get(item.id) ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onSelectDecor(item.id);
                }}
                className={`ac-card relative flex shrink-0 cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left transition-transform hover:-translate-y-0.5 ${
                  isSelected
                    ? 'bg-[#FFF1B8] ring-2 ring-[#F6C453]'
                    : 'bg-[#FFFDF7]'
                }`}
              >
                <span className="text-xl" aria-hidden="true">
                  {item.emoji}
                </span>
                <div>
                  <div className="text-xs font-extrabold text-[#4A3525]">
                    {item.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    <span
                      className={`rounded-full border border-[#4A3525]/35 px-1.5 py-0.2 text-[9px] font-extrabold ${CATEGORY_COLOR[item.category]}`}
                    >
                      {CATEGORY_LABEL[item.category]}
                    </span>
                    {placedCount > 0 && (
                      <span className="rounded-full bg-[#6FB07B] px-1.5 py-0.2 text-[9px] font-extrabold text-[#FFFBF0]">
                        {placedCount > 1 ? `×${placedCount}` : 'Placed'}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Hammer,
  MousePointer2,
  RotateCw,
  Store,
  Trash2,
} from 'lucide-react';
import {
  MAX_CUSTOMER_SEATS,
  SEATING_CATALOG,
  getDecorById,
  getPlacedSeatingEntries,
  isSeatingDecorId,
} from '../engine';
import { playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type {
  BuildRotationMode,
  BuildToolMode,
  DecorItemId,
  SeatingDecorItemId,
  TableFinishId,
} from '../types/decor.types';
import { CATEGORY_COLOR, CATEGORY_LABEL } from './decorUiMeta';
import { PlacedItemInspector } from './PlacedItemInspector';

export interface BuildModeBarProps {
  selectedDecorId: DecorItemId | null;
  buildToolMode: BuildToolMode;
  selectedPlacedId: string | null;
  movingPlacedId: string | null;
  buildRotationDeg: number;
  buildRotationMode: BuildRotationMode;
  onChangeToolMode: (mode: BuildToolMode) => void;
  onSelectPlacedId: (id: string | null) => void;
  onToggleMoveSelected: () => void;
  onRotateSelectedStep: (deltaDeg: number) => void;
  onSetSelectedRotationDeg: (deg: number) => void;
  onSetSelectedFinish: (finishId: TableFinishId) => void;
  onStashSelected: () => void;
  onToggleRotationMode: () => void;
  onChangeRotationDeg: (deg: number) => void;
  onRotate: (direction?: 1 | -1) => void;
  onSelectDecor: (decorId: DecorItemId | null) => void;
  onExitBuildMode: () => void;
  onOpenShop: () => void;
  onClearGridWithToast?: () => void;
}

export function BuildModeBar({
  selectedDecorId,
  buildToolMode,
  selectedPlacedId,
  movingPlacedId,
  buildRotationDeg,
  buildRotationMode,
  onChangeToolMode,
  onSelectPlacedId,
  onToggleMoveSelected,
  onRotateSelectedStep,
  onSetSelectedRotationDeg,
  onSetSelectedFinish,
  onStashSelected,
  onToggleRotationMode,
  onChangeRotationDeg,
  onRotate,
  onSelectDecor,
  onExitBuildMode,
  onOpenShop,
  onClearGridWithToast,
}: BuildModeBarProps) {
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const ownedSeatingCounts = useSteepStore((s) => s.ownedSeatingCounts);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const cafeGuests = useSteepStore((s) => s.cafeFlow.guests);
  const dirtyTables = useSteepStore((s) => s.kitchen.dirtyTables);
  const clearGridDecor = useSteepStore((s) => s.clearGridDecor);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  const [barNotice, setBarNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = (msg: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setBarNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setBarNotice((curr) => (curr === msg ? null : curr));
      noticeTimerRef.current = null;
    }, 2800);
  };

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
  const placedSeatingCount = getPlacedSeatingEntries(placedGridDecor).length;
  const totalActiveSeats = 1 + placedSeatingCount;

  const ownedSeatingItems = SEATING_CATALOG.filter(
    (item) => (ownedSeatingCounts[item.id as SeatingDecorItemId] ?? 0) > 0
  );

  const seenRegularIds = new Set<DecorItemId>();
  const ownedRegularItems = ownedDecorIds
    .filter((id) => {
      if (isSeatingDecorId(id) || seenRegularIds.has(id)) return false;
      seenRegularIds.add(id);
      return true;
    })
    .map((id) => getDecorById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const selectedPlacedEntry = selectedPlacedId
    ? (placedGridDecor.find((e) => e.id === selectedPlacedId) ?? null)
    : null;

  const selectedPlacedItem = selectedPlacedEntry
    ? (getDecorById(selectedPlacedEntry.decorId) ?? null)
    : null;

  const selectedItem = selectedDecorId ? getDecorById(selectedDecorId) : null;
  const displayDeg = ((Math.round(buildRotationDeg) % 360) + 360) % 360;

  const isSelectedGuestSeated = Boolean(
    selectedPlacedEntry &&
      isSeatingDecorId(selectedPlacedEntry.decorId) &&
      typeof selectedPlacedEntry.seatIndex === 'number' &&
      cafeGuests.some(
        (g) =>
          g.tableIndex === selectedPlacedEntry.seatIndex &&
          (g.phase === 'walking_in' ||
            g.phase === 'seated_unordered' ||
            g.phase === 'seated_ordered')
      )
  );

  const isSelectedDirtyTable = Boolean(
    selectedPlacedEntry &&
      isSeatingDecorId(selectedPlacedEntry.decorId) &&
      typeof selectedPlacedEntry.seatIndex === 'number' &&
      dirtyTables.some((d) => d.tableIndex === selectedPlacedEntry.seatIndex)
  );

  const tabletopDecorName = selectedPlacedEntry
    ? (() => {
        const topId = placedDecor[`cafe_table_top_${selectedPlacedEntry.id}`];
        return topId ? (getDecorById(topId)?.name ?? null) : null;
      })()
    : null;

  const handleClearGrid = () => {
    playTapSound(soundEnabled);
    if (onClearGridWithToast) {
      onClearGridWithToast();
      return;
    }
    const res = clearGridDecor();
    if (res.keptOccupiedCount > 0) {
      showNotice(
        `Cleared ${res.removedCount} item${res.removedCount === 1 ? '' : 's'} — kept ${res.keptOccupiedCount} occupied table${res.keptOccupiedCount === 1 ? '' : 's'} safe!`
      );
    } else if (res.removedCount > 0) {
      showNotice(
        `Stashed ${res.removedCount} item${res.removedCount === 1 ? '' : 's'} back into inventory.`
      );
    }
  };

  const helperText =
    movingPlacedId && selectedPlacedItem ? (
      <>
        Moving {selectedPlacedItem.emoji} {selectedPlacedItem.name} — Click a
        green tile to place
        <span className="touch-hide-kbd"> · [R] Rotate · [Esc] Cancel</span>
      </>
    ) : buildToolMode === 'select' ? (
      selectedPlacedItem ? (
        `Inspecting ${selectedPlacedItem.emoji} ${selectedPlacedItem.name} — Repaint, rotate, move, or stash from the inspector.`
      ) : (
        'Select / Move Mode — Click any placed table or decor on the terrace to move, rotate, paint, or stash it.'
      )
    ) : buildToolMode === 'remove' ? (
      'Remove Mode — Click any placed decor on the terrace or glowing anchor to stash it.'
    ) : !selectedItem ? (
      'Pick a table or decor piece below to place on the Open Terrace.'
    ) : selectedItem.category === 'hanging' ? (
      `Hanging ${selectedItem.name} — Click any glowing overhead hook above the café!`
    ) : selectedItem.category === 'tabletop' ? (
      `Placing ${selectedItem.name} — Click any glowing table/counter spot or green grid tile!`
    ) : buildRotationMode === 'free' ? (
      <>
        Placing {selectedItem.emoji} {selectedItem.name} (
        {selectedItem.gridSize.cols}×{selectedItem.gridSize.rows} tiles)
        <span className="touch-hide-kbd">
          {' '}
          — Hold [R] or Shift+Scroll to spin · [F] Snap 45°
        </span>
      </>
    ) : (
      <>
        Placing {selectedItem.emoji} {selectedItem.name} (
        {selectedItem.gridSize.cols}×{selectedItem.gridSize.rows} tiles) — Click
        any green tile
        <span className="touch-hide-kbd"> · [R] Rotate 45° · [F] Free</span>
      </>
    );

  return (
    <>
      {selectedPlacedEntry && (
        <PlacedItemInspector
          entry={selectedPlacedEntry}
          isMoving={movingPlacedId === selectedPlacedEntry.id}
          buildRotationMode={buildRotationMode}
          onClose={() => {
            playTapSound(soundEnabled);
            onSelectPlacedId(null);
          }}
          onToggleMove={() => {
            playTapSound(soundEnabled);
            onToggleMoveSelected();
          }}
          onRotateStep={(deltaDeg) => {
            playTapSound(soundEnabled);
            onRotateSelectedStep(deltaDeg);
          }}
          onSetRotationDeg={onSetSelectedRotationDeg}
          onSetFinish={(finishId) => {
            playTapSound(soundEnabled);
            onSetSelectedFinish(finishId);
          }}
          onStash={() => {
            playTapSound(soundEnabled);
            onStashSelected();
          }}
          isGuestSeated={isSelectedGuestSeated}
          isDirtyTable={isSelectedDirtyTable}
          tabletopDecorName={tabletopDecorName}
        />
      )}

      <div className="hud-safe-pad pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 [@media(max-height:500px)]:gap-1.5">
        {barNotice && (
          <div className="pointer-events-none rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-3.5 py-1 text-xs font-extrabold text-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.22)]">
            {barNotice}
          </div>
        )}

        <div className="pointer-events-auto flex max-w-[94vw] items-center gap-1.5 rounded-2xl border-[2.5px] border-[#4A3525] bg-[#4A3525] px-3 py-1.5 text-[11px] font-extrabold text-[#FFFBF0] shadow-[0_4px_0_rgba(74,53,37,0.3)] sm:max-w-full sm:gap-2 sm:rounded-full sm:px-4 sm:py-2 sm:text-xs [@media(max-height:500px)]:max-w-[94vw] [@media(max-height:500px)]:rounded-full [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]">
          <Hammer className="h-3.5 w-3.5 shrink-0 text-[#F6C453] sm:h-4 sm:w-4" />
          <span className="min-w-0 [@media(max-height:500px)]:truncate">{helperText}</span>
        </div>

        <div className="ac-panel pattern-cafe-beans pointer-events-auto flex max-h-[46dvh] w-full max-w-4xl flex-col gap-2 overflow-y-auto overscroll-contain p-3 sm:gap-2.5 sm:p-3.5 [@media(max-height:500px)]:max-h-[34dvh] [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:p-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="font-display text-sm font-bold text-[#4A3525] sm:text-base [@media(max-height:500px)]:text-sm">
                Hotel Terrace Build Mode
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525]/35 bg-[#E1F2E4] px-2 py-0.5 text-[10px] font-extrabold text-[#245130] sm:px-2.5 sm:text-[11px] [@media(max-height:500px)]:py-0">
                Open Terrace
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525]/35 bg-[#FCE8B8] px-2 py-0.5 text-[10px] font-extrabold text-[#5C3A14] tabular-nums sm:px-2.5 sm:text-[11px] [@media(max-height:500px)]:py-0">
                <span aria-hidden="true">🪑</span>
                <span>
                  {totalActiveSeats} / {MAX_CUSTOMER_SEATS} Seats
                </span>
              </span>
              <span className="rounded-full border-2 border-[#4A3525]/35 bg-[#F8EFE0] px-2 py-0.5 text-[10px] font-extrabold text-[#7D6452] sm:px-2.5 sm:text-[11px] [@media(max-height:500px)]:py-0">
                {ownedSeatingItems.length + ownedRegularItems.length} owned ·{' '}
                {totalPlacedCount} placed
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onToggleRotationMode();
                }}
                className={`ac-pill-btn flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] sm:px-3 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px] ${
                  buildRotationMode === 'free' ? 'bg-[#F6C453]' : 'bg-[#FFFDF7]'
                }`}
              >
                <span>
                  {buildRotationMode === 'free' ? 'Free Angle' : '45° Snap'}
                  <span className="touch-hide-kbd"> [F]</span>
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  playTapSound(soundEnabled);
                  onRotate(e.shiftKey ? -1 : 1);
                }}
                className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] sm:px-3 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>
                  Rotate<span className="touch-hide-kbd"> [R]</span> ·{' '}
                  {displayDeg}°
                </span>
              </button>

              <button
                type="button"
                disabled={placedGridDecor.length === 0}
                onClick={handleClearGrid}
                className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FCE4DF] px-2.5 py-1 text-[11px] font-extrabold text-[#8E2A1B] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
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
                className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] sm:px-3.5 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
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
                className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-3 py-1 text-[11px] font-extrabold text-[#FFFBF0] sm:px-4 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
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

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2 sm:pb-1">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onChangeToolMode('select');
              }}
              className={`ac-card flex shrink-0 cursor-pointer flex-col items-center justify-center px-2.5 py-1.5 text-center transition-transform hover:-translate-y-0.5 sm:px-3.5 sm:py-2 ${
                buildToolMode === 'select'
                  ? 'bg-[#F6C453] text-[#4A3525] ring-2 ring-[#4A3525]/60'
                  : 'bg-[#FFFDF7] text-[#4A3525]'
              }`}
            >
              <MousePointer2 className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              <span className="mt-0.5 text-[10.5px] font-extrabold sm:mt-1 sm:text-[11px]">
                Select / Move
              </span>
              <span className="text-[9px] opacity-85 [@media(max-height:500px)]:hidden">Edit Placed</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onChangeToolMode('remove');
              }}
              className={`ac-card flex shrink-0 cursor-pointer flex-col items-center justify-center px-2.5 py-1.5 text-center transition-transform hover:-translate-y-0.5 sm:px-3.5 sm:py-2 ${
                buildToolMode === 'remove'
                  ? 'bg-[#C96778] text-[#FFFBF0]'
                  : 'bg-[#FFFDF7] text-[#4A3525]'
              }`}
            >
              <Eraser className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              <span className="mt-0.5 text-[10.5px] font-extrabold sm:mt-1 sm:text-[11px]">Remove</span>
              <span className="text-[9px] opacity-85 [@media(max-height:500px)]:hidden">Click Item</span>
            </button>

            {ownedSeatingItems.map((item) => {
              const seatingId = item.id as SeatingDecorItemId;
              const ownedCount = ownedSeatingCounts[seatingId] ?? 0;
              const placedCount = placedCountByItem.get(item.id) ?? 0;
              const remaining = Math.max(0, ownedCount - placedCount);
              const isSelected =
                buildToolMode === 'place' && selectedDecorId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    if (remaining === 0) {
                      showNotice(
                        'All placed — buy more in Decor Shop or use Select / Move!'
                      );
                      return;
                    }
                    onSelectDecor(item.id);
                  }}
                  className={`ac-card relative flex shrink-0 cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left transition-transform hover:-translate-y-0.5 sm:gap-2.5 sm:px-3.5 sm:py-2 ${
                    isSelected
                      ? 'bg-[#FFF1B8] ring-2 ring-[#F6C453]'
                      : remaining === 0
                        ? 'bg-[#F8EFE0] opacity-85'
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
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[9px] font-extrabold ${
                          remaining > 0
                            ? 'bg-[#6FB07B] text-[#FFFBF0]'
                            : 'bg-[#E5D3BA] text-[#5C4634]'
                        }`}
                      >
                        {remaining > 0 ? `${remaining} left` : 'All placed'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}

            {ownedRegularItems.map((item) => {
              const isSelected =
                buildToolMode === 'place' && selectedDecorId === item.id;
              const placedCount = placedCountByItem.get(item.id) ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onSelectDecor(item.id);
                  }}
                  className={`ac-card relative flex shrink-0 cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left transition-transform hover:-translate-y-0.5 sm:gap-2.5 sm:px-3.5 sm:py-2 ${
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
    </>
  );
}

import { Check, Sparkles } from 'lucide-react';
import { DRINK_MODIFIERS, type DrinkBaseMeta } from '../../engine/recipes';
import type { DrinkBaseId, DrinkModifierId, DrinkRecipe } from '../../types/cafe.types';
import { KeybindPill } from '@/shared/ui/KeybindPill';

export interface ModifierTrayProps {
  unlockedBases: readonly DrinkBaseMeta[];
  chosenBase: DrinkBaseId | null;
  steepedBase: DrinkBaseId | null;
  recipe: DrinkRecipe | undefined;
  chosenModifiers: readonly DrinkModifierId[];
  onSelectBase: (baseId: DrinkBaseId) => void;
  onToggleModifier: (modId: DrinkModifierId) => void;
}

export function ModifierTray({
  unlockedBases,
  chosenBase,
  steepedBase,
  recipe,
  chosenModifiers,
  onSelectBase,
  onToggleModifier,
}: ModifierTrayProps) {
  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xs font-bold tracking-wider text-[#4A3525] uppercase">
            1. Choose Tea Base
          </h3>
          {steepedBase && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#6FB07B] bg-[#E8F6EA] px-2.5 py-0.5 text-[10px] font-black text-[#245130]">
              <Sparkles className="h-3 w-3 shrink-0" />
              Steeped in Kettle · Ready to Garnish
            </span>
          )}
        </div>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {unlockedBases.map((base, idx) => {
            const selected = chosenBase === base.id;
            const isTarget = recipe?.base === base.id;
            const isLockedOut = Boolean(steepedBase) && base.id !== steepedBase;
            return (
              <button
                key={base.id}
                type="button"
                disabled={isLockedOut}
                onClick={() => {
                  if (!isLockedOut) onSelectBase(base.id);
                }}
                className={`relative flex items-center gap-1.5 rounded-2xl border-2 px-2.5 py-2 text-left text-xs font-extrabold text-[#4A3525] transition-transform ${
                  isLockedOut
                    ? 'cursor-not-allowed border-[#4A3525]/15 bg-[#EFE8DA] opacity-45'
                    : selected
                      ? 'cursor-pointer border-[#4A3525] bg-[#FFCC00] shadow-[0_3px_0_#4A3525]'
                      : isTarget
                        ? 'cursor-pointer border-[#C88A1E] bg-[#FFF7D6] hover:-translate-y-0.5'
                        : 'cursor-pointer border-[#4A3525]/25 bg-[#FFFDF7] hover:-translate-y-0.5'
                }`}
              >
                <span aria-hidden="true">{base.emoji}</span>
                <span className="truncate">{base.label}</span>
                {!steepedBase && idx < 6 && (
                  <KeybindPill
                    keys={String(idx + 1)}
                    subtle={!selected}
                    className="ml-auto"
                  />
                )}
                {steepedBase && base.id === steepedBase && (
                  <Check className="ml-auto h-3.5 w-3.5 shrink-0 stroke-[3]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="font-display text-xs font-bold tracking-wider text-[#4A3525] uppercase">
          2. Add Cozy Garnishes
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DRINK_MODIFIERS.map((mod) => {
            const active = chosenModifiers.includes(mod.id);
            const isTarget = recipe?.modifiers.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onToggleModifier(mod.id)}
                className={`flex cursor-pointer items-center justify-between gap-1 rounded-2xl border-2 px-2.5 py-2 text-xs font-extrabold text-[#4A3525] transition-colors ${
                  active
                    ? 'border-[#2E7D46] bg-[#DCF0E0] text-[#245130] shadow-[0_2px_0_#2E7D46]'
                    : isTarget
                      ? 'border-[#C88A1E] bg-[#FFF7D6]'
                      : 'border-[#4A3525]/25 bg-[#FFFDF7]'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span aria-hidden="true">{mod.emoji}</span>
                  <span className="truncate">{mod.label}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

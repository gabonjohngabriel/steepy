import { Coffee } from 'lucide-react';
import { BeanIcon, StarBadgeIcon } from '@/shared/ui/icons';
import { FIGMA_ASSETS, FIGMA_COLORS, FIGMA_SHADOWS } from '@/shared/ui/figmaTokens';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';

export interface BottomActionDockProps {
  visible: boolean;
  beans: number;
  hotelStars: number;
  cafeLevel: number;
  onOpenGarnishModal?: () => void;
  onTap: (cb?: () => void) => () => void;
}

export function BottomActionDock({
  visible,
  beans,
  hotelStars,
  cafeLevel,
  onOpenGarnishModal,
  onTap,
}: BottomActionDockProps) {
  return (
    <div className="flex flex-nowrap items-end justify-between gap-2">
      {visible ? (
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            data-testid="beans"
            style={{
              backgroundColor: FIGMA_COLORS.bellGold,
              borderColor: FIGMA_COLORS.eggshell,
              boxShadow: FIGMA_SHADOWS.cardBacking,
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full border-[3px] px-3.5 ring-2 ring-[#4A3525]"
            title={`${Math.max(0, Math.round(beans)).toLocaleString()} Beans`}
          >
            <UiAssetImg
              src={FIGMA_ASSETS.currency.bellBagLight}
              alt="Beans"
              className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_1.5px_0_rgba(74,53,37,0.35)]"
              fallback={<BeanIcon size={22} />}
            />
            <div className="flex items-baseline gap-1">
              <span
                style={{ color: FIGMA_COLORS.offWhite }}
                className="font-display text-lg font-extrabold tracking-tight tabular-nums drop-shadow-[0_1px_0_rgba(74,53,37,0.4)]"
              >
                {Math.max(0, Math.round(beans)).toLocaleString()}
              </span>
              <span
                style={{ color: FIGMA_COLORS.eggshell }}
                className="text-[10px] font-black tracking-wide uppercase"
              >
                Beans
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: FIGMA_COLORS.eggshell,
              boxShadow: FIGMA_SHADOWS.cardBacking,
            }}
            className="cafe-pill flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
            title={`Steepy Hotel Star Rating ${hotelStars.toFixed(1)} · Barista Lv.${cafeLevel}`}
          >
            <UiAssetImg
              src={FIGMA_ASSETS.hud.starBadge}
              alt="Stars"
              className="h-5 w-5 shrink-0 object-contain"
              fallback={<StarBadgeIcon size={21} />}
            />
            <span className="font-display text-sm font-bold tabular-nums">
              {hotelStars.toFixed(1)}★
            </span>
            <span className="rounded-full border-[1.8px] border-[#4A3525] bg-[#F6C453] px-2 py-0.5 text-[10px] font-black text-[#4A3525]">
              Lv.{cafeLevel}
            </span>
          </div>
        </div>
      ) : (
        <div aria-hidden="true" />
      )}

      {visible && (
        <div className="pointer-events-auto flex items-center gap-2">
          {onOpenGarnishModal && (
            <button
              type="button"
              onClick={onTap(onOpenGarnishModal)}
              className="ac-pill-btn flex cursor-pointer items-center gap-2 bg-[#F6C453] px-4 py-2.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#FAD06C] sm:text-sm"
            >
              <Coffee className="h-4.5 w-4.5" strokeWidth={2.6} />
              <span>Pour &amp; Garnish</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

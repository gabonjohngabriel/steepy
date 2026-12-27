import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Heart,
  Lock,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import {
  DRINK_RECIPES,
  getDrinkBaseMeta,
  getDrinkModifierMeta,
} from '../../lib/recipes';
import { WOODLAND_VISITORS } from '../../lib/cafeEngine';
import { playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type { DrinkRecipe } from '../../types/wellness';
import { DrinkCupSvg, GuestPortraitSvg } from '@/shared/ui/icons';
import { FIGMA_COLORS, FIGMA_PATTERNS, FIGMA_RADII } from '@/shared/ui/figmaTokens';
import { UI_ASSETS, UiAssetImg } from '@/shared/ui/UiAssetImg';
import { AcModalShell } from '@/shared/ui/primitives';

export interface RecipeBookModalProps {
  open: boolean;
  initialTab?: 'recipes' | 'friends';
  onClose: () => void;
  onPracticeRecipe?: (recipeId: string) => void;
}

type RecipeCategory = 'everything' | 'hot_teas' | 'iced' | 'evening_decaf';

const DECAF_BASES = new Set([
  'chamomile',
  'lavender',
  'ginger',
  'peppermint',
  'turmeric',
  'cocoa',
  'hibiscus',
]);

function matchesRecipeCategory(
  recipe: DrinkRecipe,
  category: RecipeCategory
): boolean {
  if (category === 'everything') return true;
  const isIced = recipe.modifiers.includes('ice');
  if (category === 'iced') return isIced;
  if (category === 'evening_decaf') return DECAF_BASES.has(recipe.base);
  // hot_teas: warm non-iced brews
  return !isIced;
}

function getTierFrameForLevel(level: number): {
  src: string;
  tierClass: string;
} {
  if (level >= 5) return { src: UI_ASSETS.tierBerry, tierClass: 'cr-tier-berry' };
  if (level >= 4) return { src: UI_ASSETS.tierButter, tierClass: 'cr-tier-butter' };
  if (level >= 2) return { src: UI_ASSETS.tierCaramel, tierClass: 'cr-tier-caramel' };
  return { src: UI_ASSETS.tierPancake, tierClass: 'cr-tier-pancake' };
}

export function RecipeBookModal({
  open,
  initialTab = 'recipes',
  onClose,
  onPracticeRecipe,
}: RecipeBookModalProps) {
  const cafeLevel = useSteepStore((s) => s.cafeLevel);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const unlockedRecipeIds = useSteepStore((s) => s.unlockedRecipeIds);
  const visitorHearts = useSteepStore((s) => s.visitorHearts);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  const [tab, setTab] = useState<'recipes' | 'friends'>(initialTab);
  const [category, setCategory] = useState<RecipeCategory>('everything');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([
    'chamomile-honey',
    'matcha-oat',
  ]);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    DRINK_RECIPES[0].id
  );

  const filteredRecipes = useMemo(
    () => DRINK_RECIPES.filter((r) => matchesRecipeCategory(r, category)),
    [category]
  );

  const selectedRecipe =
    DRINK_RECIPES.find((r) => r.id === selectedRecipeId) ??
    filteredRecipes[0] ??
    DRINK_RECIPES[0];
  const selectedUnlocked =
    unlockedRecipeIds.includes(selectedRecipe.id) ||
    selectedRecipe.unlockLevel <= cafeLevel;
  const selectedBaseMeta = getDrinkBaseMeta(selectedRecipe.base);
  const selectedTier = getTierFrameForLevel(selectedRecipe.unlockLevel);
  const selectedIsFav = favoriteIds.includes(selectedRecipe.id);

  const toggleFavorite = (recipeId: string) => {
    playTapSound(soundEnabled);
    setFavoriteIds((prev) =>
      prev.includes(recipeId)
        ? prev.filter((id) => id !== recipeId)
        : [...prev, recipeId]
    );
  };

  return (
    <AcModalShell
      open={open}
      onClose={() => {
        playTapSound(soundEnabled);
        onClose();
      }}
      title="DIY Brew & Recipe Book"
      subtitle={`Café Level ${cafeLevel} · ${totalCupsServed} warm cups served · ${unlockedRecipeIds.length}/${DRINK_RECIPES.length} recipes crafted`}
      icon={<DrinkCupSvg base="matcha" size={28} />}
      accentColor="#FFF1B8"
      maxWidthClass="max-w-4xl"
    >
      {/* Top Section Switcher: DIY Recipes vs Woodland Friends */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="ac-scalloped-tabs">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setTab('recipes');
            }}
            data-active={tab === 'recipes'}
            className={`flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-extrabold transition-all ${
              tab === 'recipes'
                ? 'border-2 border-[#4A3525] bg-[#F6C453] text-[#4A3525] shadow-[0_2px_0_#4A3525]'
                : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>DIY Recipes ({DRINK_RECIPES.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setTab('friends');
            }}
            data-active={tab === 'friends'}
            className={`flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-extrabold transition-all ${
              tab === 'friends'
                ? 'border-2 border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0] shadow-[0_2px_0_#4A3525]'
                : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Woodland Friends ({WOODLAND_VISITORS.length})</span>
          </button>
        </div>

        {/* Scalloped Wavy Category Ribbon (AC Inventory / DIY) */}
        {tab === 'recipes' && (
          <div
            role="tablist"
            aria-label="Recipe categories"
            className="ac-scalloped-tabs flex-wrap"
          >
            {(
              [
                { id: 'everything', label: 'Everything' },
                { id: 'hot_teas', label: 'Hot Teas' },
                { id: 'iced', label: 'Iced' },
                { id: 'evening_decaf', label: 'Evening Decaf' },
              ] as const
            ).map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setCategory(cat.id);
                  }}
                  className={`cursor-pointer rounded-2xl px-3 py-1 text-[11px] font-extrabold transition-all ${
                    active
                      ? 'border-2 border-[#4A3525] bg-[#FFF1B8] text-[#4A3525] shadow-[0_2px_0_#4A3525]'
                      : 'text-[#7D6452] hover:text-[#4A3525]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {tab === 'recipes' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left (~58%): Compact h-[138px] 3-column Recipe Grid — ZERO tall vertical strips */}
            <div className="max-h-[456px] overflow-y-auto overflow-x-hidden pr-1.5 lg:col-span-7">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {filteredRecipes.map((recipe) => {
                  const unlocked =
                    unlockedRecipeIds.includes(recipe.id) ||
                    recipe.unlockLevel <= cafeLevel;
                  const isSelected = recipe.id === selectedRecipe.id;
                  const isFav = favoriteIds.includes(recipe.id);
                  const tier = getTierFrameForLevel(recipe.unlockLevel);

                  return (
                    <div
                      key={recipe.id}
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setSelectedRecipeId(recipe.id);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          playTapSound(soundEnabled);
                          setSelectedRecipeId(recipe.id);
                        }
                      }}
                      className={`ac-card relative flex h-[138px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[20px] px-2.5 py-2 text-center transition-transform hover:-translate-y-0.5 ${
                        isSelected
                          ? 'pattern-cafe-stripes bg-[#FFF1B8] ring-2 ring-[#D47452]'
                          : 'bg-[#FFFDF7]'
                      } ${!unlocked ? 'opacity-72' : ''}`}
                    >
                      {/* Favorite ⭐ button top-left */}
                      <button
                        type="button"
                        aria-label={
                          isFav
                            ? `Remove ${recipe.name} from favorites`
                            : `Favorite ${recipe.name}`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(recipe.id);
                        }}
                        className="absolute top-2 left-2 cursor-pointer rounded-full p-0.5 transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            isFav
                              ? 'fill-[#F6C453] text-[#4A3525]'
                              : 'fill-transparent text-[#7D6452]/45 hover:text-[#4A3525]'
                          }`}
                        />
                      </button>

                      {/* Crafted ✓ checkmark top-right */}
                      {unlocked && (
                        <span
                          title="Crafted / Unlocked"
                          className="absolute top-2 right-2 flex h-4.5 w-4.5 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0]"
                        >
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}

                      <div
                        className={`cr-tier-frame ${tier.tierClass} relative flex h-13 w-13 shrink-0 items-center justify-center`}
                      >
                        <UiAssetImg
                          src={tier.src}
                          alt=""
                          fallback={null}
                          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        />
                        <span className="relative z-10 flex items-center justify-center">
                          {unlocked ? (
                            <DrinkCupSvg base={recipe.base} size={30} />
                          ) : (
                            <Lock className="h-4.5 w-4.5 text-[#7D6452]" />
                          )}
                        </span>
                      </div>

                      <span className="font-display line-clamp-2 text-[11px] leading-tight font-bold text-[#4A3525]">
                        {recipe.name}
                      </span>

                      <span
                        className={`rounded-full border border-[#4A3525]/25 px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                          unlocked
                            ? 'bg-[#E1F2E4] text-[#285433]'
                            : 'bg-[#FBE4D8] text-[#7D3A22]'
                        }`}
                      >
                        {unlocked ? 'Crafted' : `Lv.${recipe.unlockLevel}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right (~42%): Figma Horizontal-Striped Parchment Recipe Info Panel */}
            <div
              style={{
                backgroundColor: FIGMA_COLORS.parchment,
                backgroundImage: FIGMA_PATTERNS.recipePanelStripes,
                borderRadius: FIGMA_RADII.recipeInfoPanel,
              }}
              className="ac-card flex flex-col justify-between p-4 lg:col-span-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`cr-tier-frame ${selectedTier.tierClass} relative flex h-18 w-18 shrink-0 items-center justify-center`}
                    >
                      <UiAssetImg
                        src={selectedTier.src}
                        alt=""
                        fallback={null}
                        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                      />
                      <span className="relative z-10">
                        {selectedUnlocked ? (
                          <DrinkCupSvg base={selectedRecipe.base} size={42} />
                        ) : (
                          <Lock className="h-7 w-7 text-[#7D6452]" />
                        )}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-[#4A3525]">
                        {selectedRecipe.name}
                      </h3>
                      <span
                        className={`mt-0.5 inline-flex items-center gap-1 rounded-full border border-[#4A3525]/35 px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          selectedUnlocked
                            ? 'bg-[#E1F2E4] text-[#285433]'
                            : 'bg-[#FBE4D8] text-[#7D3A22]'
                        }`}
                      >
                        {selectedUnlocked
                          ? '✓ Ready to Brew'
                          : `Unlocks at Café Level ${selectedRecipe.unlockLevel}`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(selectedRecipe.id)}
                    aria-label="Toggle favorite recipe"
                    className={`ac-pill-btn flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center ${
                      selectedIsFav ? 'bg-[#FFF1B8]' : 'bg-[#FFFBF0]'
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${
                        selectedIsFav
                          ? 'fill-[#F6C453] text-[#4A3525]'
                          : 'text-[#7D6452]'
                      }`}
                    />
                  </button>
                </div>

                <p className="mt-3 text-xs leading-relaxed font-semibold text-[#7D6452]">
                  {selectedRecipe.description}
                </p>

                <hr className="ac-dashed-divider my-3.5" />

                {selectedUnlocked ? (
                  <div className="space-y-3">
                    {/* Dashed Ingredient Row 1: Base */}
                    <div className="flex items-center justify-between border-b-2 border-dashed border-[#4A3525]/18 pb-2.5 text-xs">
                      <span className="font-extrabold tracking-wider text-[#7D6452] uppercase">
                        1. Tea / Roast Base
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFFBF0] px-2.5 py-0.5 font-extrabold text-[#4A3525]">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-[#4A3525]"
                          style={{ backgroundColor: selectedBaseMeta.colorHex }}
                        />
                        {selectedBaseMeta.label}
                      </span>
                    </div>

                    {/* Dashed Ingredient Row 2: Steep Sweet-Spot */}
                    <div className="border-b-2 border-dashed border-[#4A3525]/18 pb-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold tracking-wider text-[#7D6452] uppercase">
                          2. Steep Sweet-Spot
                        </span>
                        <span className="font-extrabold text-[#4A3525] tabular-nums">
                          {Math.round(selectedRecipe.sweetSpotRange[0] * 100)}%
                          –{' '}
                          {Math.round(selectedRecipe.sweetSpotRange[1] * 100)}%
                        </span>
                      </div>
                      <div className="relative mt-1.5 h-3.5 w-full overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#F8EFE0]">
                        <div
                          className="absolute inset-y-0 rounded-full bg-[#F6C453]"
                          style={{
                            left: `${selectedRecipe.sweetSpotRange[0] * 100}%`,
                            width: `${
                              (selectedRecipe.sweetSpotRange[1] -
                                selectedRecipe.sweetSpotRange[0]) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Dashed Ingredient Row 3: Garnishes */}
                    <div>
                      <span className="text-xs font-extrabold tracking-wider text-[#7D6452] uppercase">
                        3. Garnishes &amp; Modifiers
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {selectedRecipe.modifiers.map((mId) => {
                          const mod = getDrinkModifierMeta(mId);
                          return (
                            <span
                              key={mId}
                              className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#FFFBF0] px-2.5 py-1 text-xs font-extrabold text-[#4A3525]"
                            >
                              <span>{mod.emoji}</span>
                              <span>{mod.label}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-[#4A3525]/30 bg-[#FFFBF0] p-4 text-center text-xs font-bold text-[#7D6452]">
                    Serve more warm cups during Café Shifts to reach Level{' '}
                    {selectedRecipe.unlockLevel} and unlock this DIY card!
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {selectedUnlocked && onPracticeRecipe && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      onPracticeRecipe(selectedRecipe.id);
                    }}
                    className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#FFF1B8] py-2 text-xs font-extrabold text-[#4A3525] hover:bg-[#FDE692]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#D47452]" />
                    <span>Practice Brew</span>
                  </button>
                )}
                <div className="rounded-xl bg-[#F8EFE0] px-3 py-2 text-[11px] font-bold text-[#7D6452]">
                  Tip: Matching Base + Sweet-Spot + Garnishes awards a Cozy
                  Perfect cup (+25 Beans)!
                </div>
              </div>
            </div>
          </div>

          {/* Bottom AC Keycap Legend Pills */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-dashed border-[#4A3525]/20 pt-2.5 text-[11px] font-extrabold text-[#7D6452]">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525]/45 bg-[#FFFDF7] px-2.5 py-0.5 text-[#4A3525]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#6FB07B] text-[9px] text-[#FFFBF0]">
                A
              </span>
              Inspect Recipe
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525]/45 bg-[#FFFDF7] px-2.5 py-0.5 text-[#4A3525]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#F6C453] text-[9px] text-[#4A3525]">
                ★
              </span>
              Favorite
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525]/45 bg-[#FFFDF7] px-2.5 py-0.5 text-[#4A3525]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#D47452] text-[9px] text-[#FFFBF0]">
                B
              </span>
              Close
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {WOODLAND_VISITORS.map((visitor) => {
            const hearts = visitorHearts[visitor.id] ?? 0;
            const filledHearts = Math.floor(hearts);
            const favBase = getDrinkBaseMeta(visitor.favoriteBase);
            const unlockedStoriesCount = Math.min(
              visitor.stories.length,
              Math.max(1, filledHearts)
            );
            const isPatient = visitor.patienceTier === 'patient';

            return (
              <div
                key={visitor.id}
                className="ac-card flex flex-col gap-2.5 p-4"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525]"
                    style={{ backgroundColor: `${visitor.accentHex}24` }}
                  >
                    <GuestPortraitSvg visitorId={visitor.id} size={46} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display text-base font-bold text-[#4A3525]">
                        {visitor.name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border border-[#4A3525]/35 px-2 py-0.2 text-[10px] font-extrabold ${
                          isPatient
                            ? 'bg-[#E1F2E4] text-[#285433]'
                            : 'bg-[#FFF1B8] text-[#5C3D12]'
                        }`}
                      >
                        <Clock className="h-2.5 w-2.5" />
                        {isPatient ? 'Patient (3:00)' : 'Regular (2:00)'}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <Heart
                          key={idx}
                          className={`h-4 w-4 ${
                            idx <= filledHearts
                              ? 'fill-[#C96778] text-[#4A3525]'
                              : 'fill-transparent text-[#7D6452]/40'
                          }`}
                        />
                      ))}
                      <span className="ml-1 text-[11px] font-extrabold text-[#7D6452]">
                        {hearts.toFixed(1)}/5
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed font-semibold text-[#7D6452]">
                  {visitor.bio}
                </p>

                <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#4A3525]/35 bg-[#FFFBF0] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525]">
                  <Sparkles className="h-3 w-3 text-[#D47452]" />
                  <span>Favorite:</span>
                  <DrinkCupSvg base={visitor.favoriteBase} size={18} />
                  <span>{favBase.label}</span>
                </div>

                <hr className="ac-dashed-divider" />

                <div>
                  <span className="text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                    Unlocked Stories ({unlockedStoriesCount}/
                    {visitor.stories.length})
                  </span>
                  <ul className="mt-1.5 space-y-1.5">
                    {visitor.stories
                      .slice(0, unlockedStoriesCount)
                      .map((story, i) => (
                        <li
                          key={i}
                          className="rounded-xl bg-[#F8EFE0] px-3 py-1.5 text-[11px] font-semibold text-[#4A3525] italic"
                        >
                          “{story}”
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AcModalShell>
  );
}

import type  { BrewQuality, BrewResult, DrinkModifierId, VisitorOrder, VisitorProfileInfo } from '../types/cafe.types';
import type  { DrinkBaseId, VisitorId } from '@/shared/types';
import { DRINK_RECIPES, getRecipeById } from './recipes';

export const WOODLAND_VISITORS: readonly VisitorProfileInfo[] = [
  {
    id: 'hedgehog',
    name: 'Pip the Hedgehog',
    species: 'Hedgehog',
    modelFile: 'visitor_hedgehog.glb',
    accentHex: '#C87D55',
    patienceTier: 'regular',
    bio: 'A diligent design student who often forgets to unclench their shoulders until sunset.',
    favoriteBase: 'chamomile',
    stories: [
      'My eyes feel fuzzy after six hours of slides. Could I sit by the ferns with something gentle?',
      'I kept saying yes to every group task this week. Just need ten quiet minutes and a warm mug.',
      'Finally closed my laptop before midnight yesterday! Celebrating with a slow cup today.',
      'My shoulders have been up by my ears all morning — something soothing would help me exhale.',
    ],
    delightQuotes: [
      'Oh, that aroma alone dropped my shoulders two inches. Thank you!',
      'Warm, gentle, and not rushed at all. Just what I needed.',
      'I can actually hear the birds again now. Best tea nook in the woods!',
    ],
  },
  {
    id: 'fox',
    name: 'Milo the Fox',
    species: 'Fox',
    modelFile: 'visitor_fox.glb',
    accentHex: '#D47E3A',
    patienceTier: 'regular',
    bio: 'A junior developer learning to trade late-night doomscrolling for afternoon tea walks.',
    favoriteBase: 'matcha',
    stories: [
      'Stayed up doomscrolling past 2 AM and now my brain feels like wet toast. Something steady, please?',
      'Had a tough code review and my chest felt tight — walked over here instead of spiraling.',
      'Actually remembered to drink water and eat lunch today! Feels small, but I am proud of it.',
      'The Sunday scaries hit early this week. Mind if I read at the sunlit table for a bit?',
    ],
    delightQuotes: [
      'Whoa, smooth and balanced — zero jitters! You nailed it.',
      'This tastes like a deep breath in a cup. Thanks, friend.',
      'Walking over here was the smartest decision I made all afternoon.',
    ],
  },
  {
    id: 'rabbit',
    name: 'Clover the Rabbit',
    species: 'Rabbit',
    modelFile: 'visitor_rabbit.glb',
    accentHex: '#8E75B0',
    patienceTier: 'patient',
    bio: 'A neighborhood illustrator who loves rainy mornings and quiet gratitude lists.',
    favoriteBase: 'hibiscus',
    stories: [
      'My head feels crowded with unfinished errands. A bright little cup might help me reset.',
      'Woke up tired even after sleeping in, so I am letting myself move at half-speed today.',
      'I sketched three pine cones on the walk here and suddenly felt a lot lighter.',
      'Everything felt loud in town today — your courtyard feels like a soft blanket.',
    ],
    delightQuotes: [
      'Mmm! Bright and cozy at the same time — my heart feels calmer already.',
      'Look at those lovely layers! Thank you for taking such care with it.',
      'I am going to write this moment in my little pocket notebook.',
    ],
  },
  {
    id: 'bear',
    name: 'Barnaby the Bear',
    species: 'Bear',
    modelFile: 'visitor_bear.glb',
    accentHex: '#7A5B47',
    patienceTier: 'patient',
    bio: 'A gentle night-shift baker learning to protect his mornings and rest without guilt.',
    favoriteBase: 'ginger',
    stories: [
      'Finished a long morning shift and my paws are aching. Something cozy to wind down with?',
      'I used to feel guilty taking a breather, but my tea breaks here keep me grounded.',
      'Slept a full eight hours for the first time all week — the forest looks extra green today!',
      'The chilly breeze snuck under my scarf. Anything warm from your kettle sounds heavenly.',
    ],
    delightQuotes: [
      'Now that warms me right down to my toes. Much obliged!',
      'Nothing beats a slow-steeped cup after a long stretch of work.',
      'You always know how to make a weary bear feel right at home.',
    ],
  },
  {
    id: 'capybara',
    name: 'Bibo the Capybara',
    species: 'Capybara',
    modelFile: 'visitor_capybara.glb',
    accentHex: '#8E9E6E',
    patienceTier: 'patient',
    bio: 'A mellow neighborhood gardener who reminds everyone to breathe slowly and soak up quiet afternoons.',
    favoriteBase: 'matcha',
    stories: [
      'I spent the morning watching rainwater drip off the fern leaves. Something gentle and green sounds lovely.',
      'No big rush today — I just wanted to sit near the porch chimes and give my shoulders a break.',
      'Friends say I am the calmest one in the forest, though even I love a warm mug to recharge.',
      'Took the scenic trail by the pond instead of hurrying straight home. Mind if I linger with a quiet cup?',
    ],
    delightQuotes: [
      'Ahh… silky, calm, and completely unhurried. Just like a warm afternoon soak.',
      'Every sip feels like a slow exhale. Thank you for brewing with such peace.',
      'The courtyard feels twice as cozy with this mug in my paws.',
    ],
  },
  {
    id: 'calico_cat',
    name: 'Mochi the Calico Cat',
    species: 'Calico Cat',
    modelFile: 'visitor_calico_cat.glb',
    accentHex: '#D88C51',
    patienceTier: 'regular',
    bio: 'A thoughtful stationery maker who loves curling up in patches of sunlight with roasted tea.',
    favoriteBase: 'hojicha',
    stories: [
      'Spent all afternoon sketching stickers and my wrists are feeling stiff. Could I grab something toasty?',
      'Finally organized my desk drawer instead of letting clutter pile up! A cozy little treat feels earned.',
      'The breeze smells like pine and toast today — it made me crave a warm roasted cup right away.',
      'Taking a screen break before my eyes start twitching. Got a sunny corner table open for a bit?',
    ],
    delightQuotes: [
      'Ooh, nutty and cozy! That hit the exact spot I was hoping for.',
      'This cup practically purrs with warmth. You really made my afternoon.',
      'Perfectly balanced — I am saving a little corner of my sketchbook for this recipe!',
    ],
  },
  {
    id: 'shiba',
    name: 'Toby the Shiba',
    species: 'Shiba Inu',
    modelFile: 'visitor_shiba.glb',
    accentHex: '#CF6A4E',
    patienceTier: 'regular',
    bio: 'An earnest neighborhood courier learning to slow his pace between brisk morning walks.',
    favoriteBase: 'espresso',
    stories: [
      'Dropped off six parcels before noon and my legs are buzzing. Something crisp to help me focus?',
      'Caught myself jogging for no reason again, so I detoured here to practice sitting still for ten minutes.',
      'A kind neighbor thanked me for my smile today — trying to pass that warm energy forward!',
      'Afternoon clouds rolled in right as I finished my route. Ready for a cozy little reset cup.',
    ],
    delightQuotes: [
      'Bright, smooth, and super steady! Ready to tackle the rest of the day calmly.',
      'Now that is the kind of energy boost without the frantic jitters. Thanks a bunch!',
      'Best pit stop in the whole woodland neighborhood, paws down!',
    ],
  },
  {
    id: 'tarsier',
    name: 'Tala the Tarsier',
    species: 'Philippine Tarsier',
    modelFile: 'visitor_tarsier.glb',
    accentHex: '#9C836B',
    patienceTier: 'patient',
    bio: 'A soft-spoken Filipino nocturnal scholar who relies on warm salabat and gentle pauses during late-night review.',
    favoriteBase: 'ginger',
    stories: [
      'Doing a late-night review of my notes under the lamp — something like warm salabat would keep my throat cozy.',
      'My eyes get wide staring at flashcards after sunset, so I am pausing here for a steady breath and warm tea.',
      'Back home we always brew ginger when the evening air turns cool. Mind making a comforting cup for my study break?',
      'I reminded myself that rest helps memory stick better than cramming past midnight. A quiet sip will help me wind down.',
    ],
    delightQuotes: [
      'Salamat! Warm, soothing, and just like fresh salabat on a quiet rainy night.',
      'My mind feels clear and unhurried again — ready to pace my review gently.',
      'You brought a little piece of home into this cozy woodland courtyard.',
    ],
  },
] as const;

export function getVisitorInfo(id: VisitorId): VisitorProfileInfo {
  return WOODLAND_VISITORS.find((v) => v.id === id) ?? WOODLAND_VISITORS[0];
}

export function computeCafeLevel(totalCupsServed: number): 1 | 2 | 3 | 4 | 5 {
  if (totalCupsServed >= 18) return 5;
  if (totalCupsServed >= 12) return 4;
  if (totalCupsServed >= 7) return 3;
  if (totalCupsServed >= 3) return 2;
  return 1;
}

/**
 * Deterministically generates 3–4 cozy woodland visitor orders for a Café Shift.
 * Assigns tableIndex 0..2 for the three outdoor tables and -1 for a porch counter guest.
 */
export function generateShiftOrders(
  dayNumber: number,
  unlockedRecipeIds: readonly string[],
  visitorHearts: Record<VisitorId, number>
): VisitorOrder[] {
  const safeDay = Math.max(1, Math.floor(dayNumber));
  const fallbackPool = DRINK_RECIPES.filter((r) => r.unlockLevel === 1).map(
    (r) => r.id
  );
  const validUnlocked = unlockedRecipeIds.filter((id) => Boolean(getRecipeById(id)));
  const recipePool = validUnlocked.length > 0 ? validUnlocked : fallbackPool;

  const heartSum = WOODLAND_VISITORS.reduce(
    (sum, visitor) => sum + (visitorHearts[visitor.id] ?? 0),
    0
  );

  const seed = safeDay * 13 + Math.floor(heartSum * 3);
  const orderCount = safeDay === 1 ? 3 : 4;

  const rotatedVisitors = [...WOODLAND_VISITORS];
  const shiftOffset = seed % rotatedVisitors.length;
  const chosenVisitors = [
    ...rotatedVisitors.slice(shiftOffset),
    ...rotatedVisitors.slice(0, shiftOffset),
  ].slice(0, orderCount);

  const seatSlots: readonly (0 | 1 | 2 | -1)[] = [0, 1, 2, -1];

  return chosenVisitors.map((visitor, idx) => {
    const recipeIndex = (seed + idx * 5) % recipePool.length;
    const recipeId = recipePool[recipeIndex];
    const storyIndex =
      (safeDay + idx + Math.floor(visitorHearts[visitor.id] ?? 0)) %
      visitor.stories.length;

    return {
      id: `order-d${safeDay}-${idx + 1}-${visitor.id}`,
      visitorId: visitor.id,
      visitorName: visitor.name,
      recipeId,
      storyLine: visitor.stories[storyIndex],
      tableIndex: seatSlots[idx] ?? -1,
      status: 'waiting',
    };
  });
}

function sameModifierSet(
  chosen: readonly DrinkModifierId[],
  target: readonly DrinkModifierId[]
): { exact: boolean; overlapRatio: number } {
  const chosenSet = new Set(chosen);
  const targetSet = new Set(target);

  let matched = 0;
  for (const mod of targetSet) {
    if (chosenSet.has(mod)) matched += 1;
  }

  const exact =
    chosenSet.size === targetSet.size && matched === targetSet.size;
  const overlapRatio = targetSet.size === 0 ? 1 : matched / targetSet.size;
  return { exact, overlapRatio };
}

/**
 * Evaluates a 3-step Tactile Brew Counter craft.
 * Zero harsh penalties — every served cup is warm and encouraging.
 */
export function evaluateBrewCraft(
  order: Pick<VisitorOrder, 'visitorId' | 'recipeId'>,
  chosenBase: DrinkBaseId,
  steepFill01: number,
  chosenModifiers: readonly DrinkModifierId[]
): BrewResult {
  const recipe = getRecipeById(order.recipeId) ?? DRINK_RECIPES[0];
  const visitor = getVisitorInfo(order.visitorId);

  const safeFill = Number.isFinite(steepFill01)
    ? Math.max(0, Math.min(1, steepFill01))
    : 0;
  const baseMatched = chosenBase === recipe.base;
  const steepInSweetSpot =
    safeFill >= recipe.sweetSpotRange[0] && safeFill <= recipe.sweetSpotRange[1];
  const { exact: modifiersMatched, overlapRatio } = sameModifierSet(
    chosenModifiers,
    recipe.modifiers
  );

  let quality: BrewQuality;
  let beansEarned: number;
  let starDelta: number;
  let heartDelta: number;
  let feedbackLine: string;

  if (baseMatched && steepInSweetSpot && modifiersMatched) {
    quality = 'cozy_perfect';
    beansEarned = 25;
    starDelta = 0.15;
    heartDelta = 1;
    const quoteIdx = Math.floor(safeFill * 10) % visitor.delightQuotes.length;
    feedbackLine = `Cozy Perfect! ${visitor.delightQuotes[quoteIdx]}`;
  } else if (baseMatched && (steepInSweetSpot || overlapRatio >= 0.5)) {
    quality = 'warm_good';
    beansEarned = 18;
    starDelta = 0.08;
    heartDelta = 1;
    feedbackLine = !steepInSweetSpot
      ? `Warm & comforting! ${visitor.name} smiled and loved the cozy flavor — next time aim right inside the glowing steep band.`
      : `Warm & comforting! ${visitor.name} enjoyed every sip — matching all garnishes makes it extra special.`;
  } else {
    quality = 'gentle_try';
    beansEarned = 12;
    starDelta = 0.02;
    heartDelta = 0.5;
    feedbackLine = `A surprise woodland blend! ${visitor.name} still appreciated your kindness and warm hospitality.`;
  }

  return {
    quality,
    beansEarned,
    starDelta,
    heartDelta,
    feedbackLine,
    baseMatched,
    steepInSweetSpot,
    modifiersMatched,
  };
}

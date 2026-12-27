import type { DecorCategory } from '../types/decor.types';
import { UI_ASSETS } from '@/shared/ui/UiAssetImg';

export const CATEGORY_LABEL: Record<DecorCategory, string> = {
  hanging: 'Hanging',
  tabletop: 'Tabletop',
  ground: 'Ground',
  arch: 'Arch',
  seating: 'Seating',
};

export const CATEGORY_COLOR: Record<DecorCategory, string> = {
  hanging: 'bg-[#FFF1B8] text-[#5C3D12]',
  tabletop: 'bg-[#FBE4D8] text-[#7D3A22]',
  ground: 'bg-[#E1F2E4] text-[#285433]',
  arch: 'bg-[#ECE7FA] text-[#4C3B78]',
  seating: 'bg-[#FCE8B8] text-[#5C3A14]',
};

export function getTierFrameForCost(cost: number): {
  src: string;
  tierClass: string;
} {
  if (cost >= 60) return { src: UI_ASSETS.tierBerry, tierClass: 'cr-tier-berry' };
  if (cost >= 45) return { src: UI_ASSETS.tierButter, tierClass: 'cr-tier-butter' };
  if (cost >= 30) return { src: UI_ASSETS.tierCaramel, tierClass: 'cr-tier-caramel' };
  return { src: UI_ASSETS.tierPancake, tierClass: 'cr-tier-pancake' };
}

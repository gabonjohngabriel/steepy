import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { DayCyclePhase } from '@/shared/types';

export function CyclePhaseIcon({
  phase,
  className = 'h-3.5 w-3.5',
}: {
  phase: DayCyclePhase;
  className?: string;
}) {
  switch (phase) {
    case 'dawn':
      return <Sunrise className={`${className} text-[#E3935B]`} strokeWidth={2.5} />;
    case 'morning':
      return <Sun className={`${className} text-[#D9941E]`} strokeWidth={2.5} />;
    case 'afternoon':
      return <Sun className={`${className} text-[#D47452]`} strokeWidth={2.5} />;
    case 'sunset':
      return <Sunset className={`${className} text-[#D4625A]`} strokeWidth={2.5} />;
    case 'twilight':
      return <Moon className={`${className} text-[#8E86D8]`} strokeWidth={2.5} />;
    case 'night':
    default:
      return <Moon className={`${className} text-[#F6C453]`} strokeWidth={2.5} />;
  }
}

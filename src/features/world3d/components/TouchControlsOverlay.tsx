import { useCallback, useEffect, useRef, useState } from 'react';
import { Hand } from 'lucide-react';
import type { CourtyardStation, StationId } from '../engine/world25d';

export interface TouchControlsOverlayProps {
  disabled: boolean;
  nearestStation: CourtyardStation | null;
  onMove: (vec: { x: number; z: number }) => void;
  onInteract: (stationId: StationId) => void;
}

const COMPACT_STICK_SIZE = 88;
const COMPACT_KNOB_MAX_OFFSET = 24;
const REGULAR_STICK_SIZE = 96;
const REGULAR_KNOB_MAX_OFFSET = 26;

function useIsCompactViewport(): boolean {
  const getIsCompact = () => {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.innerWidth < 640 || window.innerHeight <= 500;
  };

  const [isCompact, setIsCompact] = useState<boolean>(getIsCompact);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const update = () => setIsCompact(getIsCompact());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isCompact;
}

function useIsCoarsePointer(): boolean {
  const [isCoarse, setIsCoarse] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(pointer: coarse)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(pointer: coarse)');
    const update = () => setIsCoarse(mq.matches);
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  return isCoarse;
}

export function TouchControlsOverlay({
  disabled,
  nearestStation,
  onMove,
  onInteract,
}: TouchControlsOverlayProps) {
  const isCoarsePointer = useIsCoarsePointer();
  const isCompactViewport = useIsCompactViewport();
  const stickSize = isCompactViewport ? COMPACT_STICK_SIZE : REGULAR_STICK_SIZE;
  const knobMaxOffset = isCompactViewport
    ? COMPACT_KNOB_MAX_OFFSET
    : REGULAR_KNOB_MAX_OFFSET;
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isActive, setIsActive] = useState(false);

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    setIsActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove({ x: 0, z: 0 });
  }, [onMove]);

  useEffect(() => {
    if (disabled || !isCoarsePointer) {
      resetStick();
    }
  }, [disabled, isCoarsePointer, resetStick]);

  useEffect(() => {
    return () => {
      onMove({ x: 0, z: 0 });
    };
  }, [onMove]);

  if (!isCoarsePointer || disabled) {
    return null;
  }

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(rect.width / 2, 1);

    let nx = (clientX - cx) / radius;
    let ny = (clientY - cy) / radius;
    const len = Math.hypot(nx, ny);
    if (len > 1) {
      nx /= len;
      ny /= len;
    }

    if (len < 0.12) {
      setKnobOffset({ x: 0, y: 0 });
      onMove({ x: 0, z: 0 });
      return;
    }

    setKnobOffset({
      x: nx * knobMaxOffset,
      y: ny * knobMaxOffset,
    });
    onMove({ x: nx, z: ny });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== null) return;
    e.stopPropagation();
    activePointerIdRef.current = e.pointerId;
    setIsActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unavailable
    }
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    resetStick();
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* Compact Espresso-Inked Virtual Thumbstick (Bottom-Left) */}
      <div
        ref={baseRef}
        role="application"
        aria-label="Virtual movement thumbstick"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={resetStick}
        style={{
          width: `${stickSize}px`,
          height: `${stickSize}px`,
          touchAction: 'none',
        }}
        className={`pointer-events-auto hud-safe-left absolute bottom-[calc(28px+var(--safe-bottom))] [@media(max-height:500px)]:bottom-[calc(18px+var(--safe-bottom))] flex items-center justify-center rounded-full border-[2.5px] border-[#241C18] bg-[#FBF6EC]/85 shadow-[0_4px_0_#241C18] backdrop-blur-xs transition-opacity ${
          isActive ? 'opacity-100' : 'opacity-85'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-full border-[1.5px] border-dashed border-[#241C18]/35"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 h-1.5 w-1.5 rounded-full bg-[#241C18]/35"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rounded-full bg-[#241C18]/35"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full bg-[#241C18]/35"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 h-1.5 w-1.5 rounded-full bg-[#241C18]/35"
        />

        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`pointer-events-none flex items-center justify-center rounded-full border-[2.5px] border-[#241C18] bg-[#F2B84B] shadow-[0_2px_0_#241C18] ${
            isCompactViewport ? 'h-10 w-10' : 'h-11 w-11'
          }`}
        >
          <span className="h-3.5 w-3.5 rounded-full border-[1.5px] border-[#241C18] bg-[#FBF6EC]" />
        </div>
      </div>

      {/* Contextual Station Action Button (Bottom-Right, roam/café mode only) */}
      {nearestStation && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInteract(nearestStation.id);
          }}
          style={{ touchAction: 'manipulation' }}
          aria-label={`Interact with ${nearestStation.label}`}
          className="pointer-events-auto hud-safe-right absolute bottom-[calc(28px+var(--safe-bottom))] [@media(max-height:500px)]:bottom-[calc(18px+var(--safe-bottom))] flex min-h-[44px] max-w-[min(180px,42vw)] cursor-pointer items-center gap-2 rounded-2xl border-[2.5px] border-[#241C18] bg-[#FBF6EC] px-3 py-2 text-left text-[#241C18] shadow-[0_4px_0_#241C18] active:translate-y-0.5 active:shadow-[0_2px_0_#241C18]"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#241C18] text-[#FBF6EC] shadow-[0_2px_0_#241C18]"
            style={{ backgroundColor: nearestStation.accentHex }}
          >
            <Hand className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <span className="truncate text-xs font-extrabold leading-tight">
            {nearestStation.label}
          </span>
        </button>
      )}
    </div>
  );
}

import { isSoundEnabled, registerFirstUnlockCallback } from './audioContext';
import { playSampleCue, preloadPriorityCues } from './samplePlayer';
import type { BreathPhase, GreetingVoice } from './types';

// Warm high-frequency SFX buffers after the player's first gesture.
registerFirstUnlockCallback(() => {
  preloadPriorityCues();
});

function shouldPlay(enabled?: boolean): boolean {
  return enabled === undefined ? isSoundEnabled() : enabled;
}

/** Gentle soft wooden tap */
export function playTapSound(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('tap');
}

/** Soft rising liquid pour droplet cue during hold-to-pour */
export function playPourSound(enabled?: boolean, fillProgress01 = 0.5): void {
  if (!shouldPlay(enabled)) return;
  const clamped = Math.max(0, Math.min(1, fillProgress01));
  playSampleCue('pour', {
    playbackRateOverride: 0.85 + clamped * 0.42,
    fillProgress01: clamped,
  });
}

/** Warm golden shimmer when pour hits the glowing steep sweet spot */
export function playSteepShimmer(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('steep_shimmer');
}

/** Crisp ceramic teacup clink when adding garnish or setting cup down */
export function playCupClink(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('cup_clink');
}

/** Calm harmonic tone cue for Cyclic Sigh / 4-7-8 / Box breathing phases */
export function playBreathTone(
  enabled?: boolean,
  phase: BreathPhase = 'inhale'
): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue(`breath_${phase}`);
}

/** Resonant singing-bowl breath cue alias */
export const playBreathCue = playBreathTone;

/** Joyful cozy chord when a woodland visitor receives their drink */
export function playOrderDelight(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('order_delight');
}

/** Bright encouraging chime when answering a Note/Schedule quiz correctly */
export function playQuizSuccess(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('quiz_success');
}

/** Gentle golden brass hotel service bell for Steepy Hotel Room Bells */
export function playRoomBell(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('room_bell');
}

/** Soft pillow-fluff puff + sparkle chime (+4 Beans) */
export function playFluffChime(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('fluff_chime');
}

/** Tactile wooden thock + sparkle when placing decor on a 3D anchor */
export function playDecorPlace(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('decor_place');
}

/** Calm, non-jarring two-note care chime */
export function playCareChime(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('care_chime');
}

/** Soft cozy courtyard footstep (pitch/gain randomized with cooldown) */
export function playFootstep(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('footstep');
}

/** Gentle wooden door / brass shop chime when switching views */
export function playDoorTransition(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('door_transition');
}

/** Tea leaves + kettle lid settle when loading a kettle */
export function playKettleLoad(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('kettle_load');
}

/** Soft warm chime when picking up a finished kettle cup */
export function playKettleReady(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('kettle_ready');
}

/** Brief cozy water rinse when washing a dirty mug at the sink */
export function playWaterWash(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('water_wash');
}

/** Soft muffled wooden toss for trash/remove/demolish */
export function playTrashSoft(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('trash_soft');
}

/** Cozy bean/coin clink on purchases or rewards */
export function playCoinGain(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('coin_gain');
}

/** Celebratory warm chime on claiming wellness milestones */
export function playMilestoneFanfare(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('milestone_fanfare');
}

/** Warm upgrade/construction chime for hotel & plot expansions */
export function playHotelUpgrade(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('hotel_upgrade');
}

/** Gentle non-punitive wooden thud for blocked/invalid/insufficient actions */
export function playSoftError(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('soft_error');
}

/** Subtle cozy pop when opening a modal */
export function playModalOpen(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('modal_open');
}

/** Subtle muted settle when closing a modal */
export function playModalClose(enabled?: boolean): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue('modal_close');
}

/** Single warm greeting chirp when owl or guest dialogue opens */
export function playGreetingChirp(
  enabled?: boolean,
  voice: GreetingVoice = 'guest'
): void {
  if (!shouldPlay(enabled)) return;
  playSampleCue(voice === 'owl' ? 'greeting_owl' : 'greeting_guest');
}

/** Legacy-friendly aliases */
export const playBrewChime = playOrderDelight;
export const playDecorChime = playDecorPlace;

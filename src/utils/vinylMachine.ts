import type { VinylPhase } from '../types';

export type VinylEvent =
  | { type: 'PLAY' }
  | { type: 'EJECT_COMPLETE' }
  | { type: 'PAUSE' }
  | { type: 'STOP' }
  | { type: 'TRACK_CHANGE' };

export const VINYL_EJECT_DURATION_MS = 620;
export const VINYL_STOW_DURATION_MS = 460;

/**
 * 3-stage LP animation state machine: idle -> ejecting -> spinning.
 * Prevents overlapping transitions when rapidly toggling play/pause or swapping tracks.
 */
export function nextVinylPhase(current: VinylPhase, event: VinylEvent): VinylPhase {
  switch (event.type) {
    case 'PLAY':
      if (current === 'idle') return 'ejecting';
      if (current === 'ejecting') return 'ejecting';
      return 'spinning';
    case 'EJECT_COMPLETE':
      return current === 'ejecting' ? 'spinning' : current;
    case 'PAUSE':
      // Pause returns the tonearm and slides the LP cleanly back inside the album cover sleeve.
      return 'idle';
    case 'STOP':
    case 'TRACK_CHANGE':
      return 'idle';
    default:
      return current;
  }
}

export function shouldTonearmEngage(phase: VinylPhase, isPlaying: boolean): boolean {
  return phase === 'spinning' && isPlaying;
}

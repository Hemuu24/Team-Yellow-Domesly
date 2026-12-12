import type { Lang } from '../types';

// Phase 2 (Whisper) plugs in here: make listenOnce record from the mic and
// return the transcript, then set VOICE_AVAILABLE to true. The Record screen
// already feeds that transcript into the parser and confirm card.
export const VOICE_AVAILABLE: boolean = false;

export async function listenOnce(_lang: Lang): Promise<string> {
  throw new Error('Voice input is added in phase 2');
}

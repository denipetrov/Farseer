/** The LFG views' message keys worked out from data: a listing type's name, a refusal's words */
import { ApiError } from '@/api/errors';
import type { ListingType } from '@/api/lfg';
import type { MessageKey } from '@/i18n/messages';

/** "Mythic+", "Raid"… */
export const typeKey = (type: ListingType) => `lfg.type.${type}` as MessageKey;

/** Soulseeker's refusals, in words: by status (409: full, asked already, too many) */
export function lfgErrorKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'lfg.error.gone';
    if (error.status === 409) return 'lfg.error.conflict';
    if (error.status === 422) return 'lfg.error.rejected';
    if (error.status === 403) return 'lfg.error.forbidden';
    if (error.status === 429) return 'lfg.error.busy';
  }
  return 'lfg.error.failed';
}

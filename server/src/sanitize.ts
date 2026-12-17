export const VALID_OCCASIONS = ['love', 'album', 'new-year', 'birthday', 'friendship'] as const;
export type OccasionId = (typeof VALID_OCCASIONS)[number];

export const VALID_SHARE_ID_RE = /^[a-zA-Z0-9_-]{6,32}$/;
const MAX_CARD_JSON_BYTES = 950000;

export function isValidOccasion(value: unknown): value is OccasionId {
  return typeof value === 'string' && (VALID_OCCASIONS as readonly string[]).includes(value);
}

/** Strips prototype keys & undefined fields and validates JSON byte budget. */
export function cleanCardPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Card payload must be an object.');
  }
  const serialized = JSON.stringify(raw, (key, val) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return val;
  });
  if (!serialized) {
    throw new Error('Invalid card payload.');
  }
  if (Buffer.byteLength(serialized, 'utf8') > MAX_CARD_JSON_BYTES) {
    throw new Error('Card payload exceeds 950 KB limit.');
  }
  const parsed = JSON.parse(serialized) as Record<string, unknown>;
  if (!isValidOccasion(parsed.occasion)) {
    throw new Error('Card occasion must be one of love, album, new-year, birthday, friendship.');
  }
  return parsed;
}

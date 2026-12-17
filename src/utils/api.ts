import { OccasionId, PassportCardData } from '../types/card';
import { AiLanguage, RefineMood, SuggestMode } from '../data/aiPersonas';
import { UserWorkspace } from './auth';
import { sanitizeCardData } from './share';

export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return raw ? raw.trim().replace(/\/+$/, '') : '';
}

export function isBackendConfigured(): boolean {
  return Boolean(getApiBaseUrl());
}

export class BackendUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

const WORKSPACE_TIMEOUT_MS = 10000;
const UPLOAD_TIMEOUT_MS = 45000;

async function fetchBackend(
  url: string,
  init: RequestInit = {},
  timeoutMs = WORKSPACE_TIMEOUT_MS,
  treatNetworkErrorAsUnavailable = true,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (treatNetworkErrorAsUnavailable) {
      throw new BackendUnavailableError(
        err instanceof Error ? err.message : 'Backend service is currently unreachable.',
      );
    }
    throw new Error(
      'Backend server (Render) abhi wake up ho raha hai ya unreachable hai — 30 sec baad dobara try karein.',
    );
  }
}

export async function backendUploadPhoto(
  idToken: string,
  dataUrl: string,
  label = 'card-photo',
): Promise<{ fileId: string; photoUrl: string }> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new BackendUnavailableError('Backend API URL is not configured.');
  }
  const res = await fetchBackend(
    `${baseUrl}/api/photos/upload`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ dataUrl, label }),
    },
    UPLOAD_TIMEOUT_MS,
    false,
  );
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `Photo upload failed (${res.status}).`);
    if (res.status === 503) throw new BackendUnavailableError(msg);
    throw new Error(msg);
  }
  const payload = (await res.json()) as { fileId: string; photoUrl: string };
  const photoUrl = payload.photoUrl.startsWith('/')
    ? `${baseUrl}${payload.photoUrl}`
    : payload.photoUrl;
  return { fileId: payload.fileId, photoUrl };
}

export async function backendLoadWorkspace(idToken: string): Promise<UserWorkspace> {
  const baseUrl = getApiBaseUrl();
  const res = await fetchBackend(`${baseUrl}/api/workspace`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `Workspace load failed (${res.status}).`);
    if (res.status === 503) throw new BackendUnavailableError(msg);
    throw new Error(msg);
  }
  const raw = (await res.json()) as {
    activeOccasion?: OccasionId;
    cards?: Record<string, unknown>;
  };
  const cards: Partial<Record<OccasionId, PassportCardData>> = {};
  if (raw.cards && typeof raw.cards === 'object') {
    for (const [k, v] of Object.entries(raw.cards)) {
      cards[k as OccasionId] = sanitizeCardData(v);
    }
  }
  return {
    activeOccasion: raw.activeOccasion || 'love',
    cards,
  };
}

export async function backendSaveCard(idToken: string, card: PassportCardData): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const sanitized = sanitizeCardData(card);
  const res = await fetchBackend(`${baseUrl}/api/workspace/cards/${encodeURIComponent(sanitized.occasion)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ card: sanitized }),
  });
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `Failed to save card (${res.status}).`);
    if (res.status === 503) throw new BackendUnavailableError(msg);
    throw new Error(msg);
  }
}

export async function backendSaveActiveOccasion(
  idToken: string,
  occasion: OccasionId,
): Promise<void> {
  const baseUrl = getApiBaseUrl();
  const res = await fetchBackend(`${baseUrl}/api/workspace/occasion`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ occasion }),
  });
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `Failed to save occasion (${res.status}).`);
    if (res.status === 503) throw new BackendUnavailableError(msg);
    throw new Error(msg);
  }
}

export async function backendCreateShare(
  idToken: string,
  card: PassportCardData,
): Promise<{ shareId: string; url: string }> {
  const baseUrl = getApiBaseUrl();
  const sanitized = sanitizeCardData(card);
  const res = await fetchBackend(`${baseUrl}/api/shares`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ card: sanitized }),
  });
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `Failed to create share link (${res.status}).`);
    if (res.status === 503) throw new BackendUnavailableError(msg);
    throw new Error(msg);
  }
  const data = (await res.json()) as { shareId: string };
  return {
    shareId: data.shareId,
    url: `${window.location.origin}/?id=${data.shareId}`,
  };
}

export async function backendLoadShare(shareId: string): Promise<PassportCardData | null> {
  const baseUrl = getApiBaseUrl();
  const res = await fetchBackend(`${baseUrl}/api/shares/${encodeURIComponent(shareId)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `Failed to load shared card (${res.status}).`);
    if (res.status === 503) throw new BackendUnavailableError(msg);
    throw new Error(msg);
  }
  const data = (await res.json()) as { card?: unknown };
  return data.card ? sanitizeCardData(data.card) : null;
}

const AI_TIMEOUT_MS = 50000;

export async function backendAiSuggest(
  idToken: string,
  params: {
    occasion: OccasionId;
    mode: SuggestMode;
    language: AiLanguage;
    recipientName?: string;
    senderName?: string;
    pageContext?: string;
  },
): Promise<{
  suggestions: string[];
  modelUsed: string;
  personaName: string;
  personaRole: string;
}> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error('Backend URL (VITE_API_BASE_URL) is not configured.');
  }
  const res = await fetchBackend(
    `${baseUrl}/api/ai/suggest`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    },
    AI_TIMEOUT_MS,
    false,
  );
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `AI suggestion failed (${res.status}).`);
    throw new Error(msg);
  }
  return (await res.json()) as {
    suggestions: string[];
    modelUsed: string;
    personaName: string;
    personaRole: string;
  };
}

export async function backendAiRefine(
  idToken: string,
  params: {
    occasion: OccasionId;
    rawThought: string;
    mood: RefineMood;
    intensity: 1 | 2 | 3;
    language: AiLanguage;
    recipientName?: string;
    senderName?: string;
    previousOutput?: string;
  },
): Promise<{
  text: string;
  modelUsed: string;
  personaName: string;
  personaRole: string;
}> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error('Backend URL (VITE_API_BASE_URL) is not configured.');
  }
  const res = await fetchBackend(
    `${baseUrl}/api/ai/refine`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    },
    AI_TIMEOUT_MS,
    false,
  );
  if (!res.ok) {
    const msg = await parseErrorMessage(res, `AI refinement failed (${res.status}).`);
    throw new Error(msg);
  }
  return (await res.json()) as {
    text: string;
    modelUsed: string;
    personaName: string;
    personaRole: string;
  };
}

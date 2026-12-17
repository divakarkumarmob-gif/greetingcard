import crypto from 'node:crypto';
import { AppConfig } from './config.js';

export interface TelegramUploadInput {
  buffer: Buffer;
  mime: string;
  ext: string;
  uid: string;
  email: string;
  displayName: string;
  label?: string;
}

export interface TelegramStorageService {
  isConfigured: () => boolean;
  uploadPhoto: (input: TelegramUploadInput) => Promise<{ fileId: string }>;
  fetchPhoto: (fileId: string) => Promise<{ buffer: Buffer; contentType: string }>;
}

const VALID_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i;
export const VALID_TG_FILE_ID_RE = /^[A-Za-z0-9_-]{20,200}$/;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

function hasMatchingImageMagicBytes(buf: Buffer, kind: 'jpeg' | 'png' | 'webp'): boolean {
  if (kind === 'jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (kind === 'png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export function parseImageDataUrl(dataUrl: unknown): { buffer: Buffer; mime: string; ext: string } {
  if (typeof dataUrl !== 'string') {
    throw new Error('Image dataUrl is required.');
  }
  const match = dataUrl.trim().match(VALID_DATA_IMAGE_RE);
  if (!match) {
    throw new Error('Invalid image format. Only JPEG, PNG, and WebP base64 images are allowed.');
  }

  const rawExt = match[1].toLowerCase();
  const kind: 'jpeg' | 'png' | 'webp' =
    rawExt === 'png' ? 'png' : rawExt === 'webp' ? 'webp' : 'jpeg';
  const ext = kind === 'jpeg' ? 'jpg' : kind;
  const mime = kind === 'jpeg' ? 'image/jpeg' : kind === 'png' ? 'image/png' : 'image/webp';

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image size must be between 1 byte and 8 MB.');
  }
  if (!hasMatchingImageMagicBytes(buffer, kind)) {
    throw new Error('Image binary header does not match its declared MIME type.');
  }

  return { buffer, mime, ext };
}

function inferImageContentType(filePath: string, fallbackType: string | null): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (fallbackType && fallbackType.startsWith('image/')) return fallbackType;
  return 'image/jpeg';
}

export function createTelegramStorageService(config: AppConfig): TelegramStorageService {
  const isConfigured = () => Boolean(config.tgBotToken && config.tgChatId);

  const uploadPhoto = async (input: TelegramUploadInput): Promise<{ fileId: string }> => {
    if (!isConfigured()) {
      throw new Error('Telegram photo storage is not configured on backend.');
    }

    const cleanLabel = (input.label || 'card-photo').replace(/[\r\n]/g, ' ').slice(0, 60);
    const cleanName = (input.displayName || 'User').replace(/[\r\n]/g, ' ').slice(0, 48);
    const cleanEmail = (input.email || 'no-email').replace(/[\r\n]/g, ' ').slice(0, 80);

    // Strictly store non-sensitive identity metadata only (never passwords).
    const caption = [
      'Greeting Card Photo',
      `User: ${cleanName} (${cleanEmail})`,
      `UID: ${input.uid}`,
      `Slot: ${cleanLabel}`,
      `Uploaded: ${new Date().toISOString()}`,
    ].join('\n');

    const fileName = `card_${input.uid.slice(0, 8)}_${crypto.randomBytes(4).toString('hex')}.${input.ext}`;
    const form = new FormData();
    form.append('chat_id', config.tgChatId);
    form.append('caption', caption);
    form.append('document', new Blob([new Uint8Array(input.buffer)], { type: input.mime }), fileName);

    const res = await fetch(`${config.tgApiBase}/bot${config.tgBotToken}/sendDocument`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      throw new Error(`Telegram upload rejected with status ${res.status}.`);
    }

    const payload = (await res.json()) as {
      ok?: boolean;
      description?: string;
      result?: {
        document?: { file_id?: string };
        photo?: Array<{ file_id?: string }>;
      };
    };

    const fileId =
      payload.result?.document?.file_id ||
      payload.result?.photo?.[payload.result.photo.length - 1]?.file_id;

    if (!payload.ok || !fileId || !VALID_TG_FILE_ID_RE.test(fileId)) {
      throw new Error(payload.description || 'Telegram did not return a valid file_id.');
    }

    return { fileId };
  };

  const fetchPhoto = async (
    fileId: string,
  ): Promise<{ buffer: Buffer; contentType: string }> => {
    if (!isConfigured()) {
      throw new Error('Telegram photo storage is not configured on backend.');
    }
    if (!VALID_TG_FILE_ID_RE.test(fileId)) {
      throw new Error('Invalid photo file identifier.');
    }

    const metaRes = await fetch(
      `${config.tgApiBase}/bot${config.tgBotToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(10000) },
    );

    if (!metaRes.ok) {
      throw new Error(`Photo lookup failed with status ${metaRes.status}.`);
    }

    const metaPayload = (await metaRes.json()) as {
      ok?: boolean;
      result?: { file_path?: string };
    };

    const filePath = metaPayload.result?.file_path;
    if (!metaPayload.ok || !filePath || filePath.includes('..') || filePath.includes('?')) {
      throw new Error('Photo could not be located on Telegram.');
    }

    const safePath = filePath.replace(/^\/+/, '');
    const fileRes = await fetch(
      `${config.tgApiBase}/file/bot${config.tgBotToken}/${safePath}`,
      { signal: AbortSignal.timeout(20000) },
    );

    if (!fileRes.ok) {
      throw new Error(`Photo download failed with status ${fileRes.status}.`);
    }

    const arrayBuf = await fileRes.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      contentType: inferImageContentType(safePath, fileRes.headers.get('content-type')),
    };
  };

  return { isConfigured, uploadPhoto, fetchPhoto };
}

import crypto from 'node:crypto';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { AppConfig } from './config.js';
import { FirebaseBackendServices, VerifiedUser } from './firebaseAdmin.js';
import {
  AiLanguage,
  GeminiAiService,
  RefineMood,
  SuggestMode,
} from './gemini.js';
import { cleanCardPayload, isValidOccasion, VALID_SHARE_ID_RE } from './sanitize.js';
import {
  parseImageDataUrl,
  TelegramStorageService,
  VALID_TG_FILE_ID_RE,
} from './telegram.js';

interface AuthedRequest extends Request {
  authUser?: VerifiedUser;
}

export interface ServerDependencies {
  config: AppConfig;
  firebase: FirebaseBackendServices;
  telegram: TelegramStorageService;
  gemini: GeminiAiService;
}

function randomShareId(length = 8): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function resolvePublicBaseUrl(req: Request, configuredBase: string): string {
  if (configuredBase) return configuredBase;
  const host = req.get('host');
  if (!host) return '';
  return `${req.protocol}://${host}`;
}

export function createBackendApp(deps: ServerDependencies) {
  const { config, firebase, telegram, gemini } = deps;
  const app = express();

  // Render sits behind a reverse proxy terminating TLS
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.allowedOrigins.length === 0 || config.allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  const apiLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 200,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });

  const uploadLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 40,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });

  const aiLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });

  const jsonBodyLimit = express.json({ limit: '1mb' });
  const uploadJsonLimit = express.json({ limit: '12mb' });

  const requireAuth = async (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.get('authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    try {
      req.authUser = await firebase.verifyIdToken(match[1].trim());
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
  };

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      telegramConfigured: telegram.isConfigured(),
      firestoreAdminConfigured: firebase.workspaceStore.isConfigured(),
      authVerifierConfigured: firebase.isAuthConfigured(),
      aiConfigured: gemini.isConfigured(),
    });
  });

  app.post(
    '/api/photos/upload',
    uploadLimiter,
    uploadJsonLimit,
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        if (!telegram.isConfigured()) {
          res.status(503).json({
            error: 'Telegram Bot photo storage is not configured on backend (.env TG_BOT_TOKEN / TG_CHAT_ID).',
          });
          return;
        }

        const { dataUrl, label } = (req.body || {}) as { dataUrl?: unknown; label?: unknown };
        const parsed = parseImageDataUrl(dataUrl);
        const user = req.authUser!;

        const { fileId } = await telegram.uploadPhoto({
          buffer: parsed.buffer,
          mime: parsed.mime,
          ext: parsed.ext,
          uid: user.uid,
          email: user.email,
          displayName: user.name,
          label: typeof label === 'string' ? label : 'card-photo',
        });

        const baseUrl = resolvePublicBaseUrl(req, config.publicBaseUrl);
        const photoUrl = baseUrl ? `${baseUrl}/api/photos/${fileId}` : `/api/photos/${fileId}`;
        res.status(201).json({ fileId, photoUrl });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Photo upload failed.';
        const status =
          message.includes('Invalid image') ||
          message.includes('Image') ||
          message.includes('size')
            ? 400
            : 502;
        res.status(status).json({ error: message });
      }
    },
  );

  app.get('/api/photos/:fileId', apiLimiter, async (req, res) => {
    const fileId = typeof req.params.fileId === 'string' ? req.params.fileId : '';
    if (!VALID_TG_FILE_ID_RE.test(fileId)) {
      res.status(400).json({ error: 'Invalid photo identifier.' });
      return;
    }
    try {
      const { buffer, contentType } = await telegram.fetchPhoto(fileId);
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      res.send(buffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch photo.';
      const status = message.includes('not configured') ? 503 : 404;
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/workspace', apiLimiter, requireAuth, async (req: AuthedRequest, res) => {
    if (!firebase.workspaceStore.isConfigured()) {
      res.status(503).json({ error: 'Firestore Admin is not configured on backend.' });
      return;
    }
    try {
      const ws = await firebase.workspaceStore.loadWorkspace(req.authUser!.uid);
      res.json(ws);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load workspace.' });
    }
  });

  app.put(
    '/api/workspace/cards/:occasion',
    apiLimiter,
    jsonBodyLimit,
    requireAuth,
    async (req: AuthedRequest, res) => {
      if (!firebase.workspaceStore.isConfigured()) {
        res.status(503).json({ error: 'Firestore Admin is not configured on backend.' });
        return;
      }
      const occasion = req.params.occasion;
      if (!isValidOccasion(occasion)) {
        res.status(400).json({ error: 'Invalid occasion parameter.' });
        return;
      }
      try {
        const cleaned = cleanCardPayload(req.body?.card);
        if (cleaned.occasion !== occasion) {
          res.status(400).json({ error: 'Card occasion mismatch.' });
          return;
        }
        await firebase.workspaceStore.saveCard(req.authUser!.uid, occasion, cleaned);
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid card payload.' });
      }
    },
  );

  app.put(
    '/api/workspace/occasion',
    apiLimiter,
    jsonBodyLimit,
    requireAuth,
    async (req: AuthedRequest, res) => {
      if (!firebase.workspaceStore.isConfigured()) {
        res.status(503).json({ error: 'Firestore Admin is not configured on backend.' });
        return;
      }
      const occasion = req.body?.occasion;
      if (!isValidOccasion(occasion)) {
        res.status(400).json({ error: 'Invalid occasion value.' });
        return;
      }
      try {
        await firebase.workspaceStore.saveActiveOccasion(req.authUser!.uid, occasion);
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save occasion.' });
      }
    },
  );

  app.post('/api/shares', apiLimiter, jsonBodyLimit, requireAuth, async (req: AuthedRequest, res) => {
    if (!firebase.workspaceStore.isConfigured()) {
      res.status(503).json({ error: 'Firestore Admin is not configured on backend.' });
      return;
    }
    try {
      const cleaned = cleanCardPayload(req.body?.card);
      const occasion = cleaned.occasion;
      if (!isValidOccasion(occasion)) {
        res.status(400).json({ error: 'Invalid card occasion.' });
        return;
      }
      const shareId = randomShareId(8);
      await firebase.workspaceStore.createShareCard(req.authUser!.uid, shareId, occasion, cleaned);
      res.status(201).json({ shareId });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create share link.' });
    }
  });

  app.get('/api/shares/:shareId', apiLimiter, async (req, res) => {
    if (!firebase.workspaceStore.isConfigured()) {
      res.status(503).json({ error: 'Firestore Admin is not configured on backend.' });
      return;
    }
    const shareId = typeof req.params.shareId === 'string' ? req.params.shareId : '';
    if (!VALID_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share ID.' });
      return;
    }
    try {
      const card = await firebase.workspaceStore.loadShareCard(shareId);
      if (!card) {
        res.status(404).json({ error: 'Shared card not found.' });
        return;
      }
      res.json({ shareId, card });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load shared card.' });
    }
  });

  const VALID_SUGGEST_MODES = new Set<SuggestMode>(['romantic', 'pickup', 'shayari', 'caption', 'wishes']);
  const VALID_REFINE_MOODS = new Set<RefineMood>([
    'more_romantic',
    'deep_emotional',
    'flirty_pickup',
    'poetic_shayari',
    'playful_funny',
    'short_sweet',
  ]);
  const VALID_LANGUAGES = new Set<AiLanguage>(['hinglish', 'english', 'hindi']);

  app.post('/api/ai/suggest', aiLimiter, jsonBodyLimit, requireAuth, async (req, res) => {
    if (!gemini.isConfigured()) {
      res.status(503).json({
        error: 'Gemini AI Agent is not configured on backend (missing GEMINI_API_KEY).',
      });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const occasion = isValidOccasion(body.occasion) ? body.occasion : 'love';
    const mode: SuggestMode = VALID_SUGGEST_MODES.has(body.mode as SuggestMode)
      ? (body.mode as SuggestMode)
      : 'romantic';
    const language: AiLanguage = VALID_LANGUAGES.has(body.language as AiLanguage)
      ? (body.language as AiLanguage)
      : 'hinglish';

    try {
      const result = await gemini.suggestForPage({
        occasion,
        mode,
        language,
        recipientName: typeof body.recipientName === 'string' ? body.recipientName : undefined,
        senderName: typeof body.senderName === 'string' ? body.senderName : undefined,
        pageContext: typeof body.pageContext === 'string' ? body.pageContext : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'AI suggestion request failed.',
      });
    }
  });

  app.post('/api/ai/refine', aiLimiter, jsonBodyLimit, requireAuth, async (req, res) => {
    if (!gemini.isConfigured()) {
      res.status(503).json({
        error: 'Gemini AI Agent is not configured on backend (missing GEMINI_API_KEY).',
      });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const rawThought = typeof body.rawThought === 'string' ? body.rawThought.trim() : '';
    if (!rawThought) {
      res.status(400).json({ error: 'Please write your thought (mann ki baat) first.' });
      return;
    }
    const occasion = isValidOccasion(body.occasion) ? body.occasion : 'love';
    const mood: RefineMood = VALID_REFINE_MOODS.has(body.mood as RefineMood)
      ? (body.mood as RefineMood)
      : 'more_romantic';
    const rawIntensity = Number(body.intensity);
    const intensity: 1 | 2 | 3 = rawIntensity === 1 ? 1 : rawIntensity === 3 ? 3 : 2;
    const language: AiLanguage = VALID_LANGUAGES.has(body.language as AiLanguage)
      ? (body.language as AiLanguage)
      : 'hinglish';

    try {
      const result = await gemini.refineThought({
        occasion,
        rawThought,
        mood,
        intensity,
        language,
        recipientName: typeof body.recipientName === 'string' ? body.recipientName : undefined,
        senderName: typeof body.senderName === 'string' ? body.senderName : undefined,
        previousOutput: typeof body.previousOutput === 'string' ? body.previousOutput : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'AI refinement request failed.',
      });
    }
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message === 'Origin not allowed by CORS') {
      res.status(403).json({ error: 'Origin not allowed.' });
      return;
    }
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  return app;
}

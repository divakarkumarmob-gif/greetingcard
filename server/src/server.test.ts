import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createBackendApp } from './app.js';
import { AppConfig } from './config.js';
import { FirebaseBackendServices, WorkspaceStore } from './firebaseAdmin.js';
import { createGeminiAiService } from './gemini.js';
import { OccasionId } from './sanitize.js';
import { createTelegramStorageService } from './telegram.js';

const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z0AAAAASUVORK5CYII=';
const PNG_1X1_BUFFER = Buffer.from(PNG_1X1_BASE64, 'base64');
const PNG_DATA_URL = `data:image/png;base64,${PNG_1X1_BASE64}`;
const VALID_MOCK_FILE_ID = 'BQACAgUAAxkBAAIBCmZtestFileId1234567890';
const SECRET_BOT_TOKEN = '999999:TEST_SECRET_BOT_TOKEN_NEVER_LEAK';

function createMemoryWorkspaceStore(): WorkspaceStore {
  const users = new Map<string, { activeOccasion: OccasionId; cards: Partial<Record<OccasionId, Record<string, unknown>>> }>();
  const shares = new Map<string, Record<string, unknown>>();

  return {
    isConfigured: () => true,
    loadWorkspace: async (uid) => users.get(uid) ?? { activeOccasion: 'love', cards: {} },
    saveCard: async (uid, occasion, card) => {
      const existing = users.get(uid) ?? { activeOccasion: occasion, cards: {} };
      existing.activeOccasion = occasion;
      existing.cards[occasion] = card;
      users.set(uid, existing);
    },
    saveActiveOccasion: async (uid, occasion) => {
      const existing = users.get(uid) ?? { activeOccasion: occasion, cards: {} };
      existing.activeOccasion = occasion;
      users.set(uid, existing);
    },
    createShareCard: async (_uid, shareId, _occasion, card) => {
      shares.set(shareId, card);
    },
    loadShareCard: async (shareId) => shares.get(shareId) ?? null,
  };
}

test('Greeting Card backend API security, Telegram proxy, and workspace routes', async (t) => {
  let capturedCaption = '';
  let capturedMultipartBody = '';

  // Local mock Telegram Bot API server
  const tgServer = http.createServer((req, res) => {
    const url = req.url || '';
    if (url === `/bot${SECRET_BOT_TOKEN}/sendDocument` && req.method === 'POST') {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        capturedMultipartBody = Buffer.concat(chunks).toString('utf8');
        const capMatch = capturedMultipartBody.match(/name="caption"\r\n\r\n([\s\S]*?)\r\n--/);
        capturedCaption = capMatch ? capMatch[1] : '';
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: true,
            result: { document: { file_id: VALID_MOCK_FILE_ID } },
          }),
        );
      });
      return;
    }

    if (
      url === `/bot${SECRET_BOT_TOKEN}/getFile?file_id=${encodeURIComponent(VALID_MOCK_FILE_ID)}` &&
      req.method === 'GET'
    ) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, result: { file_path: 'documents/test_photo.png' } }));
      return;
    }

    if (url === `/file/bot${SECRET_BOT_TOKEN}/documents/test_photo.png` && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      res.end(PNG_1X1_BUFFER);
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => tgServer.listen(0, '127.0.0.1', resolve));
  const tgAddr = tgServer.address() as { port: number };

  const config: AppConfig = {
    port: 0,
    publicBaseUrl: '',
    allowedOrigins: ['https://gretting-card-a44d1.web.app'],
    firebaseProjectId: 'gretting-card-a44d1',
    firebaseServiceAccountJson: '',
    firebaseClientEmail: '',
    firebasePrivateKey: '',
    tgBotToken: SECRET_BOT_TOKEN,
    tgChatId: '-1001234567890',
    tgApiBase: `http://127.0.0.1:${tgAddr.port}`,
    geminiApiKey: '',
    geminiModels: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
  };

  const attemptedModels: string[] = [];
  let capturedSystemInstruction = '';
  const gemini = createGeminiAiService(config, {
    generateText: async ({ model, systemInstruction, prompt }) => {
      attemptedModels.push(model);
      capturedSystemInstruction = systemInstruction;
      // Simulate primary model (3.8-flash) failing -> seamless fallback to 3.6-flash!
      if (model === 'gemini-3.8-flash') {
        throw new Error('429 quota exceeded on 3.8-flash');
      }
      if (prompt.includes('Mann ki baat')) {
        return 'Tumhare bina har shaam adhoori si lagti hai, meri har dua me sirf tumhara naam hota hai.';
      }
      return JSON.stringify([
        'Chaand bhi sharma jaaye jab tum muskurati ho.',
        'Tum sirf meri pasand nahi, meri har subah ki pehli dua ho.',
        'Kya waqt thoda ruk sakta hai jab tum paas hoti ho?',
      ]);
    },
  });

  const firebase: FirebaseBackendServices = {
    isAuthConfigured: () => true,
    verifyIdToken: async (token) => {
      if (token === 'valid-user-a-token') {
        return { uid: 'uid_user_a', email: 'usera@example.com', name: 'User A' };
      }
      throw new Error('Invalid token');
    },
    workspaceStore: createMemoryWorkspaceStore(),
  };

  const app = createBackendApp({
    config,
    firebase,
    telegram: createTelegramStorageService(config),
    gemini,
  });

  const apiServer = http.createServer(app);
  await new Promise<void>((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
  const apiAddr = apiServer.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${apiAddr.port}`;

  t.after(async () => {
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => tgServer.close(() => resolve()));
  });

  // 1. Health endpoint
  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as Record<string, unknown>;
  assert.deepEqual(healthJson, {
    ok: true,
    telegramConfigured: true,
    firestoreAdminConfigured: true,
    authVerifierConfigured: true,
    aiConfigured: true,
  });

  // 2. Unauthenticated requests must be rejected with 401
  const unauthUpload = await fetch(`${baseUrl}/api/photos/upload`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ dataUrl: PNG_DATA_URL }),
  });
  assert.equal(unauthUpload.status, 401);

  const unauthWs = await fetch(`${baseUrl}/api/workspace`);
  assert.equal(unauthWs.status, 401);

  const unauthShare = await fetch(`${baseUrl}/api/shares`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ card: { occasion: 'love' } }),
  });
  assert.equal(unauthShare.status, 401);

  // 3. Reject spoofed non-PNG payload with valid auth
  const spoofedDataUrl = `data:image/png;base64,${Buffer.from('<html><script>alert(1)</script></html>').toString('base64')}`;
  const spoofRes = await fetch(`${baseUrl}/api/photos/upload`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-user-a-token',
    },
    body: JSON.stringify({ dataUrl: spoofedDataUrl }),
  });
  assert.equal(spoofRes.status, 400);

  // 4. Valid PNG upload via authenticated user uploads to Telegram Bot & returns proxy URL
  const uploadRes = await fetch(`${baseUrl}/api/photos/upload`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-user-a-token',
    },
    body: JSON.stringify({ dataUrl: PNG_DATA_URL, label: 'Sender Photo' }),
  });
  assert.equal(uploadRes.status, 201);
  const uploadJson = (await uploadRes.json()) as { fileId: string; photoUrl: string };
  assert.equal(uploadJson.fileId, VALID_MOCK_FILE_ID);
  assert.equal(uploadJson.photoUrl, `${baseUrl}/api/photos/${VALID_MOCK_FILE_ID}`);
  assert.ok(!uploadJson.photoUrl.includes(SECRET_BOT_TOKEN));
  assert.ok(capturedCaption.includes('usera@example.com'));
  assert.ok(capturedCaption.includes('uid_user_a'));
  assert.ok(!capturedCaption.toLowerCase().includes('password'));

  // 5. Reject invalid fileId and proxy valid fileId cleanly
  const badPhotoRes = await fetch(`${baseUrl}/api/photos/bad..id`);
  assert.equal(badPhotoRes.status, 400);

  const photoRes = await fetch(uploadJson.photoUrl);
  assert.equal(photoRes.status, 200);
  assert.equal(photoRes.headers.get('content-type'), 'image/png');
  assert.equal(photoRes.headers.get('x-content-type-options'), 'nosniff');
  const downloaded = Buffer.from(await photoRes.arrayBuffer());
  assert.deepEqual(downloaded, PNG_1X1_BUFFER);

  // 6. Workspace & Share round-trip
  const cardPayload = {
    occasion: 'album',
    loveDetails: { coverHeading: 'Telegram Album A', senderPhoto: uploadJson.photoUrl },
  };
  const saveRes = await fetch(`${baseUrl}/api/workspace/cards/album`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-user-a-token',
    },
    body: JSON.stringify({ card: cardPayload }),
  });
  assert.equal(saveRes.status, 200);

  const wsRes = await fetch(`${baseUrl}/api/workspace`, {
    headers: { authorization: 'Bearer valid-user-a-token' },
  });
  assert.equal(wsRes.status, 200);
  const wsJson = (await wsRes.json()) as { activeOccasion: string; cards: Record<string, { loveDetails: { coverHeading: string } }> };
  assert.equal(wsJson.activeOccasion, 'album');
  assert.equal(wsJson.cards.album.loveDetails.coverHeading, 'Telegram Album A');

  const shareCreateRes = await fetch(`${baseUrl}/api/shares`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-user-a-token',
    },
    body: JSON.stringify({ card: cardPayload }),
  });
  assert.equal(shareCreateRes.status, 201);
  const shareCreated = (await shareCreateRes.json()) as { shareId: string };
  assert.match(shareCreated.shareId, /^[a-z2-9]{8}$/);

  const shareFetchRes = await fetch(`${baseUrl}/api/shares/${shareCreated.shareId}`);
  assert.equal(shareFetchRes.status, 200);
  const shareFetched = (await shareFetchRes.json()) as { card: { loveDetails: { senderPhoto: string } } };
  assert.equal(shareFetched.card.loveDetails.senderPhoto, uploadJson.photoUrl);

  const badShareRes = await fetch(`${baseUrl}/api/shares/!!bad!!`);
  assert.equal(badShareRes.status, 400);

  // 7. AI Writing Agent: auth required, model fallback (3.8-flash -> 3.6-flash), personas & fine-tune
  const unauthAi = await fetch(`${baseUrl}/api/ai/suggest`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ occasion: 'love', mode: 'romantic' }),
  });
  assert.equal(unauthAi.status, 401);

  const suggestRes = await fetch(`${baseUrl}/api/ai/suggest`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-user-a-token',
    },
    body: JSON.stringify({
      occasion: 'love',
      mode: 'pickup',
      language: 'hinglish',
      recipientName: 'Ananya',
    }),
  });
  assert.equal(suggestRes.status, 200);
  const suggestJson = (await suggestRes.json()) as {
    suggestions: string[];
    modelUsed: string;
    personaName: string;
  };
  assert.equal(suggestJson.suggestions.length, 3);
  assert.equal(suggestJson.modelUsed, 'gemini-3.6-flash');
  assert.ok(suggestJson.personaName.includes('Aarav'));
  assert.ok(capturedSystemInstruction.includes('Aarav'));
  assert.deepEqual(attemptedModels.slice(0, 2), ['gemini-3.8-flash', 'gemini-3.6-flash']);

  const refineRes = await fetch(`${baseUrl}/api/ai/refine`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer valid-user-a-token',
    },
    body: JSON.stringify({
      occasion: 'friendship',
      rawThought: 'tu best dost h hamesha sath rehna',
      mood: 'deep_emotional',
      intensity: 3,
      language: 'hinglish',
    }),
  });
  assert.equal(refineRes.status, 200);
  const refineJson = (await refineRes.json()) as {
    text: string;
    modelUsed: string;
    personaName: string;
  };
  assert.ok(refineJson.text.length > 10);
  assert.equal(refineJson.modelUsed, 'gemini-3.6-flash');
  assert.ok(refineJson.personaName.includes('Kabir'));
  assert.ok(capturedSystemInstruction.includes('Kabir'));
});

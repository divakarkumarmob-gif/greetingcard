import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  publicBaseUrl: string;
  allowedOrigins: string[];
  firebaseProjectId: string;
  firebaseServiceAccountJson: string;
  firebaseClientEmail: string;
  firebasePrivateKey: string;
  tgBotToken: string;
  tgChatId: string;
  tgApiBase: string;
  geminiApiKey: string;
  geminiModels: string[];
}

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
];

export function loadConfig(): AppConfig {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const parsedModels = (process.env.GEMINI_MODELS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    port: Number(process.env.PORT) || 4000,
    publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
    allowedOrigins,
    firebaseProjectId: (process.env.FIREBASE_PROJECT_ID || '').trim(),
    firebaseServiceAccountJson: (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim(),
    firebaseClientEmail: (process.env.FIREBASE_CLIENT_EMAIL || '').trim(),
    firebasePrivateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    tgBotToken: (process.env.TG_BOT_TOKEN || '').trim(),
    tgChatId: (process.env.TG_CHAT_ID || '').trim(),
    tgApiBase: (process.env.TG_API_BASE || 'https://api.telegram.org').replace(/\/+$/, ''),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModels: parsedModels.length > 0 ? parsedModels : DEFAULT_GEMINI_MODELS,
  };
}

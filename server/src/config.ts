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
}

export function loadConfig(): AppConfig {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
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
  };
}

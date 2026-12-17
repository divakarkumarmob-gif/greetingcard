import { createBackendApp } from './app.js';
import { loadConfig } from './config.js';
import { createFirebaseBackendServices } from './firebaseAdmin.js';
import { createGeminiAiService } from './gemini.js';
import { createTelegramStorageService } from './telegram.js';

const config = loadConfig();
const firebase = createFirebaseBackendServices(config);
const telegram = createTelegramStorageService(config);
const gemini = createGeminiAiService(config);

const app = createBackendApp({ config, firebase, telegram, gemini });

app.listen(config.port, () => {
  console.log(
    JSON.stringify({
      event: 'greetingcard-backend-listening',
      port: config.port,
      telegramConfigured: telegram.isConfigured(),
      firestoreAdminConfigured: firebase.workspaceStore.isConfigured(),
      authVerifierConfigured: firebase.isAuthConfigured(),
      aiConfigured: gemini.isConfigured(),
    }),
  );
});

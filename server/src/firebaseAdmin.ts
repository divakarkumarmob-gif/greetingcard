import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Firestore, getFirestore } from 'firebase-admin/firestore';
import { AppConfig } from './config.js';
import { cleanCardPayload, isValidOccasion, OccasionId } from './sanitize.js';

export interface VerifiedUser {
  uid: string;
  email: string;
  name: string;
}

export interface WorkspaceStore {
  isConfigured: () => boolean;
  loadWorkspace: (uid: string) => Promise<{
    activeOccasion: OccasionId;
    cards: Partial<Record<OccasionId, Record<string, unknown>>>;
  }>;
  saveCard: (uid: string, occasion: OccasionId, card: Record<string, unknown>) => Promise<void>;
  saveActiveOccasion: (uid: string, occasion: OccasionId) => Promise<void>;
  createShareCard: (
    uid: string,
    shareId: string,
    occasion: OccasionId,
    card: Record<string, unknown>,
  ) => Promise<void>;
  loadShareCard: (shareId: string) => Promise<Record<string, unknown> | null>;
}

export interface FirebaseBackendServices {
  isAuthConfigured: () => boolean;
  verifyIdToken: (token: string) => Promise<VerifiedUser>;
  workspaceStore: WorkspaceStore;
}

function parseServiceAccount(config: AppConfig) {
  if (config.firebaseServiceAccountJson) {
    const parsed = JSON.parse(config.firebaseServiceAccountJson) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (parsed.client_email && parsed.private_key) {
      return {
        projectId: parsed.project_id || config.firebaseProjectId,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key.replace(/\\n/g, '\n'),
      };
    }
  }
  if (config.firebaseClientEmail && config.firebasePrivateKey) {
    return {
      projectId: config.firebaseProjectId,
      clientEmail: config.firebaseClientEmail,
      privateKey: config.firebasePrivateKey,
    };
  }
  return null;
}

export function createFirebaseBackendServices(config: AppConfig): FirebaseBackendServices {
  let app: App | null = null;
  let db: Firestore | null = null;
  let hasAdminCreds = false;

  if (config.firebaseProjectId) {
    const serviceAcc = parseServiceAccount(config);
    if (getApps().length > 0) {
      app = getApps()[0];
      hasAdminCreds = Boolean(serviceAcc);
    } else if (serviceAcc) {
      app = initializeApp({
        credential: cert(serviceAcc),
        projectId: serviceAcc.projectId,
      });
      hasAdminCreds = true;
    } else {
      app = initializeApp({ projectId: config.firebaseProjectId });
      hasAdminCreds = false;
    }
    if (hasAdminCreds && app) {
      db = getFirestore(app);
    }
  }

  const isAuthConfigured = () => Boolean(app);

  const verifyIdToken = async (token: string): Promise<VerifiedUser> => {
    if (!app) {
      throw new Error('Firebase Auth verification is not configured on backend.');
    }
    const decoded = await getAuth(app).verifyIdToken(token, true);
    const email = typeof decoded.email === 'string' ? decoded.email : '';
    const fallbackName = email ? email.split('@')[0] : decoded.uid.slice(0, 8);
    const name = typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : fallbackName;
    return {
      uid: decoded.uid,
      email,
      name,
    };
  };

  const requireDb = (): Firestore => {
    if (!db) {
      throw new Error(
        'Firestore Admin credentials (FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) are not configured on backend.',
      );
    }
    return db;
  };

  const workspaceStore: WorkspaceStore = {
    isConfigured: () => Boolean(db),

    loadWorkspace: async (uid: string) => {
      const firestore = requireDb();
      const [userSnap, cardsSnap] = await Promise.all([
        firestore.doc(`users/${uid}`).get(),
        firestore.collection(`users/${uid}/cards`).get(),
      ]);

      const cards: Partial<Record<OccasionId, Record<string, unknown>>> = {};
      cardsSnap.forEach((docSnap) => {
        const occ = docSnap.id;
        if (isValidOccasion(occ)) {
          const cardData = docSnap.data()?.card;
          if (cardData && typeof cardData === 'object') {
            cards[occ] = cleanCardPayload(cardData);
          }
        }
      });

      const rawOcc = userSnap.exists ? userSnap.data()?.activeOccasion : undefined;
      const activeOccasion: OccasionId = isValidOccasion(rawOcc) ? rawOcc : 'love';
      return { activeOccasion, cards };
    },

    saveCard: async (uid: string, occasion: OccasionId, card: Record<string, unknown>) => {
      const firestore = requireDb();
      const cleaned = cleanCardPayload(card);
      await Promise.all([
        firestore.doc(`users/${uid}`).set(
          {
            uid,
            activeOccasion: occasion,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        ),
        firestore.doc(`users/${uid}/cards/${occasion}`).set({
          ownerUid: uid,
          occasion,
          card: cleaned,
          updatedAt: FieldValue.serverTimestamp(),
        }),
      ]);
    },

    saveActiveOccasion: async (uid: string, occasion: OccasionId) => {
      const firestore = requireDb();
      await firestore.doc(`users/${uid}`).set(
        {
          uid,
          activeOccasion: occasion,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    },

    createShareCard: async (
      uid: string,
      shareId: string,
      occasion: OccasionId,
      card: Record<string, unknown>,
    ) => {
      const firestore = requireDb();
      const cleaned = cleanCardPayload(card);
      await firestore.doc(`sharedCards/${shareId}`).set({
        ownerUid: uid,
        occasion,
        card: cleaned,
        createdAt: FieldValue.serverTimestamp(),
      });
    },

    loadShareCard: async (shareId: string) => {
      const firestore = requireDb();
      const snap = await firestore.doc(`sharedCards/${shareId}`).get();
      if (!snap.exists) return null;
      const rawCard = snap.data()?.card;
      return rawCard && typeof rawCard === 'object' ? cleanCardPayload(rawCard) : null;
    },
  };

  return { isAuthConfigured, verifyIdToken, workspaceStore };
}

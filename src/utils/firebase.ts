import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  FirebaseStorage,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { PRESET_CARDS } from '../data/presets';
import { OccasionId, PassportCardData } from '../types/card';
import { AuthUser, UserWorkspace } from './auth';
import {
  BackendUnavailableError,
  backendAiRefine,
  backendAiSuggest,
  backendCreateShare,
  backendLoadShare,
  backendLoadWorkspace,
  backendSaveActiveOccasion,
  backendSaveCard,
  backendUploadPhoto,
  isBackendConfigured,
} from './api';
import { AiLanguage, RefineMood, SuggestMode } from '../data/aiPersonas';
import { sanitizeCardData } from './share';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  );
}

function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
} {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase environment configuration is missing.');
  }
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    storageInstance = getStorage(appInstance);
  }
  return {
    app: appInstance,
    auth: authInstance!,
    db: dbInstance!,
    storage: storageInstance!,
  };
}

export function mapFirebaseUser(user: FirebaseUser): AuthUser {
  const email = user.email || '';
  const username = email.split('@')[0] || user.uid.slice(0, 8);
  const displayName = user.displayName?.trim() || username;
  return {
    id: user.uid,
    username: email || username,
    displayName,
    createdAt: user.metadata.creationTime ? Date.parse(user.metadata.creationTime) : Date.now(),
  };
}

function friendlyFirebaseError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console Authentication > Sign-in method.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed.';
    case 'auth/unauthorized-domain':
      return 'This domain is not in Firebase Authorized Domains yet.';
    default:
      return err instanceof Error ? err.message : 'Firebase request failed.';
  }
}

export function subscribeFirebaseAuth(callback: (user: AuthUser | null) => void): () => void {
  if (!isFirebaseConfigured()) return () => {};
  const { auth } = getFirebaseServices();
  return onAuthStateChanged(auth, (fbUser) => {
    callback(fbUser ? mapFirebaseUser(fbUser) : null);
  });
}

export async function firebaseSignInWithEmail(
  email: string,
  password: string,
): Promise<AuthUser> {
  const { auth } = getFirebaseServices();
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return mapFirebaseUser(cred.user);
  } catch (err) {
    throw new Error(friendlyFirebaseError(err));
  }
}

export async function firebaseRegisterWithEmail(
  email: string,
  displayName: string,
  password: string,
): Promise<AuthUser> {
  const { auth } = getFirebaseServices();
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = displayName.trim().slice(0, 32);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    const mapped = mapFirebaseUser(cred.user);
    return {
      ...mapped,
      displayName: cleanName || mapped.displayName,
    };
  } catch (err) {
    throw new Error(friendlyFirebaseError(err));
  }
}

export async function firebaseSignInWithGoogle(): Promise<AuthUser> {
  const { auth } = getFirebaseServices();
  try {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    return mapFirebaseUser(cred.user);
  } catch (err) {
    throw new Error(friendlyFirebaseError(err));
  }
}

export async function firebaseSignOut(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const { auth } = getFirebaseServices();
  await signOut(auth);
}

export async function getFirebaseIdToken(): Promise<string> {
  const { auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required.');
  }
  return user.getIdToken();
}

/** Strips undefined fields so Firestore setDoc never rejects optional keys. */
function cleanForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function loadFirebaseWorkspace(uid: string): Promise<UserWorkspace> {
  if (isBackendConfigured()) {
    try {
      const idToken = await getFirebaseIdToken();
      return await backendLoadWorkspace(idToken);
    } catch (err) {
      if (!(err instanceof BackendUnavailableError)) throw err;
    }
  }

  const { db } = getFirebaseServices();
  const userSnap = await getDoc(doc(db, 'users', uid));
  const cardsSnap = await getDocs(collection(db, 'users', uid, 'cards'));

  const cards: Partial<Record<OccasionId, PassportCardData>> = {};
  cardsSnap.forEach((docSnap) => {
    const occ = docSnap.id as OccasionId;
    if (occ in PRESET_CARDS) {
      const payload = docSnap.data()?.card;
      if (payload) {
        cards[occ] = sanitizeCardData(payload);
      }
    }
  });

  const rawOcc = userSnap.exists() ? userSnap.data()?.activeOccasion : undefined;
  const activeOccasion: OccasionId =
    typeof rawOcc === 'string' && rawOcc in PRESET_CARDS ? (rawOcc as OccasionId) : 'love';

  return { activeOccasion, cards };
}

export async function saveFirebaseCard(uid: string, card: PassportCardData): Promise<void> {
  const sanitized = cleanForFirestore(sanitizeCardData(card));

  if (isBackendConfigured()) {
    try {
      const idToken = await getFirebaseIdToken();
      await backendSaveCard(idToken, sanitized);
      return;
    } catch (err) {
      if (!(err instanceof BackendUnavailableError)) throw err;
    }
  }

  const { db } = getFirebaseServices();
  await Promise.all([
    setDoc(
      doc(db, 'users', uid),
      {
        uid,
        activeOccasion: sanitized.occasion,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ),
    setDoc(doc(db, 'users', uid, 'cards', sanitized.occasion), {
      ownerUid: uid,
      occasion: sanitized.occasion,
      card: sanitized,
      updatedAt: serverTimestamp(),
    }),
  ]);
}

export async function saveFirebaseActiveOccasion(
  uid: string,
  occasion: OccasionId,
): Promise<void> {
  if (isBackendConfigured()) {
    try {
      const idToken = await getFirebaseIdToken();
      await backendSaveActiveOccasion(idToken, occasion);
      return;
    } catch (err) {
      if (!(err instanceof BackendUnavailableError)) throw err;
    }
  }

  const { db } = getFirebaseServices();
  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      activeOccasion: occasion,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function randomShareId(length = 8): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export async function uploadAuthenticatedPhoto(
  dataUrl: string,
  label = 'card-photo',
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  if (isBackendConfigured()) {
    const idToken = await getFirebaseIdToken();
    const res = await backendUploadPhoto(idToken, dataUrl, label);
    return res.photoUrl;
  }
  if (isFirebaseConfigured()) {
    const { auth } = getFirebaseServices();
    if (auth.currentUser) {
      const res = await uploadDataUrlPhoto(auth.currentUser.uid, dataUrl);
      return res.url;
    }
  }
  return dataUrl;
}

export async function uploadDataUrlPhoto(
  uid: string,
  value: string,
): Promise<{ url: string; usedStorage: boolean }> {
  if (!value || !value.startsWith('data:image/')) {
    return { url: value, usedStorage: false };
  }
  if (isBackendConfigured()) {
    const idToken = await getFirebaseIdToken();
    const res = await backendUploadPhoto(idToken, value, 'card-share-sync');
    return { url: res.photoUrl, usedStorage: true };
  }
  const { storage } = getFirebaseServices();
  try {
    const blob = dataUrlToBlob(value);
    const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
    const fileName = `${Date.now().toString(36)}_${randomShareId(6)}.${ext}`;
    const storageRef = ref(storage, `users/${uid}/photos/${fileName}`);
    await uploadBytes(storageRef, blob, { contentType: blob.type });
    const downloadUrl = await getDownloadURL(storageRef);
    return { url: downloadUrl, usedStorage: true };
  } catch {
    // Graceful fallback if Firebase Storage bucket is not yet provisioned on Spark plan
    return { url: value, usedStorage: false };
  }
}

export async function createShortShareCard(
  uid: string,
  card: PassportCardData,
): Promise<{ shareId: string; url: string; usedStorage: boolean }> {
  const working = structuredClone(sanitizeCardData(card));
  let usedStorage = false;

  if (working.loveDetails.senderPhoto) {
    const res = await uploadDataUrlPhoto(uid, working.loveDetails.senderPhoto);
    working.loveDetails.senderPhoto = res.url;
    if (res.usedStorage) usedStorage = true;
  }

  for (let i = 0; i < working.loveDetails.spreads.length; i += 1) {
    const sp = working.loveDetails.spreads[i];
    if (sp.leftPhoto) {
      const res = await uploadDataUrlPhoto(uid, sp.leftPhoto);
      sp.leftPhoto = res.url;
      if (res.usedStorage) usedStorage = true;
    }
    if (sp.rightPhoto) {
      const res = await uploadDataUrlPhoto(uid, sp.rightPhoto);
      sp.rightPhoto = res.url;
      if (res.usedStorage) usedStorage = true;
    }
  }

  const prepared = cleanForFirestore(sanitizeCardData(working));
  const payloadBytes = new TextEncoder().encode(JSON.stringify(prepared)).length;
  if (payloadBytes > 950000) {
    throw new Error(
      'Uploaded photos exceed Firestore 1 MB document limit. Connect the Render Telegram backend or enable Firebase Storage.',
    );
  }

  if (isBackendConfigured()) {
    try {
      const idToken = await getFirebaseIdToken();
      const created = await backendCreateShare(idToken, prepared);
      return { ...created, usedStorage };
    } catch (err) {
      if (!(err instanceof BackendUnavailableError)) throw err;
    }
  }

  const { db } = getFirebaseServices();
  const shareId = randomShareId(8);
  await setDoc(doc(db, 'sharedCards', shareId), {
    ownerUid: uid,
    occasion: prepared.occasion,
    card: prepared,
    createdAt: serverTimestamp(),
  });

  const url = `${window.location.origin}/?id=${shareId}`;
  return { shareId, url, usedStorage };
}

export async function loadSharedCardById(shareId: string): Promise<PassportCardData | null> {
  const trimmed = shareId.trim();
  if (!/^[a-zA-Z0-9_-]{6,32}$/.test(trimmed)) {
    return null;
  }
  if (isBackendConfigured()) {
    try {
      return await backendLoadShare(trimmed);
    } catch (err) {
      if (!(err instanceof BackendUnavailableError)) throw err;
    }
  }
  if (!isFirebaseConfigured()) {
    return null;
  }
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, 'sharedCards', trimmed));
  if (!snap.exists()) return null;
  const rawCard = snap.data()?.card;
  return rawCard ? sanitizeCardData(rawCard) : null;
}

export async function requestAiSuggestions(params: {
  occasion: OccasionId;
  mode: SuggestMode;
  language: AiLanguage;
  recipientName?: string;
  senderName?: string;
  pageContext?: string;
}) {
  const idToken = await getFirebaseIdToken();
  return backendAiSuggest(idToken, params);
}

export async function requestAiRefine(params: {
  occasion: OccasionId;
  rawThought: string;
  mood: RefineMood;
  intensity: 1 | 2 | 3;
  language: AiLanguage;
  recipientName?: string;
  senderName?: string;
  previousOutput?: string;
}) {
  const idToken = await getFirebaseIdToken();
  return backendAiRefine(idToken, params);
}

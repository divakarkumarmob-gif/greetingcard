import { PRESET_CARDS } from '../data/presets';
import { OccasionId, PassportCardData } from '../types/card';
import { sanitizeCardData } from './share';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  createdAt: number;
}

interface StoredAccount extends AuthUser {
  salt: string;
  passwordHash: string;
}

export interface UserWorkspace {
  activeOccasion: OccasionId;
  cards: Partial<Record<OccasionId, PassportCardData>>;
}

const ACCOUNTS_KEY = 'gc_accounts_v1';
const SESSION_KEY = 'gc_session_v1';
const USER_DATA_PREFIX = 'gc_cards_user_v1_';

const USERNAME_RE = /^[a-z0-9_.-]{3,24}$/;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(16);
    window.crypto.getRandomValues(arr);
    return bytesToHex(arr);
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}

/** Pure-JS SHA-256 fallback so hashing works on non-HTTPS LAN origins where crypto.subtle is unavailable. */
function sha256Fallback(asciiInput: string): string {
  const bytes = new TextEncoder().encode(asciiInput);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H, (v) => v.toString(16).padStart(8, '0')).join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const digest = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(input),
      );
      return `w:${bytesToHex(new Uint8Array(digest))}`;
    } catch {
      // Fall through to pure-JS SHA-256
    }
  }
  return `f:${sha256Fallback(input)}`;
}

async function verifyPassword(password: string, salt: string, storedHash: string): Promise<boolean> {
  const input = `${salt}:${password}`;
  if (storedHash.startsWith('f:')) {
    return `f:${sha256Fallback(input)}` === storedHash;
  }
  if (storedHash.startsWith('w:') && typeof window !== 'undefined' && window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return `w:${bytesToHex(new Uint8Array(digest))}` === storedHash;
  }
  // Cross-verify in case account was created on localhost (w:) and opened on LAN HTTP
  if (storedHash.startsWith('w:')) {
    return `w:${sha256Fallback(input)}` === storedHash;
  }
  return false;
}

function readAccounts(): StoredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function listSavedUsernames(): string[] {
  return readAccounts().map((a) => a.username);
}

export function getCurrentSession(): AuthUser | null {
  try {
    const userId = window.localStorage.getItem(SESSION_KEY);
    if (!userId) return null;
    const account = readAccounts().find((a) => a.id === userId);
    if (!account) return null;
    return {
      id: account.id,
      username: account.username,
      displayName: account.displayName,
      createdAt: account.createdAt,
    };
  } catch {
    return null;
  }
}

export async function registerUser(
  rawUsername: string,
  displayName: string,
  password: string,
): Promise<AuthUser> {
  const username = normalizeUsername(rawUsername);
  if (!USERNAME_RE.test(username)) {
    throw new Error('Username must be 3–24 characters (letters, numbers, _ . -).');
  }
  if (password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.username === username)) {
    throw new Error('That username already exists. Try signing in instead.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const cleanDisplay = displayName.trim().slice(0, 32) || username;
  const newAccount: StoredAccount = {
    id: `u_${Date.now().toString(36)}_${generateSalt().slice(0, 6)}`,
    username,
    displayName: cleanDisplay,
    createdAt: Date.now(),
    salt,
    passwordHash,
  };

  writeAccounts([...accounts, newAccount]);
  window.localStorage.setItem(SESSION_KEY, newAccount.id);

  return {
    id: newAccount.id,
    username: newAccount.username,
    displayName: newAccount.displayName,
    createdAt: newAccount.createdAt,
  };
}

export async function loginUser(rawUsername: string, password: string): Promise<AuthUser> {
  const username = normalizeUsername(rawUsername);
  if (!username || !password) {
    throw new Error('Please enter both username and password.');
  }

  const account = readAccounts().find((a) => a.username === username);
  if (!account) {
    throw new Error('Account not found. Create an account first.');
  }

  const ok = await verifyPassword(password, account.salt, account.passwordHash);
  if (!ok) {
    throw new Error('Incorrect password. Please try again.');
  }

  window.localStorage.setItem(SESSION_KEY, account.id);
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    createdAt: account.createdAt,
  };
}

export function logoutUser(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadUserWorkspace(userId: string): UserWorkspace {
  try {
    const raw = window.localStorage.getItem(`${USER_DATA_PREFIX}${userId}`);
    if (!raw) {
      return {
        activeOccasion: 'love',
        cards: {},
      };
    }
    const parsed = JSON.parse(raw) as {
      activeOccasion?: unknown;
      cards?: Record<string, unknown>;
    };
    const cards: Partial<Record<OccasionId, PassportCardData>> = {};
    if (parsed.cards && typeof parsed.cards === 'object') {
      (Object.keys(PRESET_CARDS) as OccasionId[]).forEach((occ) => {
        if (parsed.cards?.[occ]) {
          cards[occ] = sanitizeCardData(parsed.cards[occ]);
        }
      });
    }
    const activeOccasion: OccasionId =
      typeof parsed.activeOccasion === 'string' && parsed.activeOccasion in PRESET_CARDS
        ? (parsed.activeOccasion as OccasionId)
        : 'love';

    return { activeOccasion, cards };
  } catch {
    return {
      activeOccasion: 'love',
      cards: {},
    };
  }
}

export function saveUserWorkspace(userId: string, workspace: UserWorkspace): void {
  try {
    window.localStorage.setItem(`${USER_DATA_PREFIX}${userId}`, JSON.stringify(workspace));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

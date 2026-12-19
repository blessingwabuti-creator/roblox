import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { AvatarConfig, CustomGameDef, GameCategory, MapId } from '../shared/types.ts';
import {
  CATALOG_BY_KEY,
  DEFAULT_AVATAR,
  DEFAULT_OWNED_KEYS,
  STARTER_NBUCKS,
  normalizeAvatar,
} from '../shared/catalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'blox-accounts.json');
const MAX_ACCOUNTS = 2000;
const MAX_CUSTOM_GAMES = 50;
const MAX_FRIENDS = 50;
const MAX_NBUCKS = 50000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const VALID_MAPS = new Set<MapId>([
  'plaza',
  'obby',
  'sandbox',
  'lava',
  'speed',
  'pirate',
  'space',
  'candy',
  'arena',
]);

const VALID_CATEGORIES = new Set<GameCategory>([
  'Hangout',
  'Obby',
  'Building',
  'Survival',
  'Racing',
  'Adventure',
  'Sci-Fi',
  'Party',
]);

export interface SavedFriend {
  id: string;
  name: string;
  roomCode?: string;
}

export interface StoredAccount {
  id: string;
  username: string;
  usernameLower: string;
  displayName: string;
  passcodeSalt: string;
  passcodeHash: string;
  nbucks: number;
  ownedItems: string[];
  avatar: AvatarConfig;
  savedFriends: SavedFriend[];
  customGames: CustomGameDef[];
  createdAt: number;
  updatedAt: number;
}

export interface PublicAccount {
  id: string;
  username: string;
  displayName: string;
  nbucks: number;
  ownedItems: string[];
  avatar: AvatarConfig;
  savedFriends: SavedFriend[];
  customGames: CustomGameDef[];
  createdAt: number;
}

interface SessionRecord {
  accountId: string;
  expiresAt: number;
}

interface AttemptBucket {
  count: number;
  resetAt: number;
}

const accountsById = new Map<string, StoredAccount>();
const accountIdByUsernameLower = new Map<string, string>();
const sessions = new Map<string, SessionRecord>();
const failedLoginBuckets = new Map<string, AttemptBucket>();

let flushTimer: ReturnType<typeof setTimeout> | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadAccountsFromDisk() {
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) return;
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    accountsById.clear();
    accountIdByUsernameLower.clear();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<StoredAccount>;
      if (
        typeof rec.id !== 'string' ||
        typeof rec.username !== 'string' ||
        typeof rec.passcodeSalt !== 'string' ||
        typeof rec.passcodeHash !== 'string'
      ) {
        continue;
      }
      const lower = rec.username.toLowerCase();
      const account: StoredAccount = {
        id: rec.id,
        username: rec.username,
        usernameLower: lower,
        displayName: sanitizeDisplayName(rec.displayName, rec.username),
        passcodeSalt: rec.passcodeSalt,
        passcodeHash: rec.passcodeHash,
        nbucks: sanitizeNBucks(rec.nbucks),
        ownedItems: sanitizeOwnedItems(rec.ownedItems),
        avatar: normalizeAvatar(rec.avatar),
        savedFriends: sanitizeFriends(rec.savedFriends),
        customGames: Array.isArray(rec.customGames)
          ? rec.customGames.slice(0, MAX_CUSTOM_GAMES).map(sanitizeCustomGame)
          : [],
        createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
        updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : Date.now(),
      };
      accountsById.set(account.id, account);
      accountIdByUsernameLower.set(lower, account.id);
    }
  } catch (err) {
    console.error('Could not load saved Blox accounts:', err);
  }
}

function flushAccountsToDiskSync() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  try {
    ensureDataDir();
    const tmpPath = path.resolve(DATA_DIR, 'blox-accounts.tmp.json');
    const data = JSON.stringify(Array.from(accountsById.values()));
    fs.writeFileSync(tmpPath, data, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, ACCOUNTS_FILE);
  } catch (err) {
    console.error('Could not persist Blox accounts:', err);
  }
}

function scheduleFlush(immediate = false) {
  if (immediate) {
    flushAccountsToDiskSync();
    return;
  }
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushAccountsToDiskSync();
  }, 500);
}

function hashPasscode(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function verifyPasscode(passcode: string, saltHex: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(passcode, saltHex, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function sanitizeDisplayName(raw: unknown, fallback = 'Player'): string {
  const cleaned = String(raw ?? '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, 18);
  return cleaned.length >= 1 ? cleaned : fallback.slice(0, 18);
}

export function validateUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 20) return null;
  if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) return null;
  return trimmed;
}

export function validatePasscode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 4 || raw.length > 32) return null;
  return raw;
}

function sanitizeNBucks(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return STARTER_NBUCKS;
  return Math.max(0, Math.min(MAX_NBUCKS, Math.floor(n)));
}

function sanitizeOwnedItems(raw: unknown): string[] {
  const set = new Set<string>(DEFAULT_OWNED_KEYS);
  if (Array.isArray(raw)) {
    for (const k of raw) {
      if (typeof k === 'string' && CATALOG_BY_KEY.has(k)) {
        set.add(k);
      }
    }
  }
  return Array.from(set);
}

export function sanitizeFriends(raw: unknown): SavedFriend[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedFriend[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<SavedFriend>;
    const name = sanitizeDisplayName(rec.name, '');
    if (!name) continue;
    const id =
      typeof rec.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(rec.id)
        ? rec.id
        : `fr_${crypto.randomBytes(6).toString('hex')}`;
    const roomCode =
      typeof rec.roomCode === 'string'
        ? rec.roomCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)
        : '';
    out.push(roomCode ? { id, name, roomCode } : { id, name });
    if (out.length >= MAX_FRIENDS) break;
  }
  return out;
}

export function sanitizeCustomGame(raw: Partial<CustomGameDef>): CustomGameDef {
  const id =
    typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.id)
      ? raw.id
      : `custom_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const name = sanitizeDisplayName(raw.name, 'My Blox World').slice(0, 28);
  const tagline = String(raw.tagline ?? '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, 90);
  const baseMapId: MapId = raw.baseMapId && VALID_MAPS.has(raw.baseMapId) ? raw.baseMapId : 'sandbox';
  const category: GameCategory =
    raw.category && VALID_CATEGORIES.has(raw.category) ? raw.category : 'Obby';
  const roomCode =
    String(raw.roomCode ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 12) || 'MYWORLD1';
  const accent =
    typeof raw.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accent)
      ? raw.accent
      : '#2563eb';
  const createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
    ? raw.createdAt
    : Date.now();
  return { id, name, tagline, baseMapId, category, roomCode, accent, createdAt };
}

export function toPublicAccount(account: StoredAccount): PublicAccount {
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    nbucks: account.nbucks,
    ownedItems: [...account.ownedItems],
    avatar: { ...account.avatar },
    savedFriends: account.savedFriends.map((f) => ({ ...f })),
    customGames: account.customGames.map((g) => ({ ...g })),
    createdAt: account.createdAt,
  };
}

function createSession(accountId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { accountId, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

export function getAccountById(accountId: string): StoredAccount | null {
  return accountsById.get(accountId) ?? null;
}

export function getAccountBySessionToken(token: unknown): StoredAccount | null {
  if (typeof token !== 'string' || token.length < 32 || token.length > 128) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return accountsById.get(session.accountId) ?? null;
}

export function revokeSession(token: string) {
  sessions.delete(token);
}

function revokeAllSessionsForAccount(accountId: string, exceptToken?: string) {
  for (const [tok, rec] of sessions.entries()) {
    if (rec.accountId === accountId && tok !== exceptToken) {
      sessions.delete(tok);
    }
  }
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = failedLoginBuckets.get(key);
  if (!bucket || now > bucket.resetAt) return false;
  return bucket.count >= 10;
}

function recordFailedAttempt(key: string) {
  const now = Date.now();
  const bucket = failedLoginBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    failedLoginBuckets.set(key, { count: 1, resetAt: now + 2 * 60 * 1000 });
    return;
  }
  bucket.count += 1;
}

function clearFailedAttempts(key: string) {
  failedLoginBuckets.delete(key);
}

export function registerAccount(input: {
  username: unknown;
  passcode: unknown;
  displayName?: unknown;
  avatar?: Partial<AvatarConfig>;
}): { ok: true; token: string; account: PublicAccount } | { ok: false; status: number; error: string } {
  if (accountsById.size >= MAX_ACCOUNTS) {
    return { ok: false, status: 503, error: 'Account limit reached on this server.' };
  }
  const username = validateUsername(input.username);
  if (!username) {
    return {
      ok: false,
      status: 400,
      error: 'Username must be 3 to 20 characters using only letters, numbers, or _.',
    };
  }
  const passcode = validatePasscode(input.passcode);
  if (!passcode) {
    return {
      ok: false,
      status: 400,
      error: 'Passcode must be 4 to 32 characters long.',
    };
  }

  const lower = username.toLowerCase();
  if (accountIdByUsernameLower.has(lower)) {
    return {
      ok: false,
      status: 409,
      error: 'That username is already taken. Try picking a different one!',
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscode(passcode, salt);
  const now = Date.now();
  const id = `acct_${crypto.randomUUID()}`;
  const account: StoredAccount = {
    id,
    username,
    usernameLower: lower,
    displayName: sanitizeDisplayName(input.displayName, username),
    passcodeSalt: salt,
    passcodeHash: hash,
    nbucks: STARTER_NBUCKS,
    ownedItems: [...DEFAULT_OWNED_KEYS],
    avatar: normalizeAvatar(input.avatar ?? DEFAULT_AVATAR),
    savedFriends: [],
    customGames: [],
    createdAt: now,
    updatedAt: now,
  };

  accountsById.set(id, account);
  accountIdByUsernameLower.set(lower, id);
  scheduleFlush(true);

  const token = createSession(id);
  return { ok: true, token, account: toPublicAccount(account) };
}

export function loginAccount(input: {
  username: unknown;
  passcode: unknown;
  clientIp?: string;
}): { ok: true; token: string; account: PublicAccount } | { ok: false; status: number; error: string } {
  const username = validateUsername(input.username);
  const passcode = validatePasscode(input.passcode);
  const rateKey = `${input.clientIp ?? 'unknown'}:${typeof input.username === 'string' ? input.username.trim().toLowerCase() : ''}`;

  if (isRateLimited(rateKey)) {
    return {
      ok: false,
      status: 429,
      error: 'Too many wrong passcode tries. Please wait 2 minutes and try again.',
    };
  }

  if (!username || !passcode) {
    recordFailedAttempt(rateKey);
    return { ok: false, status: 401, error: 'Wrong username or passcode.' };
  }

  const id = accountIdByUsernameLower.get(username.toLowerCase());
  const account = id ? accountsById.get(id) : undefined;
  if (!account || !verifyPasscode(passcode, account.passcodeSalt, account.passcodeHash)) {
    recordFailedAttempt(rateKey);
    return { ok: false, status: 401, error: 'Wrong username or passcode.' };
  }

  clearFailedAttempts(rateKey);
  const token = createSession(account.id);
  return { ok: true, token, account: toPublicAccount(account) };
}

export function changeAccountPasscode(
  account: StoredAccount,
  currentPasscode: unknown,
  newPasscode: unknown,
  keepToken: string,
): { ok: true } | { ok: false; status: number; error: string } {
  const cur = validatePasscode(currentPasscode);
  const next = validatePasscode(newPasscode);
  if (!cur || !verifyPasscode(cur, account.passcodeSalt, account.passcodeHash)) {
    return { ok: false, status: 401, error: 'Your current passcode is incorrect.' };
  }
  if (!next) {
    return { ok: false, status: 400, error: 'New passcode must be 4 to 32 characters long.' };
  }
  const newSalt = crypto.randomBytes(16).toString('hex');
  account.passcodeSalt = newSalt;
  account.passcodeHash = hashPasscode(next, newSalt);
  account.updatedAt = Date.now();
  revokeAllSessionsForAccount(account.id, keepToken);
  scheduleFlush(true);
  return { ok: true };
}

export function updateAccountProfile(
  account: StoredAccount,
  patch: { displayName?: unknown; avatar?: Partial<AvatarConfig>; savedFriends?: unknown },
): PublicAccount {
  if (patch.displayName !== undefined) {
    account.displayName = sanitizeDisplayName(patch.displayName, account.username);
  }
  if (patch.avatar !== undefined) {
    account.avatar = normalizeAvatar(patch.avatar);
  }
  if (patch.savedFriends !== undefined) {
    account.savedFriends = sanitizeFriends(patch.savedFriends);
  }
  account.updatedAt = Date.now();
  scheduleFlush(true);
  return toPublicAccount(account);
}

export function buyItemForAccount(
  account: StoredAccount,
  itemKey: string,
): { ok: true; account: PublicAccount } | { ok: false; status: number; error: string } {
  const item = CATALOG_BY_KEY.get(itemKey);
  if (!item) {
    return { ok: false, status: 400, error: 'Item not found.' };
  }
  if (account.ownedItems.includes(itemKey)) {
    return { ok: true, account: toPublicAccount(account) };
  }
  if (account.nbucks < item.price) {
    return {
      ok: false,
      status: 400,
      error: `Need ${item.price} NBucks for ${item.label}.`,
    };
  }
  account.nbucks = Math.max(0, account.nbucks - item.price);
  account.ownedItems.push(itemKey);
  account.updatedAt = Date.now();
  scheduleFlush(true);
  return { ok: true, account: toPublicAccount(account) };
}

export function addNBucksToAccount(accountId: string, amount: number): number | null {
  const account = accountsById.get(accountId);
  if (!account) return null;
  if (!Number.isFinite(amount) || amount <= 0) return account.nbucks;
  account.nbucks = Math.min(MAX_NBUCKS, Math.floor(account.nbucks + amount));
  account.updatedAt = Date.now();
  scheduleFlush(false);
  return account.nbucks;
}

export function saveCustomGameForAccount(
  account: StoredAccount,
  rawGame: Partial<CustomGameDef>,
): PublicAccount {
  const clean = sanitizeCustomGame(rawGame);
  const idx = account.customGames.findIndex((g) => g.id === clean.id);
  if (idx >= 0) {
    account.customGames[idx] = { ...clean, createdAt: account.customGames[idx].createdAt };
  } else {
    account.customGames = [clean, ...account.customGames].slice(0, MAX_CUSTOM_GAMES);
  }
  account.updatedAt = Date.now();
  scheduleFlush(true);
  return toPublicAccount(account);
}

export function deleteCustomGameForAccount(account: StoredAccount, gameId: string): PublicAccount {
  const cleanId = String(gameId ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
  account.customGames = account.customGames.filter((g) => g.id !== cleanId);
  account.updatedAt = Date.now();
  scheduleFlush(true);
  return toPublicAccount(account);
}

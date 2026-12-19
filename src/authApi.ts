import type { AvatarConfig, CustomGameDef } from '../shared/types.ts';

export interface SavedFriend {
  id: string;
  name: string;
  roomCode?: string;
}

export interface BloxAccount {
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

export interface AuthResult {
  token: string;
  account: BloxAccount;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function registerBloxAccount(input: {
  username: string;
  passcode: string;
  displayName?: string;
}): Promise<AuthResult> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not create account.');
  }
  return {
    token: String(data.token),
    account: data.account as BloxAccount,
  };
}

export async function loginBloxAccount(input: {
  username: string;
  passcode: string;
}): Promise<AuthResult> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Wrong username or passcode.');
  }
  return {
    token: String(data.token),
    account: data.account as BloxAccount,
  };
}

export async function logoutBloxAccount(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore network errors on logout
  }
}

export async function updateBloxProfile(
  token: string,
  patch: {
    displayName?: string;
    avatar?: AvatarConfig;
    savedFriends?: SavedFriend[];
  },
): Promise<BloxAccount> {
  const res = await fetch('/api/account/profile', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not save your profile.');
  }
  return data.account as BloxAccount;
}

export async function buyBloxItem(token: string, itemKey: string): Promise<BloxAccount> {
  const res = await fetch('/api/account/buy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ itemKey }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not buy item.');
  }
  return data.account as BloxAccount;
}

export async function changeBloxPasscode(
  token: string,
  currentPasscode: string,
  newPasscode: string,
): Promise<void> {
  const res = await fetch('/api/account/change-passcode', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPasscode, newPasscode }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not update passcode.');
  }
}

export async function saveBloxCustomGame(
  token: string,
  game: CustomGameDef,
): Promise<BloxAccount> {
  const res = await fetch('/api/account/games', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(game),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not save game.');
  }
  return data.account as BloxAccount;
}

export async function deleteBloxCustomGame(
  token: string,
  gameId: string,
): Promise<BloxAccount> {
  const res = await fetch(`/api/account/games/${encodeURIComponent(gameId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not delete game.');
  }
  return data.account as BloxAccount;
}

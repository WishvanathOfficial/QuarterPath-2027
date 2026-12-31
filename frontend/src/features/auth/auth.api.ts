import type { Credentials, SessionUser, SignUpDetails, StoredAccount } from './auth.types';

const SESSION_KEY = 'quarterpath.session';
const ACCOUNTS_KEY = 'quarterpath.accounts';

const demoUser: SessionUser = {
  id: 'demo',
  name: 'Demo Planner',
  email: 'demo@quarterpath.local',
  demo: true,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

async function digestPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(password);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function persistSession(user: SessionUser): SessionUser {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  return user;
}

export const authApi = {
  readSession(): SessionUser | null {
    return readJson<SessionUser | null>(SESSION_KEY, null);
  },

  async signUp({ name, email, password }: SignUpDetails): Promise<SessionUser> {
    const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
    const normalizedEmail = email.trim().toLowerCase();
    if (accounts.some((account) => account.email === normalizedEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const account: StoredAccount = {
      id: window.crypto.randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      passwordDigest: await digestPassword(password),
    };
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, account]));
    return persistSession({ id: account.id, name: account.name, email: account.email });
  },

  async signIn({ email, password }: Credentials): Promise<SessionUser> {
    const normalizedEmail = email.trim().toLowerCase();
    const passwordDigest = await digestPassword(password);
    const account = readJson<StoredAccount[]>(ACCOUNTS_KEY, []).find(
      (candidate) => candidate.email === normalizedEmail,
    );
    if (!account || account.passwordDigest !== passwordDigest) {
      throw new Error('The email or password is incorrect.');
    }
    return persistSession({ id: account.id, name: account.name, email: account.email });
  },

  signInDemo(): SessionUser {
    return persistSession(demoUser);
  },

  signOut(): void {
    window.localStorage.removeItem(SESSION_KEY);
  },
};

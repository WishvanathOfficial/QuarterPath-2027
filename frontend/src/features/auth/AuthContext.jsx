import { useEffect, useMemo, useState } from 'react';
import { AuthContext } from './authState.js';
const SESSION_KEY = 'quarterpath.session';
const ACCOUNTS_KEY = 'quarterpath.accounts';

const demoUser = { id: 'demo', name: 'Demo Planner', email: 'demo@quarterpath.local', demo: true };

function readJson(key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

async function digestPassword(password) {
  const bytes = new TextEncoder().encode(password);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUser(readJson(SESSION_KEY, null));
    setReady(true);
  }, []);

  const persistSession = (nextUser) => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const value = useMemo(() => ({
    user,
    ready,
    async signUp({ name, email, password }) {
      const accounts = readJson(ACCOUNTS_KEY, []);
      const normalizedEmail = email.trim().toLowerCase();
      if (accounts.some((account) => account.email === normalizedEmail)) {
        throw new Error('An account with this email already exists.');
      }
      const account = {
        id: window.crypto.randomUUID(),
        name: name.trim(),
        email: normalizedEmail,
        passwordDigest: await digestPassword(password),
      };
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, account]));
      const sessionUser = { id: account.id, name: account.name, email: account.email };
      persistSession(sessionUser);
      return sessionUser;
    },
    async signIn({ email, password }) {
      const normalizedEmail = email.trim().toLowerCase();
      const passwordDigest = await digestPassword(password);
      const account = readJson(ACCOUNTS_KEY, []).find((candidate) => candidate.email === normalizedEmail);
      if (!account || account.passwordDigest !== passwordDigest) {
        throw new Error('The email or password is incorrect.');
      }
      const sessionUser = { id: account.id, name: account.name, email: account.email };
      persistSession(sessionUser);
      return sessionUser;
    },
    signInDemo() {
      persistSession(demoUser);
      return demoUser;
    },
    signOut() {
      window.localStorage.removeItem(SESSION_KEY);
      setUser(null);
    },
  }), [ready, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

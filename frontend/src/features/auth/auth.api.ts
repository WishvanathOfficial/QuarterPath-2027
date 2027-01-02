import { apiClient, authenticate, clearSession } from '../../lib/apiClient';
import type { Credentials, SessionUser, SignUpDetails } from './auth.types';

const SESSION_KEY = 'quarterpath.session';
const demoUser: SessionUser = {
  id: 'demo',
  name: 'Demo Planner',
  email: 'demo@quarterpath.local',
  demo: true,
};

export const authApi = {
  readSession(): SessionUser | null {
    try {
      const user = JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? 'null');
      return user?.demo === true && user.id === 'demo' ? demoUser : null;
    } catch {
      return null;
    }
  },
  restore() {
    const owner = window.sessionStorage.getItem('quarterpath.owner');
    return owner ? authenticate('refresh', undefined, owner) : null;
  },
  signUp({ name, email, password }: SignUpDetails) {
    return authenticate('register', {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
  },
  signIn({ email, password }: Credentials) {
    return authenticate('login', { email: email.trim().toLowerCase(), password });
  },
  signInDemo() {
    clearSession();
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(demoUser));
    return demoUser;
  },
  async signOut(user: SessionUser | null) {
    clearSession();
    if (user?.demo) window.localStorage.removeItem(SESSION_KEY);
    else if (user) await apiClient.post('/auth/logout');
  },
};

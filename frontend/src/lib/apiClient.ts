import type { AxiosRequestConfig } from 'axios';
import type { SessionUser } from '../features/auth/auth.types';

import axios from 'axios';

// Use the existing Vite proxy for local development, including alternate UI ports.
const apiUrl = import.meta.env?.VITE_API_URL;
const localProxy = import.meta.env?.DEV && apiUrl === 'http://localhost:5001/api/v1';
export const apiClient = axios.create({
  baseURL: localProxy ? '/api/v1' : apiUrl || '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 10000,
});

type Session = { user: SessionUser; accessToken: string };
let session: Session | null = null;
let refreshing: Promise<SessionUser> | undefined;
let generation = 0;

export function clearSession() {
  generation++;
  session = null;
  refreshing = undefined;
  window.sessionStorage.removeItem('quarterpath.owner');
}

export async function authenticate(
  path: 'login' | 'register' | 'refresh',
  body?: object,
  expectedId?: string,
) {
  const current = generation;
  let data: Session;
  try {
    const response = await apiClient.post<{ data: Session }>('/auth/' + path, body);
    data = response.data.data;
  } catch (error) {
    if (
      path === 'refresh' &&
      current === generation &&
      axios.isAxiosError(error) &&
      error.response?.status === 401
    ) {
      clearSession();
      window.dispatchEvent(new Event('quarterpath:session-expired'));
    }
    throw error;
  }
  if (current === generation && expectedId && data?.user?.id !== expectedId) {
    clearSession();
    window.dispatchEvent(new Event('quarterpath:session-expired'));
  }
  if (
    current !== generation ||
    !data?.accessToken ||
    !data.user?.id ||
    (expectedId && data.user.id !== expectedId)
  ) {
    throw new Error('Session changed. Please sign in again.');
  }
  session = data;
  window.sessionStorage.setItem('quarterpath.owner', data.user.id);
  return data.user;
}

export async function accountRequest<T>(owner: string, config: AxiosRequestConfig) {
  const active = session;
  if (!active || active.user.id !== owner) throw new Error('Please sign in again.');
  const send = (token: string) =>
    apiClient.request<{ data: T }>({ ...config, headers: { Authorization: 'Bearer ' + token } });
  try {
    return (await send(active.accessToken)).data.data;
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    if (session === active) {
      refreshing ??= authenticate('refresh', undefined, owner).finally(() => {
        refreshing = undefined;
      });
      await refreshing;
    }
    if (!session || session.user.id !== owner) throw new Error('Please sign in again.');
    return (await send(session.accessToken)).data.data;
  }
}

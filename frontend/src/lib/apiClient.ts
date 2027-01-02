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

async function accountResponse<T>(owner: string, config: AxiosRequestConfig) {
  const current = generation;
  const active = session;
  if (!active || active.user.id !== owner) throw new Error('Please sign in again.');
  const checkOwner = () => {
    if (generation !== current || session?.user.id !== owner)
      throw new Error('Session changed. Please sign in again.');
  };
  const send = async (token: string) => {
    const response = await apiClient.request<T>({
      ...config,
      headers: { Authorization: 'Bearer ' + token },
    });
    checkOwner();
    return response;
  };
  try {
    return await send(active.accessToken);
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    checkOwner();
    if (session === active) {
      refreshing ??= authenticate('refresh', undefined, owner).finally(() => {
        if (current === generation) refreshing = undefined;
      });
      await refreshing;
    }
    if (!session || session.user.id !== owner) throw new Error('Please sign in again.');
    checkOwner();
    return send(session.accessToken);
  }
}

export async function accountRequest<T>(owner: string, config: AxiosRequestConfig) {
  return (await accountResponse<{ data: T }>(owner, config)).data.data;
}
export async function accountCsv(owner: string, config: AxiosRequestConfig) {
  const response = await accountResponse<string>(owner, config);
  if (
    typeof response.data !== 'string' ||
    !/^text\/csv(?:;|$)/i.test(String(response.headers['content-type'] ?? ''))
  )
    throw new Error('The server did not return a CSV report.');
  return response.data;
}

import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { storageKeys } from '../config/storage';

const api = axios.create({ baseURL: import.meta.env.VITE_API });

export function setAuthToken(token: string | null) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

const storedToken = localStorage.getItem(storageKeys.token);
if (storedToken) setAuthToken(storedToken);

/**
 * Renovação do token: o back responde 401 com esta mensagem quando o JWT
 * expira. As requisições que falharem enquanto a renovação roda esperam
 * numa fila e são refeitas com o token novo.
 */
const EXPIRED_MESSAGE = 'Token expirou, refaça o login.';

let onSessionExpired: () => void = () => undefined;
export function registerSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

let refreshPromise: Promise<string> | null = null;

async function refreshToken(): Promise<string> {
  const current = localStorage.getItem(storageKeys.refreshToken);
  if (!current) throw new Error('Sem refresh token');

  const { data } = await axios.post<{ token: string; refresh_token: string }>(
    'sessions/refresh-token',
    { current_refresh_token: current },
    { baseURL: import.meta.env.VITE_API },
  );

  localStorage.setItem(storageKeys.token, data.token);
  localStorage.setItem(storageKeys.refreshToken, data.refresh_token);
  setAuthToken(data.token);
  return data.token;
}

api.interceptors.response.use(
  response => response,
  async (error: AxiosError<{ message?: string }>) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retried?: boolean })
      | undefined;

    if (error.response?.status !== 401 || !original) {
      return Promise.reject(error);
    }

    if (
      error.response.data?.message === EXPIRED_MESSAGE &&
      !original._retried
    ) {
      original._retried = true;
      try {
        refreshPromise ??= refreshToken().finally(() => {
          refreshPromise = null;
        });
        const token = await refreshPromise;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        onSessionExpired();
        return Promise.reject(error);
      }
    }

    onSessionExpired();
    return Promise.reject(error);
  },
);

export default api;

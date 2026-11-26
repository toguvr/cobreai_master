import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { storageKeys } from '../config/storage';
import api, { registerSessionExpiredHandler, setAuthToken } from '../services/api';
import { checkMasterAccess } from '../services/master';
import { getErrorStatus } from '../utils/errors';
import type { SessionUser } from '../types';

interface SignInCredentials {
  email: string;
  password: string;
}

interface AuthContextData {
  user: SessionUser | null;
  signIn: (credentials: SignInCredentials) => Promise<void>;
  signOut: () => void;
}

export class NoMasterAccessError extends Error {
  constructor() {
    super('Seu usuário não tem acesso ao Cobreai Master.');
  }
}

const AuthContext = createContext<AuthContextData | null>(null);

function readStoredUser(): SessionUser | null {
  const token = localStorage.getItem(storageKeys.token);
  const raw = localStorage.getItem(storageKeys.user);
  if (!token || !raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

function clearStorage() {
  localStorage.removeItem(storageKeys.token);
  localStorage.removeItem(storageKeys.refreshToken);
  localStorage.removeItem(storageKeys.user);
  setAuthToken(null);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(readStoredUser);

  const signOut = useCallback(() => {
    api.delete('sessions/logout').catch(() => undefined);
    clearStorage();
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      clearStorage();
      setUser(null);
      navigate('/login', { replace: true });
    });
  }, [navigate]);

  const signIn = useCallback(
    async ({ email, password }: SignInCredentials) => {
      const { data } = await api.post<{
        token: string;
        refresh_token: string;
        user: SessionUser;
      }>('sessions', { email, password });

      setAuthToken(data.token);

      // O acesso ao Master é a linha em master_access, não o papel do
      // usuário: quem responde é o back.
      try {
        await checkMasterAccess();
      } catch (error) {
        setAuthToken(null);
        if (getErrorStatus(error) === 403) throw new NoMasterAccessError();
        throw error;
      }

      const sessionUser: SessionUser = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
      };

      localStorage.setItem(storageKeys.token, data.token);
      localStorage.setItem(storageKeys.refreshToken, data.refresh_token);
      localStorage.setItem(storageKeys.user, JSON.stringify(sessionUser));
      setUser(sessionUser);
    },
    [],
  );

  return (
    <AuthContext.Provider value={{ user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextData {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth fora do AuthProvider');
  return context;
}

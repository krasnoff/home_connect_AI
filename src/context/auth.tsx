import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import type { AuthTokens } from '@/types/auth';

type Auth = { tokens: AuthTokens | null; isLoggedIn: boolean; login: (tokens: AuthTokens) => void; logout: () => void };
const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  return <AuthContext.Provider value={{ tokens, isLoggedIn: tokens !== null, login: setTokens, logout: () => setTokens(null) }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth requires AuthProvider');
  return auth;
}

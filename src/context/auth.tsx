import { createContext, useContext, useState, type PropsWithChildren } from 'react';

type Auth = { isLoggedIn: boolean; login: (username: string, password: string) => boolean; logout: () => void };
const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  function login(username: string, password: string) {
    // Temporary local authentication; replace with a backend when available.
    const valid = username === 'admin' && password === 'admin';
    if (valid) setIsLoggedIn(true);
    return valid;
  }
  return <AuthContext.Provider value={{ isLoggedIn, login, logout: () => setIsLoggedIn(false) }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth requires AuthProvider');
  return auth;
}

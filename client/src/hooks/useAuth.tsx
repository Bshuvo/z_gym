// Keeps track of "who is logged in". The browser holds the HttpOnly cookie; we ask the server
// GET /auth/me to learn who it belongs to and store the answer with TanStack Query.
import { createContext, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, setUnauthorizedHandler } from '../services/api';
import type { CurrentUser } from '../types';

interface AuthContextValue {
  user: CurrentUser | null;
  isLoading: boolean;
  loadError: Error | null;
  login: (email: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<CurrentUser>('/auth/me');
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 5 * 60_000,
  });

  // If any request gets a 401 (cookie expired), forget the user so the router sends them to /login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  const value: AuthContextValue = {
    user: meQuery.data ?? null,
    isLoading: meQuery.isLoading,
    loadError: meQuery.error,
    login: async (email, password) => {
      const user = await api.post<CurrentUser>('/auth/login', { email, password });
      queryClient.clear(); // drop any data cached for a previous user
      queryClient.setQueryData(['me'], user);
      return user;
    },
    logout: async () => {
      try {
        await api.post('/auth/logout');
      } finally {
        queryClient.clear();
        queryClient.setQueryData(['me'], null);
      }
    },
    refreshUser: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

// For pages that only render for logged-in users.
export function useCurrentUser(): CurrentUser {
  const { user } = useAuth();
  if (!user) throw new Error('No logged-in user');
  return user;
}

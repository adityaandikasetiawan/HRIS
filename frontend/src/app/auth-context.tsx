import * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, setCsrfToken } from '@/lib/api-client';
import type { AuthSessionResponse, AuthenticatedUser, DataScope } from '@/types/api';

interface AuthContextValue {
  user: AuthenticatedUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (code: string) => boolean;
  hasAnyPermission: (codes: string[]) => boolean;
  permissionScope: (code: string) => DataScope | null;
  login: (email: string, password: string) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      const res = await apiRequest<AuthSessionResponse>('/auth/me');
      return res.data;
    },
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (meQuery.data?.csrf_token) {
      setCsrfToken(meQuery.data.csrf_token);
    } else if (meQuery.isError) {
      setCsrfToken(null);
    }
  }, [meQuery.data, meQuery.isError]);

  const user = meQuery.data?.user ?? null;

  const permissionMap = useMemo(() => {
    const map = new Map<string, DataScope>();
    if (user) {
      for (const grant of user.permissions) {
        map.set(grant.code.toLowerCase(), grant.data_scope);
      }
    }
    return map;
  }, [user]);

  const hasPermission = useCallback(
    (code: string) => permissionMap.has(code.toLowerCase()),
    [permissionMap]
  );

  const hasAnyPermission = useCallback(
    (codes: string[]) => codes.some((c) => permissionMap.has(c.toLowerCase())),
    [permissionMap]
  );

  const permissionScope = useCallback(
    (code: string) => permissionMap.get(code.toLowerCase()) ?? null,
    [permissionMap]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<AuthSessionResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setCsrfToken(res.data.csrf_token);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, res.data);
      return res.data.user;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setCsrfToken(null);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.clear();
    }
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
  }, [queryClient]);

  const value: AuthContextValue = {
    user,
    isLoading: meQuery.isLoading,
    isAuthenticated: Boolean(user),
    hasPermission,
    hasAnyPermission,
    permissionScope,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

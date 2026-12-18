import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/app/auth-context';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { LoginPage } from './LoginPage';

function renderAuthApp(initialRoute = '/login') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute requiredPermission="dashboard.read">
                  <div>Dashboard Content</div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings/users"
              element={
                <ProtectedRoute requiredPermission="user.read">
                  <div>Users Admin</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Authentication & Route Protection flow', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('validates login form and authenticates without storing secrets in localStorage', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/me')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: false,
              error: { code: 'UNAUTHORIZED', message: 'No session' },
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.endsWith('/auth/login') && init?.method === 'POST') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: true,
              data: {
                csrf_token: 'csrf-tok',
                user: {
                  id: 'u1',
                  email: 'hr@company.local',
                  full_name: 'HR Admin',
                  is_active: true,
                  employee_id: null,
                  department_id: null,
                  roles: [{ id: 'r1', code: 'HR_ADMIN', name: 'HR Admin' }],
                  permissions: [{ code: 'dashboard.read', data_scope: 'ALL' }],
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAuthApp('/login');

    const submitBtn = await screen.findByRole('button', { name: 'Sign In' });
    await user.click(submitBtn);
    expect(await screen.findByText(/valid work email/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email Address/i), 'hr@company.local');
    await user.type(screen.getByLabelText(/Password/i), 'ChangeMe!12345');
    await user.click(submitBtn);

    expect(await screen.findByText('Dashboard Content')).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it('blocks manual URL navigation when user lacks required route permission', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            csrf_token: 'csrf-tok',
            user: {
              id: 'u2',
              email: 'emp@company.local',
              full_name: 'Regular Employee',
              is_active: true,
              employee_id: 'e1',
              department_id: 'd1',
              roles: [{ id: 'r2', code: 'EMPLOYEE', name: 'Employee' }],
              permissions: [{ code: 'dashboard.read', data_scope: 'OWN' }],
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    renderAuthApp('/settings/users');

    await waitFor(() => {
      expect(screen.getByText('Access Denied')).toBeInTheDocument();
    });
    expect(screen.queryByText('Users Admin')).not.toBeInTheDocument();
  });
});

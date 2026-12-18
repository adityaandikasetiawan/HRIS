import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, setCsrfToken } from './api-client';

describe('apiRequest integration behavior', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setCsrfToken(null);
  });

  it('sends credentials: include and X-CSRF-Token on state-changing requests', async () => {
    setCsrfToken('csrf-secret-123');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { id: '1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/branches', {
      method: 'POST',
      body: { branch_code: 'HQ', branch_name: 'Head Office' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/branches');
    expect(init.credentials).toBe('include');
    const headers = new Headers(init.headers);
    expect(headers.get('X-CSRF-Token')).toBe('csrf-secret-123');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('omits X-CSRF-Token on GET requests and /auth/login', async () => {
    setCsrfToken('csrf-secret-123');
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ success: true, data: {} }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/auth/me');
    const [, getInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(getInit.headers).get('X-CSRF-Token')).toBeNull();

    await apiRequest('/auth/login', { method: 'POST', body: { email: 'a@b.c', password: 'x' } });
    const [, loginInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(new Headers(loginInit.headers).get('X-CSRF-Token')).toBeNull();
  });

  it('throws structured ApiError when server returns an error envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: { code: 'DUPLICATE_RESOURCE', message: 'Employee number exists' },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/employees', { method: 'POST', body: {} })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'DUPLICATE_RESOURCE',
      message: 'Employee number exists',
    } satisfies Partial<ApiError>);
  });
});

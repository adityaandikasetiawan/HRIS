import { env } from './env';
import type { ApiErrorBody, ApiResponse } from '@/types/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  inMemoryCsrfToken = token;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

export function getCsrfToken(): string | null {
  return readCookie('hris_csrf') ?? inMemoryCsrfToken;
}

export function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      sp.set(key, String(val));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  isFormData?: boolean;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const json = (await res.json()) as ApiErrorBody;
    if (json?.error?.message) {
      return new ApiError(
        res.status,
        json.error.code ?? 'API_ERROR',
        json.error.message,
        (json.error as { details?: unknown }).details
      );
    }
  } catch {
    // Non-JSON error body fallback
  }
  return new ApiError(res.status, 'HTTP_ERROR', res.statusText || 'Request failed');
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> {
  const { body, isFormData, headers: customHeaders, method = 'GET', ...rest } = options;

  if (env.useMockApi) {
    const { handleMockRequest } = await import('./mock-api');
    return handleMockRequest<T>(path, method, body);
  }

  const headers = new Headers(customHeaders);
  if (!isFormData && body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const upperMethod = method.toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod) && !path.endsWith('/auth/login')) {
    const csrf = getCsrfToken();
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
  }

  const res = await fetch(`${env.apiBaseUrl}${path}`, {
    method: upperMethod,
    credentials: 'include',
    headers,
    body: body === undefined ? undefined : isFormData ? (body as BodyInit) : JSON.stringify(body),
    ...rest,
  });

  const isAuthOrHealth = path.startsWith('/auth') || path.startsWith('/health');
  if (res.status === 404 && !isAuthOrHealth && import.meta.env.MODE !== 'test') {
    const { handleMockRequest } = await import('./mock-api');
    return handleMockRequest<T>(path, method, body);
  }

  if (!res.ok) {
    if (path.startsWith('/auth/me') && res.status === 401 && import.meta.env.MODE !== 'test') {
      const { syncMockAuthUser } = await import('./mock-api');
      syncMockAuthUser(null);
    }
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return { success: true, data: undefined as T };
  }

  const json = (await res.json()) as ApiResponse<T>;

  if (import.meta.env.MODE !== 'test') {
    if (path === '/auth/login' || path === '/auth/me') {
      const authData = json.data as
        | {
            user?: {
              id: string;
              email: string;
              full_name: string;
              is_active: boolean;
              roles?: Array<{ id: string; code: string }>;
            };
          }
        | undefined;
      if (authData?.user?.id) {
        const { syncMockAuthUser } = await import('./mock-api');
        syncMockAuthUser(authData.user);
      }
    } else if (path === '/auth/logout') {
      const { syncMockAuthUser } = await import('./mock-api');
      syncMockAuthUser(null);
    }
  }

  return json;
}

export async function apiDownload(path: string, fallbackFilename: string): Promise<void> {
  if (env.useMockApi) {
    const { handleMockDownload } = await import('./mock-api');
    return handleMockDownload(path, fallbackFilename);
  }

  const res = await fetch(`${env.apiBaseUrl}${path}`, {
    method: 'GET',
    credentials: 'include',
  });

  if (res.status === 404 && import.meta.env.MODE !== 'test') {
    const { handleMockDownload } = await import('./mock-api');
    return handleMockDownload(path, fallbackFilename);
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition');
  let filename = fallbackFilename;
  const match = disposition?.match(/filename="([^"]+)"/);
  if (match?.[1]) {
    filename = match[1];
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

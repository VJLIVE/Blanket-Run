import type { Page, PaginationMeta } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '/api/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  formData?: FormData;
  retry?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;

function shouldAttemptRefresh(path: string): boolean {
  return !(
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/refresh') ||
    path.startsWith('/auth/logout')
  );
}

async function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<{ data: T; meta?: { pagination?: PaginationMeta } }> {
  const { body, formData, retry = true, headers, ...rest } = options;
  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(formData ? {} : body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(headers as Record<string, string> | undefined),
    },
    ...(formData ? { body: formData } : body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 401 && retry && shouldAttemptRefresh(path)) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return request<T>(path, { ...options, retry: false });
    }
  }

  const payload = (await response.json().catch(() => null)) as
    | { data?: T; meta?: { pagination?: PaginationMeta }; error?: { message?: string; code?: string; details?: unknown } }
    | null;

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message ?? `Request failed (${response.status}).`,
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.details,
    );
  }

  return { data: (payload?.data ?? null) as T, meta: payload?.meta };
}

function buildQuery(params?: Record<string, string | number | boolean | null | undefined>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const api = {
  async get<T>(path: string, params?: Record<string, string | number | boolean | null | undefined>): Promise<T> {
    const result = await request<T>(`${path}${buildQuery(params)}`, { method: 'GET' });
    return result.data;
  },

  async getPage<T>(path: string, params?: Record<string, string | number | boolean | null | undefined>): Promise<Page<T>> {
    const result = await request<T[]>(`${path}${buildQuery(params)}`, { method: 'GET' });
    if (!result.meta?.pagination) {
      return {
        items: result.data ?? [],
        pagination: { page: 1, limit: 20, total: result.data?.length ?? 0, totalPages: 1 },
      };
    }
    return { items: result.data ?? [], pagination: result.meta.pagination };
  },

  async post<T>(path: string, body?: unknown): Promise<T> {
    const result = await request<T>(path, { method: 'POST', body });
    return result.data;
  },

  async patch<T>(path: string, body?: unknown): Promise<T> {
    const result = await request<T>(path, { method: 'PATCH', body });
    return result.data;
  },

  async del<T>(path: string): Promise<T> {
    const result = await request<T>(path, { method: 'DELETE' });
    return result.data;
  },

  async upload<T>(path: string, file: File): Promise<T> {
    const formData = new FormData();
    formData.append('file', file);
    const result = await request<T>(path, { method: 'PATCH', formData });
    return result.data;
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (Array.isArray(error.details) && error.details.length > 0) {
      return error.details.join(' ');
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

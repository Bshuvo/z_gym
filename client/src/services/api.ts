// The ONLY place that calls fetch(). Every page uses these helpers, so cookies, JSON parsing and
// error handling are written once.
import type { Page, PageMeta } from '../types';

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldError[];

  constructor(status: number, message: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = Record<string, QueryValue>;

// AuthProvider registers a function here to run when the server says "401: not logged in".
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

function buildUrl(path: string, query?: QueryParams): string {
  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function request(method: string, path: string, options: { body?: unknown; query?: QueryParams } = {}) {
  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      credentials: 'include', // send/receive the HttpOnly auth cookie
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.');
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login') && path !== '/auth/me') onUnauthorized?.();
    throw new ApiError(
      response.status,
      payload?.message ?? 'Something went wrong. Please try again.',
      payload?.errors ?? [],
    );
  }
  return payload as { data: unknown; meta?: PageMeta };
}

export const api = {
  async get<T>(path: string, query?: QueryParams): Promise<T> {
    return (await request('GET', path, { query })).data as T;
  },
  // For list endpoints that return { data: [...], meta: {...} }
  async getPage<T>(path: string, query?: QueryParams): Promise<Page<T>> {
    const result = await request('GET', path, { query });
    return { items: result.data as T[], meta: result.meta as PageMeta };
  },
  async post<T>(path: string, body?: unknown): Promise<T> {
    return (await request('POST', path, { body: body ?? {} })).data as T;
  },
  async patch<T>(path: string, body?: unknown): Promise<T> {
    return (await request('PATCH', path, { body: body ?? {} })).data as T;
  },
  async put<T>(path: string, body?: unknown): Promise<T> {
    return (await request('PUT', path, { body: body ?? {} })).data as T;
  },
  async delete<T>(path: string): Promise<T> {
    return (await request('DELETE', path)).data as T;
  },
};

// Hand-written cookie helpers (the project does not use the cookie-parser package).
import type { Request, Response } from 'express';
import { env, isProduction } from '../config/env';

export const AUTH_COOKIE_NAME = 'zgym_token';

// Cookie flags explained:
//  HttpOnly  -> JavaScript in the browser cannot read the token (protects against XSS theft)
//  SameSite  -> Lax in development; None+Secure in production because the frontend and API
//               usually live on different domains (Vercel + Render)
//  Max-Age   -> same lifetime as the JWT
function cookieAttributes(maxAgeSeconds: number): string {
  const sameSite = isProduction ? 'SameSite=None; Secure' : 'SameSite=Lax';
  return `Path=/; HttpOnly; Max-Age=${maxAgeSeconds}; ${sameSite}`;
}

export function setAuthCookie(res: Response, token: string) {
  const maxAge = env.JWT_EXPIRES_IN_DAYS * 24 * 60 * 60;
  res.setHeader('Set-Cookie', `${AUTH_COOKIE_NAME}=${token}; ${cookieAttributes(maxAge)}`);
}

export function clearAuthCookie(res: Response) {
  res.setHeader('Set-Cookie', `${AUTH_COOKIE_NAME}=; ${cookieAttributes(0)}`);
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}

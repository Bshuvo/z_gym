// Hand-written CORS (no `cors` package). Only the configured frontend origin may call the API
// with cookies. For state-changing requests from any OTHER origin we answer 403 - this also
// gives a basic defence against cross-site request forgery (CSRF).
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

export function corsMiddleware(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;

  if (origin) {
    if (origin === env.CLIENT_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Vary', 'Origin');
    } else if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      res.status(403).json({ success: false, message: 'Requests from this origin are not allowed.' });
      return;
    }
  }

  // Browsers send an OPTIONS "preflight" request first; answer it and stop.
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
}

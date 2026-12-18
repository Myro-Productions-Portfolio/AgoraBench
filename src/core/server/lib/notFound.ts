import path from 'node:path';
import type { RequestHandler } from 'express';
import { matchRoute } from '@shared/routes';

export const apiNotFound: RequestHandler = (_req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
};

/* The SPA shell is served for every path; only paths the route manifest knows
   are a 200. Unknown paths (and missing /assets/*) get the shell with a 404 so
   the client can render its not-found page. */
export function spaFallback(clientDist: string): RequestHandler {
  const indexHtml = path.join(clientDist, 'index.html');
  return (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(matchRoute(req.path) ? 200 : 404).sendFile(indexHtml);
  };
}

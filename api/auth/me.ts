import type { IncomingMessage, ServerResponse } from 'http';
import { extractBearerFromHeader, verifyGoogleAccessToken } from '../../lib/apiCore.ts';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const token = extractBearerFromHeader(req.headers.authorization);
  if (!token) {
    sendJson(res, 401, { error: 'AUTH_REQUIRED' });
    return;
  }
  const profile = await verifyGoogleAccessToken(token);
  if (!profile) {
    sendJson(res, 401, { error: 'INVALID_TOKEN' });
    return;
  }
  sendJson(res, 200, { user: profile });
}

import type { IncomingMessage, ServerResponse } from 'http';
import { getPublicConfig } from '../lib/apiCore.ts';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(JSON.stringify(payload));
}

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  sendJson(res, 200, getPublicConfig());
}

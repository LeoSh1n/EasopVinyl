import type { IncomingMessage, ServerResponse } from 'http';
import { extractBearerFromHeader, searchYoutubeWithCovers } from '../../lib/apiCore.ts';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/api/youtube/search', 'http://localhost');
  const rawQ = (url.searchParams.get('q') || '').trim();
  const bearer = extractBearerFromHeader(req.headers.authorization);
  const { status, body } = await searchYoutubeWithCovers(rawQ, bearer);
  sendJson(res, status, body);
}

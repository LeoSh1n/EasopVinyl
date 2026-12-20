import type { IncomingMessage, ServerResponse } from 'http';
import { extractBearerFromHeader, lookupYoutubeVideoWithCover } from '../../lib/apiCore.ts';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/api/youtube/video', 'http://localhost');
  const videoId = (url.searchParams.get('id') || '').trim();
  const bearer = extractBearerFromHeader(req.headers.authorization);
  const { status, body } = await lookupYoutubeVideoWithCover(videoId, bearer);
  sendJson(res, status, body);
}

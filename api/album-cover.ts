import type { IncomingMessage, ServerResponse } from 'http';
import { lookupAlbumCovers } from '../lib/apiCore.ts';

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/api/album-cover', 'http://localhost');
  const rawQ = (url.searchParams.get('q') || '').trim();
  const rawArtist = (url.searchParams.get('artist') || '').trim();
  const rawTitle = (url.searchParams.get('title') || '').trim();

  if (!rawQ && !rawTitle) {
    sendJson(res, 400, { error: 'MISSING_QUERY', candidates: [] });
    return;
  }

  const candidates = await lookupAlbumCovers(
    rawQ.slice(0, 120),
    rawArtist.slice(0, 80),
    rawTitle.slice(0, 100)
  );
  sendJson(res, 200, { best: candidates[0] ?? null, candidates });
}

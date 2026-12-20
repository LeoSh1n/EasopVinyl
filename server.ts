import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  extractBearerFromHeader,
  getPublicConfig,
  lookupAlbumCovers,
  lookupYoutubeVideoWithCover,
  searchYoutubeWithCovers,
  verifyGoogleAccessToken,
} from './lib/apiCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public non-secret configuration (never leaks YOUTUBE_API_KEY)
  app.get('/api/config', (_req: Request, res: Response) => {
    res.json(getPublicConfig());
  });

  // Verify Google OAuth 2.0 Bearer token server-side
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const token = extractBearerFromHeader(req.headers.authorization);
    if (!token) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    const profile = await verifyGoogleAccessToken(token);
    if (!profile) {
      res.status(401).json({ error: 'INVALID_TOKEN' });
      return;
    }
    res.json({ user: profile });
  });

  // Official square album cover search proxy (iTunes Search -> MusicBrainz/Cover Art Archive)
  app.get('/api/album-cover', async (req: Request, res: Response) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawArtist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim() : '';

    if (!rawQ && !rawTitle) {
      res.status(400).json({ error: 'MISSING_QUERY', candidates: [] });
      return;
    }

    const candidates = await lookupAlbumCovers(
      rawQ.slice(0, 120),
      rawArtist.slice(0, 80),
      rawTitle.slice(0, 100)
    );
    res.json({
      best: candidates[0] ?? null,
      candidates,
    });
  });

  // Server-side YouTube Data API v3 search proxy + automatic square album cover enrichment
  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const bearer = extractBearerFromHeader(req.headers.authorization);
    const { status, body } = await searchYoutubeWithCovers(rawQ, bearer);
    res.status(status).json(body);
  });

  // Server-side video metadata lookup + genuine album cover lookup for direct URL/ID input
  app.get('/api/youtube/video', async (req: Request, res: Response) => {
    const videoId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    const bearer = extractBearerFromHeader(req.headers.authorization);
    const { status, body } = await lookupYoutubeVideoWithCover(videoId, bearer);
    res.status(status).json(body);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EasopVinyl server running on http://localhost:${PORT}`);
  });
}

void createApp();

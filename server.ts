import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  cleanTrackTitleForAlbumSearch,
  parseIsoDurationSeconds,
  scoreAlbumCandidate,
  upgradeItunesArtworkUrl,
} from './src/utils/albumCover.ts';
import type { AlbumCoverCandidate } from './src/utils/albumCover.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const YT_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const albumCoverCache = new Map<string, CacheEntry<AlbumCoverCandidate[]>>();
const videoMetaCache = new Map<string, CacheEntry<Record<string, unknown>>>();

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T): void {
  if (map.size > 250) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) return null;
  return token;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5500
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 504, data: null };
  } finally {
    clearTimeout(timer);
  }
}

interface ItunesItem {
  trackId?: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
}

interface MusicBrainzRelease {
  id?: string;
  title?: string;
  'artist-credit'?: Array<{ name?: string }>;
}

async function lookupAlbumCovers(
  rawQuery: string,
  rawArtist = '',
  rawTitle = ''
): Promise<AlbumCoverCandidate[]> {
  const cleaned = cleanTrackTitleForAlbumSearch(rawTitle || rawQuery, rawArtist);
  const searchTerm = (rawQuery || cleaned.query).trim().slice(0, 120);
  if (!searchTerm) return [];

  const cacheKey = `${searchTerm.toLowerCase()}|${cleaned.artist.toLowerCase()}|${cleaned.title.toLowerCase()}`;
  const cached = getCached(albumCoverCache, cacheKey);
  if (cached) return cached;

  const candidates: AlbumCoverCandidate[] = [];

  // Primary: iTunes Search API (official square album artwork, no API key required)
  const itunesUrl = new URL('https://itunes.apple.com/search');
  itunesUrl.searchParams.set('media', 'music');
  itunesUrl.searchParams.set('entity', 'song');
  itunesUrl.searchParams.set('limit', '10');
  itunesUrl.searchParams.set('term', cleaned.query || searchTerm);

  const itunesRes = await fetchJsonWithTimeout(itunesUrl.toString(), {}, 4500);
  if (itunesRes.ok && itunesRes.data && typeof itunesRes.data === 'object') {
    const results = (itunesRes.data as { results?: ItunesItem[] }).results ?? [];
    const seenUrls = new Set<string>();
    for (const item of results) {
      const upgraded = upgradeItunesArtworkUrl(item.artworkUrl100, 600);
      if (!upgraded || seenUrls.has(upgraded)) continue;
      seenUrls.add(upgraded);
      candidates.push({
        id: `itunes-${item.trackId ?? item.collectionId ?? candidates.length}`,
        coverUrl: upgraded,
        title: item.trackName || item.collectionName || cleaned.title,
        artist: item.artistName || cleaned.artist,
        album: item.collectionName || '',
        source: 'itunes',
      });
    }
  }

  // Fallback: MusicBrainz + Cover Art Archive (front cover) when iTunes yields no match
  if (candidates.length === 0) {
    const mbUrl = new URL('https://musicbrainz.org/ws/2/release');
    mbUrl.searchParams.set('query', cleaned.query || searchTerm);
    mbUrl.searchParams.set('limit', '4');
    mbUrl.searchParams.set('fmt', 'json');

    const mbRes = await fetchJsonWithTimeout(
      mbUrl.toString(),
      { headers: { 'User-Agent': 'EasopVinyl/1.0 (https://localhost)' } },
      4500
    );

    if (mbRes.ok && mbRes.data && typeof mbRes.data === 'object') {
      const releases = (mbRes.data as { releases?: MusicBrainzRelease[] }).releases ?? [];
      for (const rel of releases) {
        if (!rel.id) continue;
        const coverUrl = `https://coverartarchive.org/release/${encodeURIComponent(rel.id)}/front-500`;
        candidates.push({
          id: `mb-${rel.id}`,
          coverUrl,
          title: rel.title || cleaned.title,
          artist: rel['artist-credit']?.[0]?.name || cleaned.artist,
          album: rel.title || '',
          source: 'coverart',
        });
      }
    }
  }

  const ranked = candidates
    .map((candidate) => ({
      candidate,
      score: scoreAlbumCandidate(candidate, cleaned.title, cleaned.artist),
    }))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.candidate)
    .slice(0, 8);

  setCached(albumCoverCache, cacheKey, ranked);
  return ranked;
}

async function verifyGoogleAccessToken(
  token: string
): Promise<{ email: string; name: string; picture: string } | null> {
  const res = await fetchJsonWithTimeout(
    'https://www.googleapis.com/oauth2/v3/userinfo',
    { headers: { Authorization: `Bearer ${token}` } },
    4500
  );
  if (!res.ok || !res.data || typeof res.data !== 'object') return null;
  const profile = res.data as { email?: string; name?: string; picture?: string };
  if (!profile.email) return null;
  return {
    email: profile.email,
    name: profile.name || profile.email.split('@')[0],
    picture: profile.picture || '',
  };
}

function getYoutubeApiKey(): string {
  return (process.env.YOUTUBE_API_KEY || '').trim();
}

function getGoogleClientId(): string {
  return (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
}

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
    res.json({
      hasYoutubeApiKey: Boolean(getYoutubeApiKey()),
      googleClientId: getGoogleClientId(),
    });
  });

  // Verify Google OAuth 2.0 Bearer token server-side
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const token = extractBearerToken(req);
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
    if (!rawQ || rawQ.length > 120) {
      res.status(400).json({ error: 'INVALID_QUERY', results: [] });
      return;
    }

    const apiKey = getYoutubeApiKey();
    const bearer = extractBearerToken(req);

    if (!apiKey && !bearer) {
      res.status(503).json({ error: 'YOUTUBE_API_NOT_CONFIGURED', results: [] });
      return;
    }

    const ytUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    ytUrl.searchParams.set('part', 'snippet');
    ytUrl.searchParams.set('type', 'video');
    ytUrl.searchParams.set('videoCategoryId', '10');
    ytUrl.searchParams.set('maxResults', '12');
    ytUrl.searchParams.set('q', rawQ);
    if (apiKey) {
      ytUrl.searchParams.set('key', apiKey);
    }

    const headers: Record<string, string> = {};
    if (!apiKey && bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }

    const ytRes = await fetchJsonWithTimeout(ytUrl.toString(), { headers }, 6500);
    if (!ytRes.ok || !ytRes.data || typeof ytRes.data !== 'object') {
      const apiErr = (ytRes.data as { error?: { errors?: Array<{ reason?: string }> } } | null)?.error;
      const reason = apiErr?.errors?.[0]?.reason;
      if (reason === 'quotaExceeded' || ytRes.status === 403) {
        res.status(429).json({ error: 'QUOTA_EXCEEDED', results: [] });
        return;
      }
      if (ytRes.status === 401) {
        res.status(401).json({ error: 'AUTH_INVALID', results: [] });
        return;
      }
      res.status(502).json({ error: 'YOUTUBE_SEARCH_FAILED', results: [] });
      return;
    }

    interface YtSearchItem {
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
    }

    const items = (ytRes.data as { items?: YtSearchItem[] }).items ?? [];
    const validItems = items.filter((item) => item.id?.videoId && YT_ID_REGEX.test(item.id.videoId));

    // Enrich results in parallel with genuine square album covers instead of wide video thumbnails
    const results = await Promise.all(
      validItems.map(async (item) => {
        const youtubeId = item.id?.videoId as string;
        const rawTitle = decodeHtmlEntities(item.snippet?.title || '제목 없는 트랙');
        const rawChannel = decodeHtmlEntities(item.snippet?.channelTitle || 'YouTube');
        const cleaned = cleanTrackTitleForAlbumSearch(rawTitle, rawChannel);

        let bestCover: AlbumCoverCandidate | undefined;
        try {
          const covers = await Promise.race([
            lookupAlbumCovers(cleaned.query, cleaned.artist, cleaned.title),
            new Promise<AlbumCoverCandidate[]>((resolve) => setTimeout(() => resolve([]), 3200)),
          ]);
          const top = covers[0];
          if (top && scoreAlbumCandidate(top, cleaned.title, cleaned.artist) >= 1) {
            bestCover = top;
          }
        } catch {
          bestCover = undefined;
        }

        const fallbackThumb =
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.medium?.url ||
          item.snippet?.thumbnails?.default?.url ||
          '';

        return {
          youtubeId,
          title: bestCover?.title || cleaned.title || rawTitle,
          videoTitle: rawTitle,
          artist: bestCover?.artist || cleaned.artist || rawChannel,
          album: bestCover?.album || '',
          coverUrl: bestCover?.coverUrl || fallbackThumb,
          coverSource: bestCover ? 'album' : 'thumbnail',
          coverCropScale: 1,
          source: 'api' as const,
        };
      })
    );

    res.json({ results });
  });

  // Server-side video metadata lookup + genuine album cover lookup for direct URL/ID input
  app.get('/api/youtube/video', async (req: Request, res: Response) => {
    const videoId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!YT_ID_REGEX.test(videoId)) {
      res.status(400).json({ error: 'INVALID_VIDEO_ID' });
      return;
    }

    const cached = getCached(videoMetaCache, videoId);
    if (cached) {
      res.json(cached);
      return;
    }

    const apiKey = getYoutubeApiKey();
    const bearer = extractBearerToken(req);

    let rawTitle = '';
    let rawChannel = '';
    let duration = 210;
    let fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    if (apiKey || bearer) {
      const ytUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
      ytUrl.searchParams.set('part', 'snippet,contentDetails');
      ytUrl.searchParams.set('id', videoId);
      if (apiKey) ytUrl.searchParams.set('key', apiKey);
      const headers: Record<string, string> = {};
      if (!apiKey && bearer) headers.Authorization = `Bearer ${bearer}`;

      const ytRes = await fetchJsonWithTimeout(ytUrl.toString(), { headers }, 5500);
      if (ytRes.ok && ytRes.data && typeof ytRes.data === 'object') {
        const item = (
          ytRes.data as {
            items?: Array<{
              snippet?: {
                title?: string;
                channelTitle?: string;
                thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
              };
              contentDetails?: { duration?: string };
            }>;
          }
        ).items?.[0];
        if (item?.snippet) {
          rawTitle = decodeHtmlEntities(item.snippet.title || '');
          rawChannel = decodeHtmlEntities(item.snippet.channelTitle || '');
          fallbackThumb =
            item.snippet.thumbnails?.high?.url ||
            item.snippet.thumbnails?.medium?.url ||
            fallbackThumb;
        }
        const parsedSec = parseIsoDurationSeconds(item?.contentDetails?.duration);
        if (parsedSec > 0) duration = parsedSec;
      }
    }

    // Fallback to YouTube's public oEmbed (no API key needed) to get title/author when secret isn't set
    if (!rawTitle) {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const oembedRes = await fetchJsonWithTimeout(oembedUrl, {}, 4000);
      if (oembedRes.ok && oembedRes.data && typeof oembedRes.data === 'object') {
        const oe = oembedRes.data as { title?: string; author_name?: string };
        rawTitle = oe.title || '';
        rawChannel = oe.author_name || '';
      }
    }

    const cleaned = rawTitle
      ? cleanTrackTitleForAlbumSearch(rawTitle, rawChannel)
      : { query: '', artist: '', title: '' };
    const covers = cleaned.query
      ? await lookupAlbumCovers(cleaned.query, cleaned.artist, cleaned.title)
      : [];
    const bestCover = covers[0];

    const payload = {
      youtubeId: videoId,
      title: bestCover?.title || cleaned.title || rawTitle || `YouTube Track (${videoId})`,
      videoTitle: rawTitle,
      artist: bestCover?.artist || cleaned.artist || rawChannel || 'YouTube Audio',
      album: bestCover?.album || '',
      duration,
      coverUrl: bestCover?.coverUrl || fallbackThumb,
      coverSource: bestCover ? 'album' : 'thumbnail',
      candidates: covers,
    };

    setCached(videoMetaCache, videoId, payload);
    res.json(payload);
  });

  // Frontend middleware / static build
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

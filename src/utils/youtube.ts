import type {
  AlbumCoverCandidate,
  CoverSource,
  SearchResult,
  ServerConfig,
} from '../types';

const YT_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts an 11-character YouTube video ID from a URL or raw ID string.
 * Returns null if the input does not match a valid YouTube reference.
 */
export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YT_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0];
      return seg && YT_ID_REGEX.test(seg) ? seg : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && YT_ID_REGEX.test(vParam)) return vParam;

      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex(
        (p) => p === 'embed' || p === 'shorts' || p === 'live' || p === 'v'
      );
      if (markerIdx !== -1 && parts[markerIdx + 1] && YT_ID_REGEX.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) return match[1];
  }

  return null;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseTimeString(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return null;
  const mins = Number(match[1]);
  const secs = Number(match[2]);
  const fracRaw = match[3] ?? '0';
  const frac = Number(`0.${fracRaw}`);
  if (!Number.isFinite(mins) || !Number.isFinite(secs) || secs >= 60) return null;
  return mins * 60 + secs + frac;
}

export interface YouTubeThumbnailSet {
  high?: { url?: string };
  medium?: { url?: string };
  default?: { url?: string };
}

/**
 * Picks thumbnail safely following high -> medium -> default -> fallback order.
 */
export function pickSafeThumbnail(
  thumbnails: YouTubeThumbnailSet | undefined,
  fallbackUrl: string
): string {
  return (
    thumbnails?.high?.url ||
    thumbnails?.medium?.url ||
    thumbnails?.default?.url ||
    fallbackUrl
  );
}

function buildAuthHeaders(accessToken?: string | null): Record<string, string> {
  if (!accessToken) return {};
  return { Authorization: `Bearer ${accessToken}` };
}

export async function fetchServerConfig(): Promise<ServerConfig> {
  try {
    const res = await fetch('/api/config');
    if (!res.ok) return { hasYoutubeApiKey: false, googleClientId: '' };
    const data = (await res.json()) as Partial<ServerConfig>;
    return {
      hasYoutubeApiKey: Boolean(data.hasYoutubeApiKey),
      googleClientId: typeof data.googleClientId === 'string' ? data.googleClientId : '',
    };
  } catch {
    return { hasYoutubeApiKey: false, googleClientId: '' };
  }
}

/**
 * Searches YouTube via the server-side proxy so the YouTube API key never reaches the browser.
 * Server automatically enriches each video with official square album cover artwork.
 */
export async function searchViaProxy(
  query: string,
  accessToken?: string | null
): Promise<{ results: SearchResult[]; error?: string }> {
  try {
    const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`, {
      headers: buildAuthHeaders(accessToken),
    });
    const data = (await res.json().catch(() => ({}))) as {
      results?: SearchResult[];
      error?: string;
    };

    if (!res.ok) {
      return { results: [], error: data.error || `HTTP_${res.status}` };
    }
    return { results: data.results ?? [] };
  } catch {
    return { results: [], error: 'NETWORK_ERROR' };
  }
}

export interface ResolvedVideoMetadata {
  youtubeId: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverUrl: string;
  coverSource: CoverSource;
  candidates: AlbumCoverCandidate[];
}

export async function resolveVideoViaProxy(
  youtubeId: string,
  accessToken?: string | null
): Promise<ResolvedVideoMetadata | null> {
  try {
    const res = await fetch(`/api/youtube/video?id=${encodeURIComponent(youtubeId)}`, {
      headers: buildAuthHeaders(accessToken),
    });
    if (!res.ok) return null;
    return (await res.json()) as ResolvedVideoMetadata;
  } catch {
    return null;
  }
}

export async function searchAlbumCoversViaProxy(
  query: string,
  artist = '',
  title = ''
): Promise<{ best: AlbumCoverCandidate | null; candidates: AlbumCoverCandidate[] }> {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (artist.trim()) params.set('artist', artist.trim());
  if (title.trim()) params.set('title', title.trim());

  try {
    const res = await fetch(`/api/album-cover?${params.toString()}`);
    if (!res.ok) return { best: null, candidates: [] };
    const data = (await res.json()) as {
      best?: AlbumCoverCandidate | null;
      candidates?: AlbumCoverCandidate[];
    };
    return {
      best: data.best ?? null,
      candidates: data.candidates ?? [],
    };
  } catch {
    return { best: null, candidates: [] };
  }
}

export function getYouTubeErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return '잘못된 YouTube 영상 ID입니다.';
    case 5:
      return 'HTML5 플레이어 재생 오류가 발생했습니다.';
    case 100:
      return '영상을 찾을 수 없거나 비공개 상태입니다.';
    case 101:
    case 150:
      return '임베드 재생이 제한된 영상입니다.';
    default:
      return 'YouTube 스트림을 불러오지 못했습니다.';
  }
}

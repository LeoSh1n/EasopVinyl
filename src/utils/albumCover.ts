export interface AlbumCoverCandidate {
  id: string;
  coverUrl: string;
  title: string;
  artist: string;
  album: string;
  source: 'itunes' | 'coverart';
}

const NOISE_BRACKET_PATTERNS = [
  /\[[^\]]*(?:mv|m\/v|official|lyrics?|audio|live|hd|4k|ver\.?|playlist|sub|eng|kor|가사|자막|공식|티저|teaser|visualizer|full|1시간|hour|loop)[^\]]*\]/gi,
  /\([^)]*(?:mv|m\/v|official|lyrics?|audio|live|hd|4k|ver\.?|playlist|sub|eng|kor|가사|자막|공식|티저|teaser|visualizer|full|feat\.?|ft\.?|prod\.?|remaster(?:ed)?)[^)]*\)/gi,
  /【[^】]*】/g,
];

const NOISE_INLINE_PATTERNS = [
  /\bofficial\s*(?:music\s*)?(?:video|audio|mv|lyric\s*video|visualizer)\b/gi,
  /\bm\/?v\b/gi,
  /\blyrics?\b/gi,
  /\b(?:4k|8k|hd|hq|flac)\b/gi,
  /\b(?:feat\.?|ft\.?)\s+[^-|•/]+/gi,
  /\s*\|\s*.*$/g,
];

const CHANNEL_SUFFIX_REGEX = /\s*(?:-\s*topic|vevo|official|music|records|entertainment|tv)$/i;

/**
 * Strips noisy YouTube video title decorations and extracts likely { artist, title }
 * so album artwork lookups hit the actual official release cover instead of a video frame.
 */
export function cleanTrackTitleForAlbumSearch(
  rawTitle: string,
  rawChannel = ''
): { query: string; artist: string; title: string } {
  let cleaned = rawTitle.trim();
  for (const rx of NOISE_BRACKET_PATTERNS) {
    cleaned = cleaned.replace(rx, ' ');
  }
  for (const rx of NOISE_INLINE_PATTERNS) {
    cleaned = cleaned.replace(rx, ' ');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').replace(/^[\s\-–—·]+|[\s\-–—·]+$/g, '').trim();

  let artist = rawChannel.replace(CHANNEL_SUFFIX_REGEX, '').trim();
  let title = cleaned;

  const dashMatch = cleaned.match(/^(.{1,42}?)\s*[-–—]\s+(.{1,80})$/);
  if (dashMatch && dashMatch[1] && dashMatch[2]) {
    artist = dashMatch[1].trim();
    title = dashMatch[2].trim();
  }

  const combined = artist && !title.toLowerCase().includes(artist.toLowerCase())
    ? `${artist} ${title}`
    : title || rawTitle.trim();

  return {
    query: combined.slice(0, 120).trim(),
    artist: artist.slice(0, 60),
    title: (title || rawTitle).slice(0, 80),
  };
}

/**
 * Upgrades an iTunes artworkUrl100 URL to a crisp square high-res album cover (e.g. 600x600bb.jpg).
 * Returns null if the URL is not a valid Apple mzstatic HTTPS URL.
 */
export function upgradeItunesArtworkUrl(url: string | undefined, size = 600): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname.endsWith('mzstatic.com')) return null;
    parsed.protocol = 'https:';
    const clampedSize = Math.max(200, Math.min(1200, Math.round(size)));
    parsed.pathname = parsed.pathname.replace(
      /\/\d+x\d+bb(\.[a-z]+)$/i,
      `/${clampedSize}x${clampedSize}bb$1`
    );
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isSafeImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  if (url.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Converts ISO 8601 duration strings from YouTube Data API v3 (e.g., "PT3M42S") to seconds.
 */
export function parseIsoDurationSeconds(iso: string | undefined): number {
  if (!iso) return 0;
  const match = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const mins = Number(match[3] ?? 0);
  const secs = Number(match[4] ?? 0);
  return days * 86400 + hours * 3600 + mins * 60 + secs;
}

function tokenizeForMatch(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Ranks album cover candidates so official studio releases match closely and
 * karaoke / instrumental / ringtone duplicates are penalized.
 */
export function scoreAlbumCandidate(
  candidate: AlbumCoverCandidate,
  queryTitle: string,
  queryArtist: string
): number {
  let score = 0;
  const titleTokens = tokenizeForMatch(queryTitle);
  const artistTokens = tokenizeForMatch(queryArtist);
  const candTitle = candidate.title.toLowerCase();
  const candArtist = candidate.artist.toLowerCase();
  const candAlbum = candidate.album.toLowerCase();

  for (const tok of titleTokens) {
    if (candTitle.includes(tok)) score += 3;
    else if (candAlbum.includes(tok)) score += 1.5;
  }
  for (const tok of artistTokens) {
    if (candArtist.includes(tok)) score += 4;
  }
  if (queryTitle && candTitle === queryTitle.toLowerCase()) score += 5;
  if (queryArtist && candArtist === queryArtist.toLowerCase()) score += 5;

  if (/karaoke|instrumental|tribute|ringtone|8-bit|cover version/i.test(`${candTitle} ${candAlbum} ${candArtist}`)) {
    score -= 6;
  }
  return score;
}

export type VinylPhase = 'idle' | 'ejecting' | 'spinning';

export type RepeatMode = 'off' | 'all' | 'one';

export type PlaybackEngineMode = 'youtube' | 'demo';

export type YouTubePlayerStatus =
  | 'unstarted'
  | 'buffering'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

export type CoverSource = 'album' | 'thumbnail' | 'custom' | 'demo';

export interface LyricLine {
  id: string;
  time: number; // seconds
  text: string;
}

export interface Track {
  id: string; // internal unique id
  youtubeId: string;
  title: string;
  artist: string;
  album?: string;
  duration: number; // seconds
  coverUrl: string;
  coverCropScale?: number; // slight scale to crop borders on generated square covers
  coverSource?: CoverSource;
  accentColor?: string;
  rawLyrics?: string;
  lyrics: LyricLine[];
  isCustom?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SearchResult {
  youtubeId: string;
  title: string;
  artist: string;
  album?: string;
  coverUrl: string;
  coverSource?: CoverSource;
  duration?: number;
  source: 'api' | 'catalog';
  coverCropScale?: number;
}

export interface AlbumCoverCandidate {
  id: string;
  coverUrl: string;
  title: string;
  artist: string;
  album: string;
  source: 'itunes' | 'coverart';
}

export interface ServerConfig {
  hasYoutubeApiKey: boolean;
  googleClientId: string;
}

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture: string;
}

export interface ToastMessage {
  id: string;
  tone: 'info' | 'warning' | 'error';
  text: string;
}

export interface PersistedState {
  version: number;
  tracks: Track[];
  playlists: Playlist[];
  activePlaylistId: string;
  lastTrackId: string;
  lastPosition: number;
  volume: number;
  muted: boolean;
  repeatMode: RepeatMode;
  shuffle: boolean;
  connectionDistance: number;
  historyTrackIds?: string[];
}

import type { Playlist, RepeatMode } from '../types';

export function createPlaylist(
  playlists: Playlist[],
  name: string,
  initialTrackIds: string[] = []
): { playlists: Playlist[]; created: Playlist } {
  const trimmed = name.trim() || `플레이리스트 ${playlists.length + 1}`;
  const now = Date.now();
  const created: Playlist = {
    id: `pl-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    trackIds: [...initialTrackIds],
    createdAt: now,
    updatedAt: now,
  };
  return {
    playlists: [...playlists, created],
    created,
  };
}

export function renamePlaylist(
  playlists: Playlist[],
  playlistId: string,
  newName: string
): Playlist[] {
  const trimmed = newName.trim();
  if (!trimmed) return playlists;
  return playlists.map((pl) =>
    pl.id === playlistId ? { ...pl, name: trimmed, updatedAt: Date.now() } : pl
  );
}

export function deletePlaylist(playlists: Playlist[], playlistId: string): Playlist[] {
  if (playlists.length <= 1) return playlists;
  return playlists.filter((pl) => pl.id !== playlistId);
}

export function addTrackToPlaylist(
  playlists: Playlist[],
  playlistId: string,
  trackId: string
): Playlist[] {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    if (pl.trackIds.includes(trackId)) return pl;
    return {
      ...pl,
      trackIds: [...pl.trackIds, trackId],
      updatedAt: Date.now(),
    };
  });
}

export function removeTrackFromPlaylist(
  playlists: Playlist[],
  playlistId: string,
  trackId: string
): Playlist[] {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    return {
      ...pl,
      trackIds: pl.trackIds.filter((id) => id !== trackId),
      updatedAt: Date.now(),
    };
  });
}

export function reorderTracks(trackIds: string[], fromIndex: number, toIndex: number): string[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= trackIds.length ||
    toIndex >= trackIds.length
  ) {
    return trackIds;
  }
  const next = [...trackIds];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveTrackInPlaylist(
  playlists: Playlist[],
  playlistId: string,
  trackIndex: number,
  direction: 'up' | 'down'
): Playlist[] {
  const delta = direction === 'up' ? -1 : 1;
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    const nextIds = reorderTracks(pl.trackIds, trackIndex, trackIndex + delta);
    if (nextIds === pl.trackIds) return pl;
    return {
      ...pl,
      trackIds: nextIds,
      updatedAt: Date.now(),
    };
  });
}

export function reorderTrackInPlaylist(
  playlists: Playlist[],
  playlistId: string,
  fromIndex: number,
  toIndex: number
): Playlist[] {
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    const nextIds = reorderTracks(pl.trackIds, fromIndex, toIndex);
    if (nextIds === pl.trackIds) return pl;
    return {
      ...pl,
      trackIds: nextIds,
      updatedAt: Date.now(),
    };
  });
}

export function getNextTrackIndex(
  currentIndex: number,
  total: number,
  repeatMode: RepeatMode,
  shuffle: boolean,
  randomFn: () => number = Math.random
): number {
  if (total <= 0) return -1;
  if (total === 1) return repeatMode === 'off' ? -1 : 0;
  if (repeatMode === 'one') return currentIndex;

  if (shuffle) {
    let candidate = Math.floor(randomFn() * (total - 1));
    if (candidate >= currentIndex) candidate += 1;
    return candidate;
  }

  const next = currentIndex + 1;
  if (next >= total) {
    return repeatMode === 'all' ? 0 : -1;
  }
  return next;
}

export function getPrevTrackIndex(
  currentIndex: number,
  total: number,
  repeatMode: RepeatMode
): number {
  if (total <= 0) return -1;
  if (total === 1) return 0;
  const prev = currentIndex - 1;
  if (prev < 0) {
    return repeatMode === 'all' ? total - 1 : 0;
  }
  return prev;
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ListMusic,
  Maximize2,
  Minimize2,
  Settings,
  X,
} from 'lucide-react';
import type {
  Playlist,
  RepeatMode,
  SearchResult,
  ServerConfig,
  ToastMessage,
  Track,
  VinylPhase,
} from './types';
import {
  createPlaceholderLyrics,
  DEFAULT_COVER_PATH,
  INITIAL_PLAYLISTS,
  INITIAL_TRACKS,
} from './data/demoCatalog';
import { useYouTubeAudio } from './hooks/useYouTubeAudio';
import { useGoogleAuth } from './hooks/useGoogleAuth';
import { fetchServerConfig, resolveVideoViaProxy } from './utils/youtube';
import { ConstellationCanvas } from './components/ConstellationCanvas';
import { VinylStage } from './components/VinylStage';
import { PlayerDeck } from './components/PlayerDeck';
import { SearchOverlay } from './components/SearchOverlay';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { SettingsModal } from './components/SettingsModal';
import { VinylCrateBox } from './components/VinylCrateBox';
import { GoogleAuthButton } from './components/GoogleAuthButton';
import { recordListenedTrack, removeListenedTrack } from './utils/history';
import {
  addTrackToPlaylist,
  createPlaylist,
  deletePlaylist,
  getNextTrackIndex,
  getPrevTrackIndex,
  moveTrackInPlaylist,
  removeTrackFromPlaylist,
  renamePlaylist,
  reorderTrackInPlaylist,
} from './utils/playlist';
import {
  nextVinylPhase,
  VINYL_EJECT_DURATION_MS,
  VINYL_STOW_DURATION_MS,
} from './utils/vinylMachine';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './utils/storage';

export default function App() {
  const initialSaved = useMemo(() => loadPersistedState(), []);

  const LEGACY_DEMO_TRACK_IDS = useMemo(
    () => new Set(['track-velvet-rain', 'track-analog-dusk', 'track-glass-echo']),
    []
  );

  const [tracks, setTracks] = useState<Track[]>(() => {
    if (initialSaved?.tracks && initialSaved.tracks.length > 0) {
      const cleaned =
        (initialSaved.version ?? 1) < 3
          ? initialSaved.tracks.filter((t) => !LEGACY_DEMO_TRACK_IDS.has(t.id))
          : initialSaved.tracks;
      return cleaned.length > 0 ? cleaned : INITIAL_TRACKS;
    }
    return INITIAL_TRACKS;
  });

  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    if (initialSaved?.playlists && initialSaved.playlists.length > 0) {
      if ((initialSaved.version ?? 1) < 3) {
        const cleaned = initialSaved.playlists
          .filter((p) => p.id !== 'pl-quiet-constellation')
          .map((p) => ({
            ...p,
            trackIds: p.trackIds.filter((id) => !LEGACY_DEMO_TRACK_IDS.has(id)),
          }));
        return cleaned.length > 0 ? cleaned : INITIAL_PLAYLISTS;
      }
      return initialSaved.playlists;
    }
    return INITIAL_PLAYLISTS;
  });

  const [activePlaylistId, setActivePlaylistId] = useState<string>(() => {
    const savedId = initialSaved?.activePlaylistId;
    const list =
      initialSaved?.playlists && initialSaved.playlists.length > 0
        ? (initialSaved.version ?? 1) < 3
          ? initialSaved.playlists.filter((p) => p.id !== 'pl-quiet-constellation')
          : initialSaved.playlists
        : INITIAL_PLAYLISTS;
    const safeList = list.length > 0 ? list : INITIAL_PLAYLISTS;
    return safeList.some((p) => p.id === savedId) ? (savedId as string) : safeList[0].id;
  });

  const [currentTrackId, setCurrentTrackId] = useState<string>(() => {
    const savedTrackId = initialSaved?.lastTrackId;
    if (savedTrackId && (initialSaved?.version ?? 1) < 3 && LEGACY_DEMO_TRACK_IDS.has(savedTrackId)) {
      return INITIAL_TRACKS[0].id;
    }
    const list = initialSaved?.tracks?.length ? initialSaved.tracks : INITIAL_TRACKS;
    return list.some((t) => t.id === savedTrackId) ? (savedTrackId as string) : list[0].id;
  });

  const [volume, setVolume] = useState<number>(initialSaved?.volume ?? 78);
  const [muted, setMuted] = useState<boolean>(initialSaved?.muted ?? false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(initialSaved?.repeatMode ?? 'all');
  const [shuffle, setShuffle] = useState<boolean>(initialSaved?.shuffle ?? false);
  const [connectionDistance, setConnectionDistance] = useState<number>(
    initialSaved?.connectionDistance ?? 175
  );
  const [serverConfig, setServerConfig] = useState<ServerConfig>({
    hasYoutubeApiKey: false,
    googleClientId: '',
  });

  // UI overlays & modes
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [crateOpen, setCrateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cleanMode, setCleanMode] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Listened LP paper crate history
  const [historyTrackIds, setHistoryTrackIds] = useState<string[]>(() => {
    const savedHistory = initialSaved?.historyTrackIds;
    if (!Array.isArray(savedHistory)) return [];
    return (initialSaved?.version ?? 1) < 3
      ? savedHistory.filter((id) => !LEGACY_DEMO_TRACK_IDS.has(id))
      : savedHistory;
  });
  const [filingPulseKey, setFilingPulseKey] = useState(0);
  const [boxReceiving, setBoxReceiving] = useState(false);

  // 3-stage LP animation state machine
  const [vinylPhase, setVinylPhase] = useState<VinylPhase>('idle');
  const [isSwapping, setIsSwapping] = useState(false);
  const ejectTimerRef = useRef<number | null>(null);
  const swapTimerRef = useRef<number | null>(null);
  const filingTimerRef = useRef<number | null>(null);
  const lastSavedPosRef = useRef<number>(initialSaved?.lastPosition ?? 0);

  const tracksById = useMemo(() => {
    const map: Record<string, Track> = {};
    for (const t of tracks) {
      map[t.id] = t;
    }
    return map;
  }, [tracks]);

  const currentTrack = useMemo(
    () => tracksById[currentTrackId] ?? tracks[0] ?? INITIAL_TRACKS[0],
    [tracksById, currentTrackId, tracks]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) ?? playlists[0],
    [playlists, activePlaylistId]
  );

  const historyTracks = useMemo(
    () =>
      historyTrackIds
        .map((id) => tracksById[id])
        .filter((t): t is Track => Boolean(t)),
    [historyTrackIds, tracksById]
  );

  const pushToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    fetchServerConfig().then((cfg) => setServerConfig(cfg));
  }, []);

  const googleAuth = useGoogleAuth(serverConfig.googleClientId, pushToast);

  const clearVinylTimers = useCallback(() => {
    if (ejectTimerRef.current !== null) {
      window.clearTimeout(ejectTimerRef.current);
      ejectTimerRef.current = null;
    }
    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (filingTimerRef.current !== null) {
      window.clearTimeout(filingTimerRef.current);
      filingTimerRef.current = null;
    }
  }, []);

  const triggerFileToCrate = useCallback((trackId: string) => {
    setHistoryTrackIds((prev) => recordListenedTrack(prev, trackId));
    setFilingPulseKey((k) => k + 1);
    setBoxReceiving(true);
    if (filingTimerRef.current !== null) {
      window.clearTimeout(filingTimerRef.current);
    }
    filingTimerRef.current = window.setTimeout(() => {
      setBoxReceiving(false);
      setFilingPulseKey(0);
      filingTimerRef.current = null;
    }, 780);
  }, []);

  useEffect(() => clearVinylTimers, [clearVinylTimers]);

  const triggerEjectSequence = useCallback(() => {
    setVinylPhase((prev) => {
      const next = nextVinylPhase(prev, { type: 'PLAY' });
      if (next === 'ejecting') {
        if (ejectTimerRef.current !== null) window.clearTimeout(ejectTimerRef.current);
        ejectTimerRef.current = window.setTimeout(() => {
          setVinylPhase((inner) => nextVinylPhase(inner, { type: 'EJECT_COMPLETE' }));
          ejectTimerRef.current = null;
        }, VINYL_EJECT_DURATION_MS);
      }
      return next;
    });
  }, []);

  const selectTrackByIdRef = useRef<(trackId: string, autoPlay?: boolean) => void>(() => {});

  const handleTrackEnded = useCallback(() => {
    const queue = activePlaylist?.trackIds ?? [];
    if (queue.length === 0) return;
    const currentIndex = queue.indexOf(currentTrack.id);
    const nextIdx = getNextTrackIndex(
      currentIndex >= 0 ? currentIndex : 0,
      queue.length,
      repeatMode,
      shuffle
    );
    if (nextIdx === -1) {
      setVinylPhase((prev) => nextVinylPhase(prev, { type: 'PAUSE' }));
      triggerFileToCrate(currentTrack.id);
      return;
    }
    const nextTrackId = queue[nextIdx];
    if (nextTrackId) {
      selectTrackByIdRef.current(nextTrackId, true);
    }
  }, [activePlaylist, currentTrack.id, repeatMode, shuffle, triggerFileToCrate]);

  const audio = useYouTubeAudio({
    youtubeId: currentTrack.youtubeId,
    initialTime: initialSaved?.lastTrackId === currentTrack.id ? initialSaved.lastPosition ?? 0 : 0,
    fallbackDuration: currentTrack.duration,
    volume,
    muted,
    onTrackEnded: handleTrackEnded,
    onNotify: pushToast,
  });

  // Switch track cleanly with sleeve stow animation so covers never overlap
  const selectTrackById = useCallback(
    (trackId: string, autoPlay = true) => {
      const target = tracksById[trackId];
      if (!target) return;

      if (target.id === currentTrack.id) {
        if (autoPlay && !audio.isPlaying) {
          audio.play();
          setHistoryTrackIds((prev) => recordListenedTrack(prev, target.id));
          triggerEjectSequence();
        }
        return;
      }

      if (audio.isPlaying || vinylPhase !== 'idle') {
        setHistoryTrackIds((prev) => recordListenedTrack(prev, currentTrack.id));
      }

      clearVinylTimers();
      const needsStow = vinylPhase !== 'idle';

      const performSwap = () => {
        setCurrentTrackId(target.id);
        setIsSwapping(false);
        audio.loadTrack(target.youtubeId, target.duration, 0, autoPlay);
        if (autoPlay) {
          setHistoryTrackIds((prev) => recordListenedTrack(prev, target.id));
          setVinylPhase('ejecting');
          ejectTimerRef.current = window.setTimeout(() => {
            setVinylPhase((prev) => nextVinylPhase(prev, { type: 'EJECT_COMPLETE' }));
            ejectTimerRef.current = null;
          }, VINYL_EJECT_DURATION_MS);
        } else {
          setVinylPhase('idle');
        }
      };

      if (needsStow) {
        setIsSwapping(true);
        setVinylPhase('idle');
        swapTimerRef.current = window.setTimeout(() => {
          swapTimerRef.current = null;
          performSwap();
        }, VINYL_STOW_DURATION_MS);
      } else {
        performSwap();
      }
    },
    [audio, clearVinylTimers, currentTrack.id, tracksById, triggerEjectSequence, vinylPhase]
  );

  useEffect(() => {
    selectTrackByIdRef.current = selectTrackById;
  }, [selectTrackById]);

  const handleTogglePlay = useCallback(() => {
    if (audio.isPlaying) {
      audio.pause();
      if (ejectTimerRef.current !== null) {
        window.clearTimeout(ejectTimerRef.current);
        ejectTimerRef.current = null;
      }
      setVinylPhase((prev) => nextVinylPhase(prev, { type: 'PAUSE' }));
      triggerFileToCrate(currentTrack.id);
    } else {
      audio.play();
      setHistoryTrackIds((prev) => recordListenedTrack(prev, currentTrack.id));
      triggerEjectSequence();
    }
  }, [audio, currentTrack.id, triggerEjectSequence, triggerFileToCrate]);

  const handlePrev = useCallback(() => {
    if (audio.currentTime > 4) {
      audio.seek(0);
      return;
    }
    const queue = activePlaylist?.trackIds ?? tracks.map((t) => t.id);
    if (queue.length === 0) return;
    const idx = Math.max(0, queue.indexOf(currentTrack.id));
    const prevIdx = getPrevTrackIndex(idx, queue.length, repeatMode);
    if (prevIdx >= 0 && queue[prevIdx]) {
      selectTrackById(queue[prevIdx], audio.isPlaying);
    }
  }, [activePlaylist, audio, currentTrack.id, repeatMode, selectTrackById, tracks]);

  const handleNext = useCallback(() => {
    const queue = activePlaylist?.trackIds ?? tracks.map((t) => t.id);
    if (queue.length === 0) return;
    const idx = Math.max(0, queue.indexOf(currentTrack.id));
    const nextIdx = getNextTrackIndex(idx, queue.length, repeatMode === 'one' ? 'all' : repeatMode, shuffle);
    if (nextIdx >= 0 && queue[nextIdx]) {
      selectTrackById(queue[nextIdx], audio.isPlaying);
    } else if (queue[0]) {
      selectTrackById(queue[0], audio.isPlaying);
    }
  }, [activePlaylist, audio.isPlaying, currentTrack.id, repeatMode, selectTrackById, shuffle, tracks]);

  // Add track from Search API or Catalog
  const handleSelectSearchResult = useCallback(
    (result: SearchResult, autoPlay = true) => {
      const existing = tracks.find((t) => t.youtubeId === result.youtubeId);
      if (existing) {
        selectTrackById(existing.id, autoPlay);
        return;
      }

      const placeholder = createPlaceholderLyrics(result.title, result.duration ?? 210);
      const newTrack: Track = {
        id: `track-${result.youtubeId}-${Date.now()}`,
        youtubeId: result.youtubeId,
        title: result.title,
        artist: result.artist,
        album: result.album,
        duration: result.duration ?? 210,
        coverUrl: result.coverUrl || DEFAULT_COVER_PATH,
        coverSource: result.coverSource,
        coverCropScale: result.coverCropScale,
        rawLyrics: placeholder.rawLyrics,
        lyrics: placeholder.lyrics,
        isCustom: true,
      };

      setTracks((prev) => [...prev, newTrack]);
      setPlaylists((prev) => addTrackToPlaylist(prev, activePlaylist.id, newTrack.id));
      pushToast('info', `"${newTrack.title}" 트랙을 현재 플레이리스트에 추가했습니다.`);

      // Swap smoothly once state updates
      window.setTimeout(() => {
        setCurrentTrackId(newTrack.id);
        audio.loadTrack(newTrack.youtubeId, newTrack.duration, 0, autoPlay);
        if (autoPlay) {
          setHistoryTrackIds((prev) => recordListenedTrack(prev, newTrack.id));
          triggerEjectSequence();
        }
      }, 20);
    },
    [activePlaylist.id, audio, pushToast, selectTrackById, tracks, triggerEjectSequence]
  );

  // Add track directly via YouTube URL or 11-char ID, resolving title & official square album cover via server
  const handleAddByYoutubeId = useCallback(
    async (youtubeId: string) => {
      const existing = tracks.find((t) => t.youtubeId === youtubeId);
      if (existing) {
        selectTrackById(existing.id, true);
        pushToast('info', `이미 등록된 "${existing.title}" 트랙을 불러왔습니다.`);
        return;
      }

      pushToast('info', `YouTube ID ${youtubeId} 정보와 공식 앨범 커버를 찾는 중입니다...`);
      const resolved = await resolveVideoViaProxy(youtubeId, googleAuth.accessToken);

      const title = resolved?.title || `YouTube Track (${youtubeId})`;
      const artist = resolved?.artist || 'YouTube Audio';
      const duration = resolved?.duration || 210;
      const placeholder = createPlaceholderLyrics(title, duration);
      const newTrack: Track = {
        id: `track-${youtubeId}-${Date.now()}`,
        youtubeId,
        title,
        artist,
        album: resolved?.album || undefined,
        duration,
        coverUrl: resolved?.coverUrl || DEFAULT_COVER_PATH,
        coverSource: resolved?.coverSource || 'demo',
        rawLyrics: placeholder.rawLyrics,
        lyrics: placeholder.lyrics,
        isCustom: true,
      };

      setTracks((prev) => [...prev, newTrack]);
      setPlaylists((prev) => addTrackToPlaylist(prev, activePlaylist.id, newTrack.id));
      pushToast(
        'info',
        resolved?.coverSource === 'album'
          ? `"${newTrack.title}" 곡과 공식 앨범 커버를 불러왔습니다.`
          : `"${newTrack.title}" 트랙을 추가했습니다.`
      );

      window.setTimeout(() => {
        setCurrentTrackId(newTrack.id);
        audio.loadTrack(newTrack.youtubeId, newTrack.duration, 0, true);
        setHistoryTrackIds((prev) => recordListenedTrack(prev, newTrack.id));
        triggerEjectSequence();
      }, 20);
    },
    [activePlaylist.id, audio, googleAuth.accessToken, pushToast, selectTrackById, tracks, triggerEjectSequence]
  );

  // Playlist CRUD handlers
  const handleCreatePlaylist = useCallback(
    (name: string) => {
      const { playlists: next, created } = createPlaylist(playlists, name, []);
      setPlaylists(next);
      setActivePlaylistId(created.id);
      pushToast('info', `"${created.name}" 플레이리스트를 만들었습니다.`);
    },
    [playlists, pushToast]
  );

  const handleRenamePlaylist = useCallback((id: string, name: string) => {
    setPlaylists((prev) => renamePlaylist(prev, id, name));
  }, []);

  const handleDeletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => {
        const next = deletePlaylist(prev, id);
        if (next !== prev && activePlaylistId === id && next[0]) {
          setActivePlaylistId(next[0].id);
        }
        return next;
      });
      pushToast('info', '플레이리스트를 삭제했습니다.');
    },
    [activePlaylistId, pushToast]
  );

  const handleUpdateTrackCover = useCallback(
    (
      trackId: string,
      coverUrl: string,
      meta?: { album?: string; artist?: string; coverSource?: 'album' | 'custom' }
    ) => {
      setTracks((prev) =>
        prev.map((t) =>
          t.id === trackId
            ? {
                ...t,
                coverUrl,
                coverCropScale: 1,
                album: meta?.album ?? t.album,
                artist: meta?.artist ?? t.artist,
                coverSource: meta?.coverSource ?? 'custom',
              }
            : t
        )
      );
      pushToast(
        'info',
        meta?.coverSource === 'album'
          ? '공식 앨범 커버를 LP 자켓과 레이블에 적용했습니다.'
          : '앨범 커버 이미지를 교체했습니다.'
      );
    },
    [pushToast]
  );

  const handleResetAll = useCallback(() => {
    clearPersistedState();
    setTracks(INITIAL_TRACKS);
    setPlaylists(INITIAL_PLAYLISTS);
    setActivePlaylistId(INITIAL_PLAYLISTS[0].id);
    setCurrentTrackId(INITIAL_TRACKS[0].id);
    setHistoryTrackIds([]);
    setCrateOpen(false);
    setConnectionDistance(175);
    setVolume(78);
    setMuted(false);
    setRepeatMode('all');
    setShuffle(false);
    setVinylPhase('idle');
    audio.loadTrack(INITIAL_TRACKS[0].youtubeId, INITIAL_TRACKS[0].duration, 0, false);
    setSettingsOpen(false);
    pushToast('info', '모든 데이터를 기본값으로 초기화했습니다.');
  }, [audio, pushToast]);

  // Persist to localStorage (throttled for playback position; no API keys, search history, or OAuth tokens stored)
  useEffect(() => {
    lastSavedPosRef.current = audio.currentTime;
  }, [audio.currentTime]);

  useEffect(() => {
    savePersistedState({
      version: 3,
      tracks,
      playlists,
      activePlaylistId,
      lastTrackId: currentTrack.id,
      lastPosition: Math.floor(lastSavedPosRef.current || 0),
      volume,
      muted,
      repeatMode,
      shuffle,
      connectionDistance,
      historyTrackIds,
    });
  }, [
    tracks,
    playlists,
    activePlaylistId,
    currentTrack.id,
    volume,
    muted,
    repeatMode,
    shuffle,
    connectionDistance,
    historyTrackIds,
  ]);

  // Also save position periodically while playing
  useEffect(() => {
    if (!audio.isPlaying) return;
    const id = window.setInterval(() => {
      savePersistedState({
        version: 3,
        tracks,
        playlists,
        activePlaylistId,
        lastTrackId: currentTrack.id,
        lastPosition: Math.floor(lastSavedPosRef.current || 0),
        volume,
        muted,
        repeatMode,
        shuffle,
        connectionDistance,
        historyTrackIds,
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [
    audio.isPlaying,
    tracks,
    playlists,
    activePlaylistId,
    currentTrack.id,
    volume,
    muted,
    repeatMode,
    shuffle,
    connectionDistance,
    historyTrackIds,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormControl =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (cleanMode) {
          setCleanMode(false);
          return;
        }
        if (crateOpen) {
          setCrateOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (playlistOpen) {
          setPlaylistOpen(false);
        }
        return;
      }

      if (isFormControl || crateOpen || settingsOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        audio.seek(audio.currentTime + 5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        audio.seek(audio.currentTime - 5);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [audio, cleanMode, crateOpen, handleTogglePlay, playlistOpen, settingsOpen]);

  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden bg-[#060608] text-[#F4F4F6]"
      data-clean-mode={cleanMode ? 'true' : 'false'}
      data-engine-mode={audio.engineMode}
      data-playback-status={audio.status}
    >
      {/* Hidden YouTube IFrame audio-only layer (1x1px, low opacity, pointer blocked) */}
      <div
        ref={audio.containerRef}
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 -z-10 h-px w-px overflow-hidden opacity-[0.01]"
      />

      {/* Uniform obsidian dark ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_50%_42%,rgba(225,29,72,0.08),transparent_56%),radial-gradient(circle_at_15%_85%,rgba(255,255,255,0.03),transparent_40%)]"
      />

      {/* Subtle atmospheric dot texture */}
      <div aria-hidden="true" className="vinyl-grain-overlay pointer-events-none fixed inset-0 z-0 opacity-40" />

      {/* Floating Constellation HTML5 Canvas (song title & artist only) */}
      <div className="pointer-events-none fixed inset-0 z-10">
        <ConstellationCanvas
          title={currentTrack.title}
          artist={currentTrack.artist}
          isPlaying={audio.isPlaying}
          connectionDistance={connectionDistance}
        />
      </div>

      {/* Top Navigation Bar (hidden gracefully in Clean Mode) */}
      {!cleanMode ? (
        <header className="relative z-30 w-full border-b border-white/[0.06] bg-[#060608]/55 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:flex-nowrap md:gap-8 md:px-7 md:py-3.5">
            {/* Zone 1: Brand wordmark only */}
            <a
              href="#stage"
              onClick={(e) => {
                e.preventDefault();
                setPlaylistOpen(false);
              }}
              className="shrink-0 whitespace-nowrap font-[family-name:var(--font-display)] text-lg font-semibold tracking-tight text-white"
            >
              EasopVinyl
            </a>

            {/* Zone 2: Search & direct YouTube URL/ID bar */}
            <div className="order-3 flex w-full justify-center md:order-2 md:flex-1">
              <SearchOverlay
                accessToken={googleAuth.accessToken}
                onSelectResult={handleSelectSearchResult}
                onAddByYoutubeId={handleAddByYoutubeId}
                onNotify={pushToast}
              />
            </div>

            {/* Zone 3: Focused actions */}
            <nav
              aria-label="주요 도구"
              className="order-2 flex shrink-0 items-center gap-1 md:order-3 md:gap-2"
            >
              <button
                type="button"
                onClick={() => setPlaylistOpen((v) => !v)}
                aria-label="플레이리스트"
                aria-expanded={playlistOpen}
                className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48] ${
                  playlistOpen
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <ListMusic className="h-4 w-4" />
                <span className="hidden sm:inline">목록</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="설정"
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
              >
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">설정</span>
              </button>

              <GoogleAuthButton
                user={googleAuth.user}
                loading={googleAuth.loading}
                configured={googleAuth.configured}
                onSignIn={() => void googleAuth.signIn()}
                onSignOut={googleAuth.signOut}
              />

              <button
                type="button"
                onClick={() => {
                  setPlaylistOpen(false);
                  setCleanMode(true);
                }}
                aria-label="클린 모드 켜기"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white md:hidden"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </nav>
          </div>
        </header>
      ) : (
        <button
          type="button"
          onClick={() => setCleanMode(false)}
          aria-label="클린 모드 종료 (ESC)"
          className="fixed right-5 top-5 z-50 flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0B0B0F]/65 px-3 py-2 text-xs text-zinc-300 opacity-35 backdrop-blur-md transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#E11D48]"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>복귀 (ESC)</span>
        </button>
      )}

      {/* Main LP Stage Focal Area */}
      <main
        id="stage"
        className={`relative z-20 flex flex-1 flex-col items-center justify-center px-5 transition-all duration-500 ${
          cleanMode ? 'py-10' : 'py-6 md:py-10'
        } ${playlistOpen && !cleanMode ? 'md:pr-[396px]' : ''}`}
      >
        <VinylStage
          track={currentTrack}
          vinylPhase={vinylPhase}
          isPlaying={audio.isPlaying}
          isSwapping={isSwapping}
          cleanMode={cleanMode}
          filingPulseKey={filingPulseKey}
          onTogglePlay={handleTogglePlay}
        />

        {/* Subtle playback source note only when running in fallback demo timer mode */}
        {!cleanMode && audio.engineMode === 'demo' ? (
          <p className="mt-5 text-[11px] tracking-wide text-zinc-500">
            데모 타이머 재생 중 · YouTube ID <span className="font-mono">{currentTrack.youtubeId}</span>
          </p>
        ) : null}

        {/* Mobile Constellation Distance Slider */}
        {!cleanMode ? (
          <div className="mt-5 flex w-full max-w-[260px] items-center gap-3 md:hidden">
            <span className="shrink-0 text-[11px] text-zinc-400">연결 거리</span>
            <div className="relative flex h-6 flex-1 items-center">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.12]">
                <div
                  className="h-full rounded-full bg-white/70"
                  style={{ width: `${((connectionDistance - 60) / (340 - 60)) * 100}%` }}
                />
              </div>
              <input
                type="range"
                min={60}
                max={340}
                step={5}
                value={connectionDistance}
                onChange={(e) => setConnectionDistance(Number(e.target.value))}
                aria-label="별자리 연결 거리 조절"
                className="nocturne-range absolute inset-0 h-full w-full"
              />
            </div>
            <span className="w-7 shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-500">
              {connectionDistance}
            </span>
          </div>
        ) : null}
      </main>

      {/* Bottom Transport Deck (hidden in Clean Mode) */}
      {!cleanMode ? (
        <PlayerDeck
          track={currentTrack}
          isPlaying={audio.isPlaying}
          currentTime={audio.currentTime}
          duration={audio.duration}
          volume={volume}
          muted={muted}
          repeatMode={repeatMode}
          shuffle={shuffle}
          connectionDistance={connectionDistance}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={audio.seek}
          onVolumeChange={(val) => {
            setVolume(val);
            if (val > 0 && muted) setMuted(false);
          }}
          onToggleMute={() => setMuted((v) => !v)}
          onCycleRepeat={() =>
            setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
          }
          onToggleShuffle={() => setShuffle((v) => !v)}
          onConnectionDistanceChange={setConnectionDistance}
          onEnterCleanMode={() => {
            setPlaylistOpen(false);
            setCrateOpen(false);
            setCleanMode(true);
          }}
        />
      ) : null}

      {/* Left-Side Tactile Kraft Paper Box of Listened LPs */}
      {!cleanMode ? (
        <VinylCrateBox
          open={crateOpen}
          historyTracks={historyTracks}
          currentTrackId={currentTrack.id}
          isPlaying={audio.isPlaying}
          isReceiving={boxReceiving}
          onToggleOpen={() => {
            setPlaylistOpen(false);
            setCrateOpen((v) => !v);
          }}
          onClose={() => setCrateOpen(false)}
          onSelectTrack={(trackId) => selectTrackById(trackId, true)}
          onRemoveTrack={(trackId) =>
            setHistoryTrackIds((prev) => removeListenedTrack(prev, trackId))
          }
          onClearHistory={() => {
            setHistoryTrackIds([]);
            pushToast('info', '다시듣기 박스를 비웠습니다.');
          }}
        />
      ) : null}

      {/* Playlist Drawer */}
      {!cleanMode ? (
        <PlaylistDrawer
          open={playlistOpen}
          onClose={() => setPlaylistOpen(false)}
          playlists={playlists}
          activePlaylistId={activePlaylist.id}
          tracksById={tracksById}
          currentTrackId={currentTrack.id}
          isPlaying={audio.isPlaying}
          onSelectPlaylist={(id) => setActivePlaylistId(id)}
          onCreatePlaylist={handleCreatePlaylist}
          onRenamePlaylist={handleRenamePlaylist}
          onDeletePlaylist={handleDeletePlaylist}
          onPlayTrack={(trackId) => selectTrackById(trackId, true)}
          onAddCurrentTrackToPlaylist={(playlistId) => {
            setPlaylists((prev) => addTrackToPlaylist(prev, playlistId, currentTrack.id));
            pushToast('info', `"${currentTrack.title}" 곡을 추가했습니다.`);
          }}
          onRemoveTrackFromPlaylist={(playlistId, trackId) => {
            setPlaylists((prev) => removeTrackFromPlaylist(prev, playlistId, trackId));
          }}
          onMoveTrack={(playlistId, index, direction) => {
            setPlaylists((prev) => moveTrackInPlaylist(prev, playlistId, index, direction));
          }}
          onReorderTrack={(playlistId, fromIndex, toIndex) => {
            setPlaylists((prev) =>
              reorderTrackInPlaylist(prev, playlistId, fromIndex, toIndex)
            );
          }}
        />
      ) : null}

      {/* Settings & Album Cover Search Modal */}
      <SettingsModal
        open={settingsOpen}
        track={currentTrack}
        hasServerApiKey={serverConfig.hasYoutubeApiKey}
        oauthConfigured={googleAuth.configured}
        googleUser={googleAuth.user}
        oauthLoading={googleAuth.loading}
        engineMode={audio.engineMode}
        onClose={() => setSettingsOpen(false)}
        onGoogleSignIn={() => void googleAuth.signIn()}
        onGoogleSignOut={googleAuth.signOut}
        onUpdateTrackCover={handleUpdateTrackCover}
        onToggleDemoMode={audio.toggleDemoMode}
        onResetAll={handleResetAll}
      />

      {/* Toast Notification Stack */}
      {toasts.length > 0 && !cleanMode ? (
        <div
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-[420px] -translate-x-1/2 flex-col gap-2 md:bottom-20 md:left-auto md:right-6 md:translate-x-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.12] bg-[#121218]/95 px-4 py-2.5 text-xs text-zinc-100 shadow-[0_14px_38px_rgba(0,0,0,0.75)] backdrop-blur-xl"
            >
              <span className="leading-relaxed">
                {t.tone === 'warning' || t.tone === 'error' ? (
                  <span className="mr-1.5 text-[#FB7185]">!</span>
                ) : null}
                {t.text}
              </span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="알림 닫기"
                className="shrink-0 text-zinc-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

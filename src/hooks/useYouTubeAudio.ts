import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaybackEngineMode, YouTubePlayerStatus } from '../types';
import { getYouTubeErrorMessage } from '../utils/youtube';

interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number } | string) => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number } | string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('NO_WINDOW'));
  }
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error('YT_API_TIMEOUT'));
    }, 6500);

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeoutId);
      if (typeof prevCallback === 'function') prevCallback();
      if (window.YT && window.YT.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YT_API_INVALID'));
      }
    };

    const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeoutId);
        reject(new Error('YT_SCRIPT_ERROR'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface UseYouTubeAudioOptions {
  youtubeId: string;
  initialTime: number;
  fallbackDuration: number;
  volume: number;
  muted: boolean;
  onTrackEnded: () => void;
  onNotify: (tone: 'info' | 'warning' | 'error', text: string) => void;
}

export function useYouTubeAudio({
  youtubeId,
  initialTime,
  fallbackDuration,
  volume,
  muted,
  onTrackEnded,
  onNotify,
}: UseYouTubeAudioOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const pollRef = useRef<number | null>(null);
  const demoRafRef = useRef<number | null>(null);
  const lastDemoTickRef = useRef<number | null>(null);
  const fallbackNotifiedRef = useRef<string | null>(null);

  const [engineMode, setEngineMode] = useState<PlaybackEngineMode>('youtube');
  const [status, setStatus] = useState<YouTubePlayerStatus>('unstarted');
  const [currentTime, setCurrentTime] = useState<number>(initialTime);
  const [duration, setDuration] = useState<number>(fallbackDuration);
  const [isReady, setIsReady] = useState(false);

  const onTrackEndedRef = useRef(onTrackEnded);
  const onNotifyRef = useRef(onNotify);
  const currentTimeRef = useRef(currentTime);
  const durationRef = useRef(duration);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const youtubeIdRef = useRef(youtubeId);
  const statusRef = useRef<YouTubePlayerStatus>(status);
  const engineModeRef = useRef<PlaybackEngineMode>(engineMode);
  const playRequestedRef = useRef(false);

  useEffect(() => {
    onTrackEndedRef.current = onTrackEnded;
  }, [onTrackEnded]);
  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    youtubeIdRef.current = youtubeId;
  }, [youtubeId]);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    engineModeRef.current = engineMode;
  }, [engineMode]);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const stopDemoTimer = useCallback(() => {
    if (demoRafRef.current !== null) {
      window.cancelAnimationFrame(demoRafRef.current);
      demoRafRef.current = null;
    }
    lastDemoTickRef.current = null;
  }, []);

  const activateDemoFallback = useCallback(
    (reason: string, shouldKeepPlaying: boolean) => {
      engineModeRef.current = 'demo';
      setEngineMode('demo');
      setIsReady(true);

      if (fallbackNotifiedRef.current !== `${youtubeIdRef.current}:${reason}`) {
        fallbackNotifiedRef.current = `${youtubeIdRef.current}:${reason}`;
        onNotifyRef.current('warning', `${reason} 데모 타이머 모드로 전환합니다.`);
      }

      if (shouldKeepPlaying) {
        statusRef.current = 'playing';
        setStatus('playing');
      } else {
        statusRef.current = 'paused';
        setStatus('paused');
      }
    },
    []
  );

  // Demo timer tick loop
  useEffect(() => {
    if (engineMode !== 'demo' || status !== 'playing') {
      stopDemoTimer();
      return;
    }

    lastDemoTickRef.current = performance.now();

    const tick = (now: number) => {
      const prev = lastDemoTickRef.current ?? now;
      lastDemoTickRef.current = now;
      const dt = Math.min(0.25, Math.max(0, (now - prev) / 1000));
      const next = currentTimeRef.current + dt;
      const maxDur = durationRef.current > 0 ? durationRef.current : 180;

      if (next >= maxDur) {
        currentTimeRef.current = maxDur;
        setCurrentTime(maxDur);
        statusRef.current = 'ended';
        setStatus('ended');
        stopDemoTimer();
        onTrackEndedRef.current();
        return;
      }

      currentTimeRef.current = next;
      setCurrentTime(next);
      demoRafRef.current = window.requestAnimationFrame(tick);
    };

    demoRafRef.current = window.requestAnimationFrame(tick);
    return () => stopDemoTimer();
  }, [engineMode, status, stopDemoTimer]);

  // YouTube polling loop while in youtube mode
  useEffect(() => {
    if (engineMode !== 'youtube' || status !== 'playing') {
      stopPolling();
      return;
    }

    pollRef.current = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      try {
        const t = player.getCurrentTime();
        const d = player.getDuration();
        if (Number.isFinite(t) && t >= 0) {
          currentTimeRef.current = t;
          setCurrentTime(t);
        }
        if (Number.isFinite(d) && d > 1) {
          durationRef.current = d;
          setDuration(d);
        }
      } catch {
        // Ignore transient iframe read errors
      }
    }, 150);

    return () => stopPolling();
  }, [engineMode, status, stopPolling]);

  // Mount hidden YouTube IFrame Player once
  useEffect(() => {
    let disposed = false;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (disposed || !containerRef.current) return;

        const targetEl = document.createElement('div');
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(targetEl);

        const player = new YT.Player(targetEl, {
          width: 1,
          height: 1,
          videoId: youtubeIdRef.current,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            start: Math.floor(currentTimeRef.current || 0),
          },
          events: {
            onReady: (ev) => {
              if (disposed) return;
              playerRef.current = ev.target;
              try {
                ev.target.setVolume(volumeRef.current);
                if (mutedRef.current) ev.target.mute();
                else ev.target.unMute();
                const d = ev.target.getDuration();
                if (Number.isFinite(d) && d > 1) {
                  durationRef.current = d;
                  setDuration(d);
                }
              } catch {
                // Ignore
              }
              setIsReady(true);
              if (playRequestedRef.current) {
                try {
                  ev.target.playVideo();
                } catch {
                  activateDemoFallback('자동 재생이 차단되었습니다.', true);
                }
              }
            },
            onStateChange: (ev) => {
              if (disposed) return;
              const S = YT.PlayerState;
              if (ev.data === S.PLAYING) {
                engineModeRef.current = 'youtube';
                setEngineMode('youtube');
                statusRef.current = 'playing';
                setStatus('playing');
                try {
                  const d = ev.target.getDuration();
                  if (Number.isFinite(d) && d > 1) {
                    durationRef.current = d;
                    setDuration(d);
                  }
                } catch {
                  // Ignore
                }
              } else if (ev.data === S.PAUSED) {
                if (engineModeRef.current === 'youtube') {
                  statusRef.current = 'paused';
                  setStatus('paused');
                }
              } else if (ev.data === S.BUFFERING) {
                if (engineModeRef.current === 'youtube') {
                  statusRef.current = 'buffering';
                  setStatus('buffering');
                }
              } else if (ev.data === S.ENDED) {
                statusRef.current = 'ended';
                setStatus('ended');
                onTrackEndedRef.current();
              }
            },
            onError: (ev) => {
              if (disposed) return;
              const message = getYouTubeErrorMessage(ev.data);
              activateDemoFallback(message, playRequestedRef.current);
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        if (disposed) return;
        activateDemoFallback('YouTube IFrame API를 불러올 수 없습니다.', playRequestedRef.current);
      });

    return () => {
      disposed = true;
      stopPolling();
      stopDemoTimer();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore
      }
      playerRef.current = null;
    };
  }, [activateDemoFallback, stopDemoTimer, stopPolling]);

  // Sync volume & mute
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !isReady || engineMode !== 'youtube') return;
    try {
      player.setVolume(Math.max(0, Math.min(100, Math.round(volume))));
      if (muted) player.mute();
      else player.unMute();
    } catch {
      // Ignore
    }
  }, [volume, muted, isReady, engineMode]);

  // Handle track switch
  const loadTrack = useCallback(
    (nextYoutubeId: string, nextDuration: number, startSeconds = 0, autoPlay = false) => {
      youtubeIdRef.current = nextYoutubeId;
      currentTimeRef.current = startSeconds;
      durationRef.current = nextDuration;
      setCurrentTime(startSeconds);
      setDuration(nextDuration);
      playRequestedRef.current = autoPlay;
      fallbackNotifiedRef.current = null;

      const player = playerRef.current;
      if (player && isReady) {
        engineModeRef.current = 'youtube';
        setEngineMode('youtube');
        try {
          if (autoPlay) {
            player.loadVideoById({ videoId: nextYoutubeId, startSeconds });
            statusRef.current = 'buffering';
            setStatus('buffering');
          } else {
            player.cueVideoById({ videoId: nextYoutubeId, startSeconds });
            statusRef.current = 'paused';
            setStatus('paused');
          }
          return;
        } catch {
          activateDemoFallback('트랙 로드에 실패했습니다.', autoPlay);
          return;
        }
      }

      if (engineModeRef.current === 'demo') {
        statusRef.current = autoPlay ? 'playing' : 'paused';
        setStatus(autoPlay ? 'playing' : 'paused');
      } else {
        statusRef.current = autoPlay ? 'buffering' : 'paused';
        setStatus(autoPlay ? 'buffering' : 'paused');
      }
    },
    [activateDemoFallback, isReady]
  );

  const play = useCallback(() => {
    playRequestedRef.current = true;

    if (engineModeRef.current === 'demo') {
      if (currentTimeRef.current >= durationRef.current - 0.5) {
        currentTimeRef.current = 0;
        setCurrentTime(0);
      }
      statusRef.current = 'playing';
      setStatus('playing');
      return;
    }

    const player = playerRef.current;
    if (player && isReady) {
      try {
        player.playVideo();
        statusRef.current = 'buffering';
        setStatus('buffering');
        // Safety fallback if iframe stays stuck buffering/unstarted (e.g., blocked by policy/sandbox)
        window.setTimeout(() => {
          if (playRequestedRef.current && statusRef.current === 'buffering') {
            activateDemoFallback('오디오 스트림 응답이 지연되었습니다.', true);
          }
        }, 4200);
        return;
      } catch {
        activateDemoFallback('재생 시작 중 오류가 발생했습니다.', true);
        return;
      }
    }

    // If API isn't ready yet, immediately start demo timer so LP animation & lyrics never stall
    activateDemoFallback('YouTube 연결 대기 중으로', true);
  }, [activateDemoFallback, isReady]);

  const pause = useCallback(() => {
    playRequestedRef.current = false;
    statusRef.current = 'paused';
    setStatus('paused');

    const player = playerRef.current;
    if (player && isReady && engineModeRef.current === 'youtube') {
      try {
        player.pauseVideo();
      } catch {
        // Ignore
      }
    }
  }, [isReady]);

  const seek = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(durationRef.current || 180, seconds));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);

      const player = playerRef.current;
      if (player && isReady && engineModeRef.current === 'youtube') {
        try {
          player.seekTo(clamped, true);
        } catch {
          // Ignore
        }
      }
    },
    [isReady]
  );

  const toggleDemoMode = useCallback(() => {
    if (engineModeRef.current === 'demo') {
      engineModeRef.current = 'youtube';
      setEngineMode('youtube');
      onNotifyRef.current('info', 'YouTube 오디오 엔진으로 전환했습니다.');
    } else {
      activateDemoFallback('수동 전환:', statusRef.current === 'playing');
    }
  }, [activateDemoFallback]);

  return {
    containerRef,
    engineMode,
    status,
    isPlaying: status === 'playing' || status === 'buffering',
    isReady,
    currentTime,
    duration,
    play,
    pause,
    seek,
    loadTrack,
    toggleDemoMode,
  };
}

import {
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types';
import { formatTime } from '../utils/youtube';

interface PlayerDeckProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  repeatMode: RepeatMode;
  shuffle: boolean;
  connectionDistance: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onCycleRepeat: () => void;
  onToggleShuffle: () => void;
  onConnectionDistanceChange: (val: number) => void;
  onEnterCleanMode: () => void;
}

export function PlayerDeck({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  repeatMode,
  shuffle,
  connectionDistance,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onCycleRepeat,
  onToggleShuffle,
  onConnectionDistanceChange,
  onEnterCleanMode,
}: PlayerDeckProps) {
  const safeDuration = Math.max(1, duration || track.duration || 180);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));
  const distPct = ((connectionDistance - 60) / (340 - 60)) * 100;
  const volPct = muted ? 0 : volume;

  return (
    <footer className="relative z-30 w-full border-t border-white/[0.07] bg-[#08080B]/88 px-4 pb-3 pt-2.5 backdrop-blur-xl md:px-7 md:py-3.5">
      {/* Slim full-width seek track across the top of the deck */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-6">
        {/* Left: Timestamps & Seekbar */}
        <div className="flex w-full items-center gap-2.5">
          <span className="w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-400">
            {formatTime(currentTime)}
          </span>
          <div className="relative flex h-6 flex-1 items-center">
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.12]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E11D48] to-[#FB7185]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration}
              step={0.5}
              value={Math.min(currentTime, safeDuration)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="재생 위치 탐색"
              className="nocturne-range absolute inset-0 h-full w-full"
            />
          </div>
          <span className="w-12 shrink-0 font-mono text-[11px] tabular-nums text-zinc-500">
            {formatTime(safeDuration)}
          </span>
        </div>

        {/* Center: Primary Transport Controls */}
        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={shuffle ? '셔플 끄기' : '셔플 켜기'}
            aria-pressed={shuffle}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48] ${
              shuffle ? 'text-[#FB7185] bg-[#E11D48]/12' : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Shuffle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="이전 곡"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? '일시정지' : '재생'}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F6] text-[#060608] shadow-[0_0_24px_rgba(225,29,72,0.28)] transition-all duration-150 hover:scale-[1.04] hover:bg-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="다음 곡"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
          >
            <SkipForward className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={
              repeatMode === 'off'
                ? '반복 재생 꺼짐'
                : repeatMode === 'all'
                  ? '전체 반복 재생'
                  : '한 곡 반복 재생'
            }
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48] ${
              repeatMode !== 'off'
                ? 'text-[#FB7185] bg-[#E11D48]/12'
                : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="h-4 w-4" />
            ) : (
              <Repeat className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Right: Constellation Threshold, Volume & Clean Mode */}
        <div className="hidden items-center justify-end gap-4 md:flex">
          {/* Constellation connection distance slider */}
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="whitespace-nowrap shrink-0">연결선</span>
            <div className="relative flex h-6 w-20 items-center">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.12]">
                <div
                  className="h-full rounded-full bg-white/70"
                  style={{ width: `${distPct}%` }}
                />
              </div>
              <input
                type="range"
                min={60}
                max={340}
                step={5}
                value={connectionDistance}
                onChange={(e) => onConnectionDistanceChange(Number(e.target.value))}
                aria-label="별자리 연결 거리 조절"
                className="nocturne-range absolute inset-0 h-full w-full"
              />
            </div>
            <span className="w-8 font-mono text-[11px] tabular-nums text-zinc-500">
              {connectionDistance}
            </span>
          </label>

          {/* Volume */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? '음소거 해제' : '음소거'}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <div className="relative flex h-6 w-20 items-center">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.12]">
                <div
                  className="h-full rounded-full bg-white/80"
                  style={{ width: `${volPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="볼륨 조절"
                className="nocturne-range absolute inset-0 h-full w-full"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onEnterCleanMode}
            aria-label="클린 모드 (컨트롤 숨김)"
            title="클린 모드 (ESC로 복귀)"
            className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>클린</span>
          </button>
        </div>
      </div>
    </footer>
  );
}

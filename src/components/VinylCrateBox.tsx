import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Track } from '../types';
import { CoverArt } from './CoverArt';

interface VinylCrateBoxProps {
  open: boolean;
  historyTracks: Track[];
  currentTrackId: string;
  isPlaying: boolean;
  isReceiving: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectTrack: (trackId: string) => void;
  onRemoveTrack: (trackId: string) => void;
  onClearHistory: () => void;
}

export function VinylCrateBox({
  open,
  historyTracks,
  currentTrackId,
  isPlaying,
  isReceiving,
  onToggleOpen,
  onClose,
  onSelectTrack,
  onRemoveTrack,
  onClearHistory,
}: VinylCrateBoxProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const previewCovers = historyTracks.slice(0, 5);

  return (
    <>
      {/* Left-docked tactile kraft cardboard LP box */}
      <div
        className={`fixed bottom-24 left-4 z-30 md:bottom-auto md:left-6 md:top-1/2 md:-translate-y-1/2 lg:left-9 ${
          isReceiving ? 'animate-crate-box-thump' : ''
        }`}
      >
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-label={`다시듣기 박스 열기 (${historyTracks.length}장)`}
          data-testid="vinyl-crate-button"
          data-history-count={historyTracks.length}
          data-crate-open={open ? 'true' : 'false'}
          className="group relative flex w-[112px] cursor-pointer flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48] md:w-[138px]"
        >
          {/* Peeking LP sleeve edges tucked beneath the cardboard lid */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative flex h-5 w-[88%] items-end justify-center overflow-visible md:h-7"
          >
            {previewCovers.length > 0 ? (
              previewCovers.map((item, idx) => {
                const depth = previewCovers.length - idx;
                const translateY = open ? -12 - idx * 2 : isReceiving ? -7 - idx : -idx * 2;
                const rotate = (idx - (previewCovers.length - 1) / 2) * 2.6;
                return (
                  <div
                    key={item.id}
                    className="absolute bottom-0 h-11 w-[82%] overflow-hidden rounded-t-[3px] border border-[#C8B294]/25 bg-[#1C1612] shadow-md transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 md:h-14"
                    style={{
                      zIndex: depth,
                      transform: `translateY(${translateY}px) rotate(${rotate}deg)`,
                      opacity: Math.max(0.55, 1 - idx * 0.1),
                    }}
                  >
                    <CoverArt
                      src={item.coverUrl}
                      alt=""
                      cropScale={item.coverCropScale}
                      titleFallback={item.title}
                    />
                    <div className="absolute inset-x-0 top-0 h-px bg-white/30" />
                  </div>
                );
              })
            ) : (
              <div className="mb-0.5 h-3 w-[78%] rounded-t-[2px] border border-dashed border-[#A68C70]/30 bg-[#1B1510]/60" />
            )}
          </div>

          {/* 3D cardboard box shell */}
          <div className="relative w-full">
            {/* Hinged Cardboard Lid (flips back on hover/receive/open) */}
            <div
              className={`kraft-paper-surface relative z-20 h-[28px] w-full rounded-t-[4px] border border-[#C6A784]/55 bg-gradient-to-b from-[#9E7F61] via-[#83674C] to-[#6B523B] shadow-[0_6px_16px_rgba(0,0,0,0.68)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:h-[32px] ${
                isReceiving
                  ? 'animate-crate-lid-receive'
                  : open
                    ? 'origin-top -translate-y-2 [transform:perspective(600px)_rotateX(58deg)]'
                    : 'origin-top group-hover:[transform:perspective(600px)_rotateX(22deg)]'
              }`}
            >
              {/* Folded kraft packing tape seam */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 border-x border-[#F0DEC0]/25 bg-[#D8C1A0]/32"
              />
              {/* Bottom lid overhang shadow */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] bg-black/38"
              />
            </div>

            {/* Cardboard Box Front Body */}
            <div
              className={`kraft-paper-surface relative z-10 flex h-[68px] w-[96%] mx-auto flex-col items-center justify-between rounded-b-[4px] border-x border-b border-[#B49473]/45 bg-gradient-to-b from-[#745B44] via-[#5E4834] to-[#473626] px-2.5 py-2 shadow-[0_18px_36px_rgba(0,0,0,0.85)] transition-all duration-300 md:h-[84px] md:py-2.5 ${
                isReceiving
                  ? 'ring-1 ring-[#E11D48]/65 shadow-[0_16px_38px_rgba(225,29,72,0.22)]'
                  : 'group-hover:border-[#D4B896]/60'
              }`}
            >
              {/* Die-cut cardboard finger handle hole */}
              <div
                aria-hidden="true"
                className="h-2.5 w-9 rounded-full border border-[#322417]/60 bg-[#1B130C] shadow-[inset_0_2px_5px_rgba(0,0,0,0.9)] md:h-3 md:w-11"
              />

              {/* Paper archival index label taped to the front of the box */}
              <div className="relative z-10 flex w-full items-center justify-between rounded-[2px] border border-[#3B2C1E]/35 bg-[#EDE2CE] px-1.5 py-0.5 text-[#261B12] shadow-sm md:px-2 md:py-1">
                <span className="truncate font-mono text-[9px] font-semibold tracking-wider md:text-[10px]">
                  다시듣기
                </span>
                <span className="font-mono text-[9px] font-bold tabular-nums text-[#8F243B] md:text-[10px]">
                  {historyTracks.length}
                </span>
              </div>
            </div>
          </div>

          {/* Subtle caption underneath */}
          <span className="mt-2 whitespace-nowrap text-[11px] font-medium tracking-wide text-zinc-400 transition-colors group-hover:text-zinc-200">
            다시듣기
          </span>
        </button>
      </div>

      {/* Opened Cardboard Lid LP Picker Overlay */}
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="다시듣기"
          data-testid="vinyl-crate-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040406]/82 p-4 md:items-center md:justify-start md:pl-10"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="relative w-full max-w-[680px]">
            {/* Swung-Open Cardboard Lid resting hinged behind the box rim */}
            <div
              aria-hidden="true"
              className="kraft-paper-surface mx-auto mb-[-8px] h-14 w-[94%] origin-bottom rounded-t-[8px] border-x border-t border-[#C6A784]/55 bg-gradient-to-t from-[#5C4633] via-[#7A5F46] to-[#98795B] shadow-[0_-10px_28px_rgba(0,0,0,0.62)] [transform:perspective(900px)_rotateX(-22deg)] md:h-16"
            >
              <div className="mx-auto h-full w-16 border-x border-[#F0DEC0]/22 bg-[#D8C1A0]/28" />
            </div>

            {/* Deep Cardboard Crate Interior */}
            <div className="kraft-paper-surface relative overflow-hidden rounded-[10px] border-2 border-[#A68868]/55 bg-gradient-to-b from-[#403022] via-[#2C2017] to-[#1D150F] shadow-[0_30px_90px_rgba(0,0,0,0.92)]">
              {/* Top lip & header bar */}
              <div className="relative z-10 flex items-center justify-between border-b border-[#C6A784]/25 bg-[#533F2E]/90 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="rounded-[2px] bg-[#DFD2BE] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#241A13]">
                    REPLAY
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-base font-medium text-[#F5EFE6]">
                    다시듣기
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[#C8B294]">
                    {historyTracks.length}장
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {historyTracks.length > 0 ? (
                    <button
                      type="button"
                      onClick={onClearHistory}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[#C8B294] transition-colors hover:bg-black/25 hover:text-[#F5EFE6]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>비우기</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="뚜껑 닫기"
                    className="flex h-8 w-8 items-center justify-center rounded-md text-[#D8CBB8] transition-colors hover:bg-black/30 hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Crate Slot Bed */}
              <div className="nocturne-scroll relative max-h-[62vh] overflow-y-auto px-5 pb-6 pt-8">
                {historyTracks.length === 0 ? (
                  <div className="flex min-h-[210px] flex-col items-center justify-center rounded-lg border border-dashed border-[#A68C70]/25 bg-[#120D09]/55 px-6 text-center">
                    <div className="mb-3 h-10 w-10 rounded-full border border-[#A68C70]/35 bg-[#1E1610] shadow-inner" />
                    <p className="text-sm font-medium text-[#EDE4D5]">
                      종이박스가 아직 비어 있어요
                    </p>
                    <p className="mt-1.5 text-xs text-[#B6A187]">
                      LP를 재생했다가 멈추면 앨범 커버 안에 담겨 이 박스에 모입니다.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3">
                    {historyTracks.map((item) => {
                      const isActive = item.id === currentTrackId;
                      const isHovered = hoveredId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="group relative flex flex-col"
                          onMouseEnter={() => setHoveredId(item.id)}
                          onMouseLeave={() => setHoveredId(null)}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTrack(item.id);
                              onClose();
                            }}
                            aria-label={`${item.title} — ${item.artist} 꺼내서 재생`}
                            className="relative block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D48]"
                          >
                            {/* Peeking vinyl disc edge lifting out of the sleeve on hover */}
                            <div
                              aria-hidden="true"
                              className={`pointer-events-none absolute left-1/2 top-0 aspect-square w-[86%] -translate-x-1/2 rounded-full border border-white/10 bg-[radial-gradient(circle_at_center,#141418_0%,#141418_24%,#09090c_26%,#1a1a22_52%,#08080a_92%)] shadow-lg transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                isHovered || isActive
                                  ? '-translate-y-[26%]'
                                  : '-translate-y-[6%]'
                              }`}
                            >
                              <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#E11D48]/50 bg-[#060608]" />
                            </div>

                            {/* Square LP sleeve jacket */}
                            <div
                              className={`relative z-10 aspect-square w-full overflow-hidden rounded-[5px] border bg-[#0E0E12] shadow-[0_14px_26px_rgba(0,0,0,0.75)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 ${
                                isActive
                                  ? 'border-[#E11D48]/80 ring-1 ring-[#E11D48]/40'
                                  : 'border-[#C8B294]/25 group-hover:border-[#E2CFAF]/55'
                              }`}
                            >
                              <CoverArt
                                src={item.coverUrl}
                                alt={`${item.title} 앨범 커버`}
                                cropScale={item.coverCropScale}
                                titleFallback={item.title}
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-[4%] w-px bg-white/12"
                              />
                              {isActive && isPlaying ? (
                                <span className="sr-only">재생 중</span>
                              ) : null}
                            </div>

                            {/* Cardboard sleeve index caption */}
                            <div className="mt-2.5 px-0.5">
                              <p
                                className={`truncate text-xs font-medium ${
                                  isActive ? 'text-[#FDA4AF]' : 'text-[#F3ECE1]'
                                }`}
                              >
                                {item.title}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#B8A286]">
                                {item.artist}
                              </p>
                            </div>
                          </button>

                          {/* Subtle remove icon button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveTrack(item.id);
                            }}
                            aria-label={`${item.title} 박스에서 빼기`}
                            className="absolute right-1.5 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-[#060608]/80 text-zinc-300 opacity-0 transition-opacity hover:bg-[#E11D48] hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Lower cardboard box lip with oval handle cutout */}
              <div className="flex items-center justify-between border-t border-[#B69B7B]/18 bg-[#2A1F16] px-5 py-2.5">
                <div
                  aria-hidden="true"
                  className="h-2.5 w-14 rounded-full border border-[#8D745B]/25 bg-[#0F0A07] shadow-inner"
                />
                <span className="text-[11px] text-[#B8A286]">
                  앨범을 누르면 박스에서 꺼내 턴테이블에 올립니다
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import type { LyricLine, Track } from '../types';
import {
  autoDistributeLyrics,
  formatLyricsToLrc,
  parseLyricsInput,
} from '../utils/lyrics';
import { formatTime } from '../utils/youtube';

interface LyricsEditorModalProps {
  open: boolean;
  track: Track;
  duration: number;
  onClose: () => void;
  onSave: (trackId: string, rawLyrics: string, parsedLines: LyricLine[]) => void;
}

export function LyricsEditorModal({
  open,
  track,
  duration,
  onClose,
  onSave,
}: LyricsEditorModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [text, setText] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setText(track.rawLyrics || formatLyricsToLrc(track.lyrics));
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, track]);

  const effectiveDuration = duration > 10 ? duration : track.duration;
  const previewLines = useMemo(
    () => parseLyricsInput(text, effectiveDuration),
    [text, effectiveDuration]
  );

  const handleAutoDistribute = () => {
    const distributed = autoDistributeLyrics(text, effectiveDuration);
    if (distributed.length === 0) return;
    setText(formatLyricsToLrc(distributed));
  };

  const handleSave = () => {
    onSave(track.id, text, previewLines);
    onClose();
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="nocturne-dialog m-auto w-[calc(100%-24px)] max-w-[640px] rounded-2xl border border-white/[0.1] bg-[#0E0E13] p-0 text-zinc-100 shadow-[0_30px_90px_rgba(0,0,0,0.9)]"
      aria-label="가사 편집기"
    >
      <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-white">
            가사 편집기
          </h2>
          <p className="mt-0.5 truncate text-xs text-zinc-400">
            {track.title} · 곡 길이 <span className="font-mono tabular-nums">{formatTime(effectiveDuration)}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="가사 편집기 닫기"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-6 py-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="lyrics-editor-textarea" className="text-xs text-zinc-400">
            LRC 형식(<span className="font-mono text-zinc-300">[mm:ss.xx]</span>) 또는 줄바꿈 가사 붙여넣기
          </label>
          <button
            type="button"
            onClick={handleAutoDistribute}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-[#E11D48]"
          >
            <Clock className="h-3.5 w-3.5 text-[#FB7185]" />
            곡 길이에 맞춰 자동 타임스탬프 분배
          </button>
        </div>

        <textarea
          id="lyrics-editor-textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={11}
          placeholder={`[00:00.00] 첫 번째 가사 줄\n[00:06.50] 두 번째 가사 줄\n또는 타임스탬프 없이 줄바꿈으로 입력하세요`}
          className="nocturne-scroll w-full rounded-xl border border-white/[0.1] bg-[#07070A] p-3.5 font-mono text-[13px] leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-[#E11D48]/60 focus:outline-none"
        />

        <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
          <span className="tabular-nums">인식된 가사 {previewLines.length}줄</span>
          {previewLines.length > 0 ? (
            <span className="font-mono tabular-nums text-zinc-500">
              {formatTime(previewLines[0].time)} — {formatTime(previewLines[previewLines.length - 1].time)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          취소
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="rounded-lg bg-[#E11D48] px-5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#be123c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
        >
          가사 적용
        </button>
      </div>
    </dialog>
  );
}

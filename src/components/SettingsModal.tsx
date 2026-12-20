import { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  ImagePlus,
  LogIn,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AlbumCoverCandidate,
  GoogleUserProfile,
  PlaybackEngineMode,
  Track,
} from '../types';
import { searchAlbumCoversViaProxy } from '../utils/youtube';
import { CoverArt } from './CoverArt';

interface SettingsModalProps {
  open: boolean;
  track: Track;
  hasServerApiKey: boolean;
  oauthConfigured: boolean;
  googleUser: GoogleUserProfile | null;
  oauthLoading: boolean;
  engineMode: PlaybackEngineMode;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onUpdateTrackCover: (
    trackId: string,
    coverUrl: string,
    meta?: { album?: string; artist?: string; coverSource?: 'album' | 'custom' }
  ) => void;
  onToggleDemoMode: () => void;
  onResetAll: () => void;
}

function readFileAsDataUrl(file: File, onLoad: (url: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoad(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export function SettingsModal({
  open,
  track,
  hasServerApiKey,
  oauthConfigured,
  googleUser,
  oauthLoading,
  engineMode,
  onClose,
  onGoogleSignIn,
  onGoogleSignOut,
  onUpdateTrackCover,
  onToggleDemoMode,
  onResetAll,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [coverQuery, setCoverQuery] = useState('');
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverSearched, setCoverSearched] = useState(false);
  const [coverCandidates, setCoverCandidates] = useState<AlbumCoverCandidate[]>([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setCoverQuery(`${track.artist} ${track.title}`.trim());
      setCoverCandidates([]);
      setCoverSearched(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, track.artist, track.title]);

  const handleSearchCovers = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = coverQuery.trim();
    if (!q) return;
    setCoverLoading(true);
    setCoverSearched(true);
    const { candidates } = await searchAlbumCoversViaProxy(q);
    setCoverCandidates(candidates);
    setCoverLoading(false);
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="nocturne-dialog nocturne-scroll m-auto max-h-[88vh] w-[calc(100%-24px)] max-w-[580px] overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#0E0E13] p-0 text-zinc-100 shadow-[0_30px_90px_rgba(0,0,0,0.9)]"
      aria-label="설정 및 앨범 커버 검색"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.08] bg-[#0E0E13]/95 px-6 py-4 backdrop-blur-md">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-medium text-white">
          설정 · 앨범 커버 검색
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="설정 닫기"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-6 px-6 py-5">
        {/* Official Square Album Cover Finder */}
        <section>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-zinc-100">공식 앨범 커버 검색</h3>
            <span className="text-[11px] text-zinc-500">유튜브 썸네일 대신 정사각형 커버 적용</span>
          </div>
          <form onSubmit={handleSearchCovers} className="mt-2.5 flex gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/[0.12] bg-[#07070A] px-3 focus-within:border-[#E11D48]/60">
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <input
                type="text"
                value={coverQuery}
                onChange={(e) => setCoverQuery(e.target.value)}
                placeholder="아티스트 또는 곡 제목 입력"
                aria-label="앨범 커버 검색어"
                className="w-full bg-transparent py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={coverLoading}
              className="shrink-0 whitespace-nowrap rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#be123c] disabled:opacity-50"
            >
              {coverLoading ? '검색 중...' : '커버 찾기'}
            </button>
          </form>

          {coverCandidates.length > 0 ? (
            <div className="mt-3 grid grid-cols-4 gap-2.5">
              {coverCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    onUpdateTrackCover(track.id, cand.coverUrl, {
                      album: cand.album || track.album,
                      artist: cand.artist || track.artist,
                      coverSource: 'album',
                    });
                  }}
                  className="group flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#09090D] text-left transition-colors hover:border-[#E11D48]/70 focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                >
                  <div className="aspect-square w-full overflow-hidden bg-zinc-900">
                    <CoverArt
                      src={cand.coverUrl}
                      alt={`${cand.title} 앨범 커버`}
                      titleFallback={cand.title}
                    />
                  </div>
                  <div className="p-1.5">
                    <div className="truncate text-[11px] font-medium text-zinc-100">
                      {cand.album || cand.title}
                    </div>
                    <div className="truncate text-[10px] text-zinc-500">{cand.artist}</div>
                  </div>
                </button>
              ))}
            </div>
          ) : coverSearched && !coverLoading ? (
            <p className="mt-3 text-xs text-zinc-500">
              일치하는 공식 앨범 커버를 찾지 못했습니다. 영문 아티스트/곡명으로 다시 검색해 보세요.
            </p>
          ) : null}
        </section>

        {/* Server Proxy & Secret Protection Status */}
        <section className="border-t border-white/[0.08] pt-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FB7185]" />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-medium text-zinc-100">서버 API 보안 프록시</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                YouTube API 키는 브라우저에 저장하거나 노출하지 않으며 서버 환경변수(
                <span className="font-mono text-zinc-300">YOUTUBE_API_KEY</span>)로만 호출됩니다.
              </p>
              <p className="mt-1.5 text-xs text-zinc-300">
                상태:{' '}
                <span className={hasServerApiKey ? 'text-emerald-400' : 'text-zinc-400'}>
                  {hasServerApiKey
                    ? 'YOUTUBE_API_KEY 서버 연결됨'
                    : 'Secrets 패널에 YOUTUBE_API_KEY 설정이 필요합니다'}
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Google OAuth 2.0 Sign-In */}
        <section className="flex items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-medium text-zinc-100">Google 계정 (OAuth 2.0)</h3>
            {googleUser ? (
              <div className="mt-1.5 flex items-center gap-2.5">
                {googleUser.picture ? (
                  <img
                    src={googleUser.picture}
                    alt={googleUser.name}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full border border-white/15 object-cover"
                  />
                ) : (
                  <Disc3 className="h-5 w-5 text-zinc-400" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-zinc-100">{googleUser.name}</div>
                  <div className="truncate text-[11px] text-zinc-400">{googleUser.email}</div>
                </div>
              </div>
            ) : (
              <p className="mt-0.5 text-xs text-zinc-400">
                {oauthConfigured
                  ? '토큰은 브라우저 저장소 대신 메모리에만 안전하게 유지됩니다.'
                  : 'Secrets 패널에 GOOGLE_OAUTH_CLIENT_ID 설정 후 연결할 수 있습니다.'}
              </p>
            )}
          </div>
          {googleUser ? (
            <button
              type="button"
              onClick={onGoogleSignOut}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08]"
            >
              <LogOut className="h-3.5 w-3.5" />
              연결 해제
            </button>
          ) : (
            <button
              type="button"
              disabled={!oauthConfigured || oauthLoading}
              onClick={onGoogleSignIn}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.14] bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-45"
            >
              <LogIn className="h-3.5 w-3.5" />
              {oauthLoading ? '연결 중...' : 'Google 로그인'}
            </button>
          )}
        </section>

        {/* Custom Album Cover Upload */}
        <section className="border-t border-white/[0.08] pt-5">
          <h3 className="text-sm font-medium text-zinc-100">직접 앨범 커버 업로드</h3>
          <div className="mt-3">
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                readFileAsDataUrl(file, (url) =>
                  onUpdateTrackCover(track.id, url, { coverSource: 'custom' })
                );
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/[0.08]"
            >
              <ImagePlus className="h-4 w-4 text-[#FB7185]" />
              앨범 커버 파일 업로드
            </button>
          </div>
        </section>

        {/* Playback engine manual toggle */}
        <section className="flex items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
          <div>
            <h3 className="text-sm font-medium text-zinc-100">오디오 소스 모드</h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              현재: {engineMode === 'youtube' ? 'YouTube 숨김 오디오' : '데모 타이머 시뮬레이션'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDemoMode}
            className="shrink-0 whitespace-nowrap rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08]"
          >
            {engineMode === 'youtube' ? '데모 타이머로 전환' : 'YouTube로 복귀'}
          </button>
        </section>
      </div>

      <div className="flex items-center justify-between border-t border-white/[0.08] px-6 py-4">
        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 transition-colors hover:text-[#FB7185]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          기본 데이터로 초기화
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-white/[0.1] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.18]"
        >
          완료
        </button>
      </div>
    </dialog>
  );
}

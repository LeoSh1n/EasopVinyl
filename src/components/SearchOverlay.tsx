import { useEffect, useRef, useState } from 'react';
import { Loader2, Plus, Search, X } from 'lucide-react';
import type { SearchResult } from '../types';
import { extractYouTubeId, searchViaProxy } from '../utils/youtube';
import { CoverArt } from './CoverArt';

interface SearchOverlayProps {
  accessToken: string | null;
  onSelectResult: (result: SearchResult, autoPlay?: boolean) => void;
  onAddByYoutubeId: (youtubeId: string) => void;
  onNotify: (tone: 'info' | 'warning' | 'error', text: string) => void;
}

export function SearchOverlay({
  accessToken,
  onSelectResult,
  onAddByYoutubeId,
  onNotify,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const requestSeqRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const runYoutubeSearch = async (rawInput: string, notifyOnError = false) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      requestSeqRef.current += 1;
      setLoading(false);
      setResults([]);
      setErrorMessage(null);
      setHasSearched(false);
      return;
    }

    const directId = extractYouTubeId(trimmed);
    if (directId) {
      requestSeqRef.current += 1;
      setLoading(false);
      setResults([]);
      setErrorMessage(null);
      setHasSearched(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setOpen(true);
    setLoading(true);
    setErrorMessage(null);
    setHasSearched(true);

    const { results: apiResults, error } = await searchViaProxy(trimmed, accessToken);
    if (seq !== requestSeqRef.current) return;

    setLoading(false);

    if (error) {
      setResults([]);
      if (error === 'QUOTA_EXCEEDED') {
        const msg = 'YouTube API 일일 검색 쿼터를 초과했습니다.';
        setErrorMessage(msg);
        if (notifyOnError) onNotify('warning', msg);
      } else if (error === 'YOUTUBE_API_NOT_CONFIGURED') {
        const msg = '서버에 YOUTUBE_API_KEY가 설정되어 있지 않습니다.';
        setErrorMessage(msg);
        if (notifyOnError) onNotify('warning', msg);
      } else {
        const msg = 'YouTube 검색 결과를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.';
        setErrorMessage(msg);
        if (notifyOnError) onNotify('warning', msg);
      }
      return;
    }

    setResults(apiResults);
  };

  // Auto-search YouTube as the user types (380ms debounce)
  useEffect(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    const trimmed = query.trim();
    if (!trimmed || extractYouTubeId(trimmed)) {
      requestSeqRef.current += 1;
      setLoading(false);
      setErrorMessage(null);
      if (!trimmed) {
        setResults([]);
        setHasSearched(false);
      }
      return;
    }

    debounceTimerRef.current = window.setTimeout(() => {
      void runYoutubeSearch(trimmed, false);
    }, 380);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, accessToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const trimmed = query.trim();
    if (!trimmed) return;

    const directId = extractYouTubeId(trimmed);
    if (directId) {
      onAddByYoutubeId(directId);
      setQuery('');
      setResults([]);
      setOpen(false);
      return;
    }

    void runYoutubeSearch(trimmed, true);
  };

  const directMatchId = extractYouTubeId(query);
  const showDropdown = open && (Boolean(query.trim()) || loading || hasSearched);

  return (
    <div ref={containerRef} className="relative w-full max-w-[360px] md:max-w-[440px]">
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex h-10 items-center gap-2 rounded-lg border border-white/[0.09] bg-[#0e0e12]/90 px-3 backdrop-blur-md transition-colors focus-within:border-[#E11D48]/60"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#FB7185]" />
        ) : (
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
        )}
        <input
          type="text"
          value={query}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim()) setOpen(true);
            else setOpen(false);
          }}
          placeholder="곡 검색 또는 YouTube URL / ID"
          aria-label="곡 검색 또는 YouTube URL 또는 ID 입력"
          className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              requestSeqRef.current += 1;
              setQuery('');
              setResults([]);
              setErrorMessage(null);
              setHasSearched(false);
              setOpen(false);
            }}
            aria-label="검색어 지우기"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <button
          type="submit"
          className="shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
        >
          {directMatchId ? '추가' : '검색'}
        </button>
      </form>

      {showDropdown ? (
        <div
          className="nocturne-scroll absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[62vh] overflow-y-auto rounded-xl border border-white/[0.1] bg-[#0E0E13]/96 p-2 shadow-[0_24px_60px_rgba(0,0,0,0.85)] backdrop-blur-xl"
          role="region"
          aria-label="YouTube 검색 결과"
        >
          {directMatchId ? (
            <button
              type="button"
              onClick={() => {
                onAddByYoutubeId(directMatchId);
                setQuery('');
                setResults([]);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#E11D48]/15 text-[#F43F5E]">
                <Plus className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-white">
                  YouTube ID 직접 추가: {directMatchId}
                </div>
                <div className="text-xs text-zinc-400">
                  공식 앨범 커버를 자동으로 찾아 바로 추가합니다
                </div>
              </div>
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between px-2 pb-1.5 pt-1 text-[11px] text-zinc-400">
                <span>
                  {loading
                    ? 'YouTube에서 노래와 앨범 커버를 검색 중...'
                    : errorMessage
                      ? '검색 오류'
                      : `YouTube 검색 결과`}
                </span>
                {!loading && !errorMessage ? (
                  <span className="tabular-nums text-zinc-500">{results.length}곡</span>
                ) : null}
              </div>

              {errorMessage ? (
                <div className="px-3 py-6 text-center text-sm text-[#FB7185]">
                  {errorMessage}
                </div>
              ) : !loading && hasSearched && results.length === 0 ? (
                <div className="px-3 py-6 text-center text-sm text-zinc-400">
                  일치하는 노래를 찾지 못했습니다. 다른 키워드나 YouTube URL을 입력해 보세요.
                </div>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {results.map((item) => (
                    <button
                      key={`${item.source}-${item.youtubeId}`}
                      type="button"
                      onClick={() => {
                        onSelectResult(item, true);
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[4px] border border-white/[0.08] bg-zinc-900">
                        <CoverArt
                          src={item.coverUrl}
                          alt={item.title}
                          cropScale={item.coverCropScale}
                          titleFallback={item.title}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-zinc-100">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                          <span className="truncate">{item.artist}</span>
                          {item.coverSource === 'album' ? (
                            <>
                              <span aria-hidden="true" className="text-zinc-600">
                                ·
                              </span>
                              <span className="shrink-0 text-[11px] text-[#FB7185]/90">
                                앨범 커버
                              </span>
                            </>
                          ) : null}
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                            {item.youtubeId}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-zinc-400">재생</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

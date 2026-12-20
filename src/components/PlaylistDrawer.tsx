import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, Track } from '../types';
import { formatTime } from '../utils/youtube';
import { CoverArt } from './CoverArt';

interface PlaylistDrawerProps {
  open: boolean;
  onClose: () => void;
  playlists: Playlist[];
  activePlaylistId: string;
  tracksById: Record<string, Track>;
  currentTrackId: string;
  isPlaying: boolean;
  onSelectPlaylist: (id: string) => void;
  onCreatePlaylist: (name: string) => void;
  onRenamePlaylist: (id: string, name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onPlayTrack: (trackId: string) => void;
  onAddCurrentTrackToPlaylist: (playlistId: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onMoveTrack: (playlistId: string, index: number, direction: 'up' | 'down') => void;
  onReorderTrack: (playlistId: string, fromIndex: number, toIndex: number) => void;
}

export function PlaylistDrawer({
  open,
  onClose,
  playlists,
  activePlaylistId,
  tracksById,
  currentTrackId,
  isPlaying,
  onSelectPlaylist,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onPlayTrack,
  onAddCurrentTrackToPlaylist,
  onRemoveTrackFromPlaylist,
  onMoveTrack,
  onReorderTrack,
}: PlaylistDrawerProps) {
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  if (!open) return null;

  const activePlaylist =
    playlists.find((pl) => pl.id === activePlaylistId) ?? playlists[0];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewPlaylistName('');
    setCreating(false);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId && editingName.trim()) {
      onRenamePlaylist(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName('');
  };

  const currentTrackInPlaylist = activePlaylist?.trackIds.includes(currentTrackId) ?? false;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px] md:bottom-[72px] md:top-[65px] md:bg-transparent md:backdrop-blur-none md:pointer-events-none"
      onClick={onClose}
      role="dialog"
      aria-modal="false"
      aria-label="플레이리스트 및 재생목록"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto mt-auto flex max-h-[82vh] w-full flex-col rounded-t-2xl border-t border-white/[0.1] bg-[#0B0B0F]/96 shadow-[0_-20px_60px_rgba(0,0,0,0.8)] backdrop-blur-xl md:mt-0 md:h-full md:max-h-full md:w-[396px] md:rounded-none md:border-l md:border-t-0 md:shadow-[-20px_0_60px_rgba(0,0,0,0.65)]"
      >
        {/* Mobile grab handle */}
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20 md:hidden" />

        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-medium text-white">
              플레이리스트
            </h2>
            <p className="text-xs text-zinc-400 tabular-nums">
              {playlists.length}개 목록 · 자동 저장됨
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              aria-label="새 플레이리스트 만들기"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="플레이리스트 닫기"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Create new playlist form */}
        {creating ? (
          <form
            onSubmit={handleCreateSubmit}
            className="flex items-center gap-2 border-b border-white/[0.08] px-5 py-3"
          >
            <input
              type="text"
              autoFocus
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="새 플레이리스트 이름"
              aria-label="새 플레이리스트 이름"
              className="min-w-0 flex-1 rounded-lg border border-white/[0.12] bg-[#14141A] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#E11D48]/60 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 whitespace-nowrap rounded-lg bg-[#E11D48] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#be123c]"
            >
              생성
            </button>
          </form>
        ) : null}

        {/* Playlist selector tabs */}
        <div className="nocturne-scroll flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.06] px-5 py-2.5">
          {playlists.map((pl) => {
            const active = pl.id === activePlaylist?.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => onSelectPlaylist(pl.id)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48] ${
                  active
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                }`}
              >
                {pl.name}
                <span className="ml-1.5 tabular-nums text-[11px] opacity-65">
                  {pl.trackIds.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active playlist header & actions */}
        {activePlaylist ? (
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3">
            {editingId === activePlaylist.id ? (
              <form onSubmit={handleRenameSubmit} className="flex min-w-0 flex-1 items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  aria-label="플레이리스트 이름 변경"
                  className="min-w-0 flex-1 rounded-md border border-white/[0.16] bg-[#14141A] px-2.5 py-1.5 text-sm text-white focus:border-[#E11D48]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="이름 저장"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white/[0.1] text-white hover:bg-white/[0.18]"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-white">{activePlaylist.name}</div>
                <div className="text-xs text-zinc-500 tabular-nums">
                  {activePlaylist.trackIds.length}곡
                </div>
              </div>
            )}

            <div className="flex shrink-0 items-center gap-1">
              {!currentTrackInPlaylist ? (
                <button
                  type="button"
                  onClick={() => onAddCurrentTrackToPlaylist(activePlaylist.id)}
                  className="whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium text-[#FB7185] transition-colors hover:bg-[#E11D48]/15"
                >
                  현재 곡 추가
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setEditingId(activePlaylist.id);
                  setEditingName(activePlaylist.name);
                }}
                aria-label={`${activePlaylist.name} 이름 변경`}
                className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              {playlists.length > 1 ? (
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(activePlaylist.id)}
                  aria-label={`${activePlaylist.name} 삭제`}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-[#E11D48]/15 hover:text-[#FB7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Track Queue List with drag & up/down reorder */}
        <div className="nocturne-scroll flex-1 overflow-y-auto px-3 py-2 pb-24 md:pb-4">
          {!activePlaylist || activePlaylist.trackIds.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
              <p className="text-sm text-zinc-400">이 플레이리스트에 아직 곡이 없습니다.</p>
              {activePlaylist ? (
                <button
                  type="button"
                  onClick={() => onAddCurrentTrackToPlaylist(activePlaylist.id)}
                  className="mt-4 rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/[0.08]"
                >
                  현재 재생 중인 곡 담기
                </button>
              ) : null}
            </div>
          ) : (
            <ul className="flex flex-col gap-1">
              {activePlaylist.trackIds.map((trackId, index) => {
                const track = tracksById[trackId];
                if (!track) return null;
                const isCurrent = track.id === currentTrackId;
                const isDragOver = dragOverIndex === index && dragIndex !== index;

                return (
                  <li
                    key={`${activePlaylist.id}-${track.id}`}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIndex(index);
                    }}
                    onDragLeave={() => setDragOverIndex((prev) => (prev === index ? null : prev))}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== index) {
                        onReorderTrack(activePlaylist.id, dragIndex, index);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`group flex items-center gap-2 rounded-lg px-2 py-2 transition-colors ${
                      isCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                    } ${isDragOver ? 'ring-1 ring-[#E11D48]/70' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className="cursor-grab text-zinc-600 opacity-70 transition-opacity group-hover:opacity-100"
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>

                    <button
                      type="button"
                      onClick={() => onPlayTrack(track.id)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[4px] border border-white/[0.08] bg-zinc-900">
                        <CoverArt
                          src={track.coverUrl}
                          alt={track.title}
                          cropScale={track.coverCropScale}
                          titleFallback={track.title}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-sm font-medium ${
                            isCurrent ? 'text-[#FB7185]' : 'text-zinc-100'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                          <span className="truncate">{track.artist}</span>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="shrink-0 font-mono tabular-nums text-[11px] text-zinc-500">
                            {formatTime(track.duration)}
                          </span>
                          <span className="sr-only">{isCurrent && isPlaying ? ' (재생 중)' : ''}</span>
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMoveTrack(activePlaylist.id, index, 'up')}
                        aria-label={`${track.title} 위로 이동`}
                        className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === activePlaylist.trackIds.length - 1}
                        onClick={() => onMoveTrack(activePlaylist.id, index, 'down')}
                        aria-label={`${track.title} 아래로 이동`}
                        className="flex h-7 w-7 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTrackFromPlaylist(activePlaylist.id, track.id)}
                        aria-label={`${track.title} 삭제`}
                        className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-[#E11D48]/15 hover:text-[#FB7185]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

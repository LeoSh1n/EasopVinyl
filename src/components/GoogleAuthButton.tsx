import { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import type { GoogleUserProfile } from '../types';

interface GoogleAuthButtonProps {
  user: GoogleUserProfile | null;
  loading: boolean;
  configured: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  user,
  loading,
  configured,
  onSignIn,
  onSignOut,
}: GoogleAuthButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [user?.picture]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  if (!user) {
    return (
      <button
        type="button"
        onClick={onSignIn}
        disabled={loading}
        aria-label="Google 로그인"
        data-testid="header-google-login"
        data-oauth-configured={configured ? 'true' : 'false'}
        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.22] hover:bg-white/[0.1] hover:text-white disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#E11D48]"
      >
        <GoogleMark />
        <span className="hidden sm:inline">{loading ? '연결 중...' : '로그인'}</span>
      </button>
    );
  }

  const initial = (user.name || user.email || 'G').trim().charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-expanded={menuOpen}
        aria-label={`${user.name} 계정 메뉴`}
        data-testid="header-google-profile"
        className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.05] pl-1.5 pr-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-[#E11D48]"
      >
        {user.picture && !imgFailed ? (
          <img
            src={user.picture}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-6 w-6 rounded-full object-cover ring-1 ring-white/20"
          />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E11D48]/85 text-[11px] font-semibold text-white">
            {initial}
          </span>
        )}
        <span className="hidden max-w-[92px] truncate lg:inline">{user.name}</span>
      </button>

      {menuOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-xl border border-white/[0.12] bg-[#111117] p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.85)]"
        >
          <div className="border-b border-white/[0.08] px-3 py-2.5">
            <p className="truncate text-xs font-medium text-white">{user.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-zinc-400">{user.email}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onSignOut();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>로그아웃</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

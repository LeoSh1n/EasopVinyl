import { useCallback, useEffect, useRef, useState } from 'react';
import type { GoogleUserProfile } from '../types';

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (override?: { prompt?: string }) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GoogleTokenResponse) => void;
        error_callback?: () => void;
      }) => GoogleTokenClient;
      revoke: (token: string, done?: () => void) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityGlobal;
  }
}

let gsiPromise: Promise<GoogleIdentityGlobal> | null = null;

function loadGoogleIdentityScript(): Promise<GoogleIdentityGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('NO_WINDOW'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google);
  }
  if (gsiPromise) return gsiPromise;

  gsiPromise = new Promise<GoogleIdentityGlobal>((resolve, reject) => {
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.accounts?.oauth2) resolve(window.google);
        else reject(new Error('GSI_INVALID'));
      });
      existing.addEventListener('error', () => reject(new Error('GSI_LOAD_ERROR')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2) resolve(window.google);
      else reject(new Error('GSI_INVALID'));
    };
    script.onerror = () => reject(new Error('GSI_LOAD_ERROR'));
    document.head.appendChild(script);
  });

  return gsiPromise;
}

const OAUTH_SCOPES = 'openid email profile https://www.googleapis.com/auth/youtube.readonly';

/**
 * Client-side Google Identity Services OAuth 2.0 hook.
 * Keeps the access token strictly in React memory (never persisted to localStorage)
 * and verifies profile identity via our backend /api/auth/me endpoint.
 */
export function useGoogleAuth(
  clientId: string,
  onNotify: (tone: 'info' | 'warning' | 'error', text: string) => void
) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<GoogleUserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const expiryTimerRef = useRef<number | null>(null);
  const onNotifyRef = useRef(onNotify);

  useEffect(() => {
    onNotifyRef.current = onNotify;
  }, [onNotify]);

  useEffect(() => {
    return () => {
      if (expiryTimerRef.current !== null) {
        window.clearTimeout(expiryTimerRef.current);
      }
    };
  }, []);

  const clearSession = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const signIn = useCallback(async () => {
    const trimmedClientId = clientId.trim();
    if (!trimmedClientId) {
      onNotifyRef.current(
        'warning',
        'GOOGLE_OAUTH_CLIENT_ID 시크릿이 아직 설정되지 않았습니다.'
      );
      return;
    }

    setLoading(true);
    try {
      const g = await loadGoogleIdentityScript();
      const oauth2 = g.accounts?.oauth2;
      if (!oauth2) throw new Error('OAUTH2_UNAVAILABLE');

      const tokenClient = oauth2.initTokenClient({
        client_id: trimmedClientId,
        scope: OAUTH_SCOPES,
        callback: async (response) => {
          if (response.error || !response.access_token) {
            setLoading(false);
            onNotifyRef.current('warning', 'Google 로그인이 취소되었거나 실패했습니다.');
            return;
          }

          const token = response.access_token;
          try {
            const meRes = await fetch('/api/auth/me', {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!meRes.ok) throw new Error('VERIFY_FAILED');
            const data = (await meRes.json()) as { user?: GoogleUserProfile };
            if (!data.user) throw new Error('USER_MISSING');

            setAccessToken(token);
            setUser(data.user);

            if (response.expires_in && response.expires_in > 30) {
              if (expiryTimerRef.current !== null) window.clearTimeout(expiryTimerRef.current);
              expiryTimerRef.current = window.setTimeout(() => {
                clearSession();
                onNotifyRef.current('info', 'Google 세션이 만료되어 로그아웃되었습니다.');
              }, (response.expires_in - 15) * 1000);
            }

            onNotifyRef.current('info', `${data.user.name}님으로 Google 연결되었습니다.`);
          } catch {
            clearSession();
            onNotifyRef.current('error', 'Google 인증 확인에 실패했습니다.');
          } finally {
            setLoading(false);
          }
        },
        error_callback: () => {
          setLoading(false);
          onNotifyRef.current('warning', 'Google 로그인 창을 열지 못했습니다.');
        },
      });

      tokenClient.requestAccessToken({ prompt: 'consent' });
    } catch {
      setLoading(false);
      onNotifyRef.current('warning', 'Google Identity 스크립트를 불러오지 못했습니다.');
    }
  }, [clearSession, clientId]);

  const signOut = useCallback(() => {
    const token = accessToken;
    clearSession();
    if (token && window.google?.accounts?.oauth2) {
      try {
        window.google.accounts.oauth2.revoke(token);
      } catch {
        // Ignore revoke error
      }
    }
    onNotifyRef.current('info', 'Google 계정 연결을 해제했습니다.');
  }, [accessToken, clearSession]);

  return {
    accessToken,
    user,
    loading,
    configured: Boolean(clientId.trim()),
    signIn,
    signOut,
  };
}

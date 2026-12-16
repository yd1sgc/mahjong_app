/**
 * 隠し連続タップ＋管理PIN認証状態フック (useSecretAdminUnlock.ts)
 * 画面上にロックUIを出さず、タイトル連続タップで通算表示の解除・再ロックを切り替える
 */

'use client';

import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { clearAdminAuth, isAdminAuthenticated } from '@/lib/adminAuth';

const TAP_WINDOW_MS = 2000;
const REQUIRED_TAPS = 5;

const listeners = new Set<() => void>();

function notifyAdminAuthChanged(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = () => listener();
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function getServerSnapshot(): boolean {
  return false;
}

export function useSecretAdminUnlock() {
  const isUnlocked = useSyncExternalStore(
    subscribe,
    isAdminAuthenticated,
    getServerSnapshot
  );
  const [showPinModal, setShowPinModal] = useState(false);
  const tapTimestampsRef = useRef<number[]>([]);

  const handleSecretTap = useCallback(() => {
    const now = Date.now();
    const recent = tapTimestampsRef.current.filter(
      (ts) => now - ts <= TAP_WINDOW_MS
    );
    recent.push(now);

    if (recent.length >= REQUIRED_TAPS) {
      tapTimestampsRef.current = [];
      if (isUnlocked) {
        clearAdminAuth();
        notifyAdminAuthChanged();
      } else {
        setShowPinModal(true);
      }
      return;
    }

    tapTimestampsRef.current = recent;
  }, [isUnlocked]);

  const handlePinSuccess = useCallback(() => {
    setShowPinModal(false);
    notifyAdminAuthChanged();
  }, []);

  const handlePinClose = useCallback(() => {
    setShowPinModal(false);
  }, []);

  return {
    isUnlocked,
    showPinModal,
    handleSecretTap,
    handlePinSuccess,
    handlePinClose,
  };
}

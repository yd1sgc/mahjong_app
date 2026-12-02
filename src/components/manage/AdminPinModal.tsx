/**
 * 管理PIN入力モーダルコンポーネント (AdminPinModal.tsx)
 * 既存データの変更・アーカイブ・復元操作の保護用
 */

'use client';

import React, { useState } from 'react';
import { verifyAdminPin } from '@/lib/adminAuth';

export interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title = '管理者PIN認証',
  description = '既存データの変更・アーカイブには3桁の管理PINが必要です。',
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyAdminPin(pin)) {
      setError(null);
      setPin('');
      onSuccess();
    } else {
      setError('PINコードが一致しません');
      setPin('');
    }
  };

  const handleClose = () => {
    setError(null);
    setPin('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-xs bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-border pb-3">
          <h3 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">{title}</h3>
          <button
            type="button"
            onClick={handleClose}
            className="w-7 h-7 flex items-center justify-center rounded-sm bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-stats-muted leading-relaxed">
          {description}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="text-[11px] font-medium text-stats-muted block mb-1">
              3桁PINコード
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={3}
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="3桁の数字"
              className="w-full bg-slate-bg border border-slate-border rounded-sm px-3 py-2 text-center text-lg font-bold tabular-nums text-stats-text tracking-widest focus:outline-hidden focus:border-stats-accent"
            />
          </div>

          {error && (
            <div className="p-2 rounded-sm bg-rose-950/50 border border-rose-800/70 text-stats-minus text-xs font-medium text-center">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 mt-1">
            <button
              type="button"
              onClick={handleClose}
              className="py-2 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={pin.length === 0}
              className="py-2 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent disabled:opacity-40 disabled:pointer-events-none text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
            >
              認証
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

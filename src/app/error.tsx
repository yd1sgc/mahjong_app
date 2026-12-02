'use client';

import React from 'react';
import Link from 'next/link';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col items-center justify-center text-center gap-4">
      <div className="w-full p-5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-3">
        <h1 className="text-base font-bold text-stats-minus">
          予期しないエラーが発生しました
        </h1>
        <p className="text-xs text-stats-muted break-words">
          {error.message || '画面の読み込み中にエラーが発生しました。'}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
          >
            再試行
          </button>
          <Link
            href="/"
            className="flex-1 h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated text-stats-text font-medium text-xs flex items-center justify-center border border-slate-border transition-colors"
          >
            ホームへ戻る
          </Link>
        </div>
      </div>
    </main>
  );
}

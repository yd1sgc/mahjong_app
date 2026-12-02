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
    <main className="w-full min-h-screen bg-black text-white max-w-xl mx-auto p-4 flex flex-col items-center justify-center text-center gap-4">
      <div className="w-full p-5 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col gap-3">
        <h1 className="text-lg font-black text-rose-400">
          予期しないエラーが発生しました
        </h1>
        <p className="text-xs font-bold text-neutral-300 break-words">
          {error.message || '画面の読み込み中にエラーが発生しました。'}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs transition-colors"
          >
            再試行
          </button>
          <Link
            href="/"
            className="flex-1 h-11 rounded-xl bg-neutral-800 hover:bg-neutral-750 text-white font-bold text-xs flex items-center justify-center border border-neutral-700 transition-colors"
          >
            ホームへ戻る
          </Link>
        </div>
      </div>
    </main>
  );
}

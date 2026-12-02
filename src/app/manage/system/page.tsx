/**
 * データ・システム管理画面 (/manage/system)
 * クラウド同期状況・データ総件数の表示
 */

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function SystemManagePage() {
  const [gamesCount, setGamesCount] = useState(0);
  const [roundsCount, setRoundsCount] = useState(0);
  const [membersCount, setMembersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [
        { count: gCount, error: gErr },
        { count: rCount, error: rErr },
        { count: mCount, error: mErr },
      ] = await Promise.all([
        supabase.from('games').select('*', { count: 'exact', head: true }),
        supabase.from('rounds').select('*', { count: 'exact', head: true }),
        supabase.from('members').select('*', { count: 'exact', head: true }),
      ]);

      if (gErr) throw new Error(`対局数取得失敗: ${gErr.message}`);
      if (rErr) throw new Error(`局数取得失敗: ${rErr.message}`);
      if (mErr) throw new Error(`メンバー数取得失敗: ${mErr.message}`);

      if (gCount !== null) setGamesCount(gCount);
      if (rCount !== null) setRoundsCount(rCount);
      if (mCount !== null) setMembersCount(mCount);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '接続エラーが発生しました');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <main className="w-full min-h-screen bg-black text-white max-w-xl mx-auto p-4 flex flex-col gap-6">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b border-neutral-800 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            データ・システム管理
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5 font-bold">
            クラウドデータベースの稼働ステータスと統計
          </p>
        </div>

        <Link
          href="/"
          className="text-xs text-neutral-300 hover:text-white font-bold py-2 px-3 rounded-xl bg-neutral-900 border border-neutral-800 transition-colors"
        >
          &larr; ホームへ
        </Link>
      </header>

      {loading ? (
        <div className="p-12 text-center text-neutral-500 text-xs font-bold">
          ステータスを確認中...
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="p-4 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col gap-4 shadow-xs">
            <span className="text-sm font-black text-white">
              クラウド同期ステータス
            </span>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800">
                <span className="text-[10px] font-bold text-neutral-500 block">総対局数</span>
                <span className="text-base font-black text-amber-300">
                  {gamesCount} 戦
                </span>
              </div>
              <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800">
                <span className="text-[10px] font-bold text-neutral-500 block">総記録局数</span>
                <span className="text-base font-black text-cyan-300">
                  {roundsCount} 局
                </span>
              </div>
              <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800">
                <span className="text-[10px] font-bold text-neutral-500 block">登録メンバー</span>
                <span className="text-base font-black text-neutral-200">
                  {membersCount} 名
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-3 text-xs">
              <div className="flex flex-col gap-1">
                <span className="font-bold text-neutral-400">Supabase 接続</span>
                {error && <span className="text-[11px] font-bold text-rose-300">{error}</span>}
              </div>
              {error ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-black text-rose-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                    接続エラー
                  </span>
                  <button
                    type="button"
                    onClick={() => loadStats()}
                    className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-black transition-colors"
                  >
                    再試行
                  </button>
                </div>
              ) : (
                <span className="font-black text-emerald-400 flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  正常稼働中
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

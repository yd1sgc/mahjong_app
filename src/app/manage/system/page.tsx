/**
 * データ・システム管理画面 (/manage/system)
 * クラウド同期状況・データ総件数の表示
 */

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { APP_VERSION, RELEASE_NOTES } from '@/lib/appVersion';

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
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col gap-5 pb-12">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b border-slate-border pb-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5">
            データ・システム管理
          </h1>
          <p className="text-xs text-stats-muted mt-1 pl-3">
            クラウドデータベースの稼働ステータスと更新履歴
          </p>
        </div>

        <Link
          href="/"
          className="text-xs text-stats-muted hover:text-stats-text font-medium py-1.5 px-3 rounded-sm bg-slate-surface border border-slate-border hover:bg-slate-elevated transition-colors"
        >
          &larr; ホームへ
        </Link>
      </header>

      {loading ? (
        <div className="p-12 text-center text-stats-muted text-xs">
          ステータスを確認中...
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* クラウド同期ステータス */}
          <section className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-3.5">
            <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
              クラウド同期ステータス
            </h2>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-slate-bg p-3 rounded-sm border border-slate-border">
                <span className="text-[11px] font-medium text-stats-muted block">総対局数</span>
                <span className="text-base font-bold tabular-nums text-stats-accent mt-0.5 block">
                  {gamesCount} 戦
                </span>
              </div>
              <div className="bg-slate-bg p-3 rounded-sm border border-slate-border">
                <span className="text-[11px] font-medium text-stats-muted block">総記録局数</span>
                <span className="text-base font-bold tabular-nums text-stats-plus mt-0.5 block">
                  {roundsCount} 局
                </span>
              </div>
              <div className="bg-slate-bg p-3 rounded-sm border border-slate-border">
                <span className="text-[11px] font-medium text-stats-muted block">登録メンバー</span>
                <span className="text-base font-bold tabular-nums text-stats-text mt-0.5 block">
                  {membersCount} 名
                </span>
              </div>
            </div>

            <div className="p-3 rounded-sm bg-slate-bg border border-slate-border flex items-center justify-between gap-3 text-xs">
              <div className="flex flex-col gap-1">
                <span className="font-medium text-stats-muted">Supabase 接続</span>
                {error && <span className="text-[11px] text-stats-minus">{error}</span>}
              </div>
              {error ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-stats-minus flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-stats-minus" />
                    接続エラー
                  </span>
                  <button
                    type="button"
                    onClick={() => loadStats()}
                    className="px-2.5 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700 text-stats-minus font-medium transition-colors cursor-pointer"
                  >
                    再試行
                  </button>
                </div>
              ) : (
                <span className="font-semibold text-stats-plus flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-stats-plus" />
                  正常稼働中
                </span>
              )}
            </div>
          </section>

          {/* アプリケーション情報・更新履歴 */}
          <section className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
                アプリケーション情報・更新履歴
              </h2>
              <span className="px-2 py-0.5 rounded-sm bg-slate-bg border border-stats-accent/60 text-stats-accent text-xs font-semibold tabular-nums">
                {APP_VERSION}
              </span>
            </div>

            <div className="flex flex-col divide-y divide-slate-border-subtle border border-slate-border rounded-sm bg-slate-bg">
              {RELEASE_NOTES.map((note) => (
                <div key={note.version} className="p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold tabular-nums text-stats-accent shrink-0">
                        {note.version}
                      </span>
                      <span className="text-xs font-semibold text-stats-text truncate">
                        {note.summary}
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-stats-muted shrink-0">
                      {note.date}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1 pl-1">
                    {note.changes.map((item, idx) => (
                      <li key={idx} className="text-xs text-stats-muted leading-relaxed">
                        ・{item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

/**
 * 対局履歴テーブルコンポーネント (GameHistoryTable.tsx)
 * 最新順表示、1〜4位プレイヤーとpt、20件単位のページネーション、詳細モーダル表示
 */

'use client';

import React, { useState } from 'react';
import { GameData } from '@/lib/mahjong/statsCalc';
import { formatJstDate } from '@/lib/mahjong/dateFormat';

interface GameHistoryTableProps {
  effectiveGames: GameData[];
  onSelectGame: (gameId: string) => void;
}

const PAGE_SIZE = 20;

function getPageItems(totalPages: number, currentPage: number): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) {
    items.push('ellipsis-left');
  }
  for (let p = left; p <= right; p++) {
    items.push(p);
  }
  if (right < totalPages - 1) {
    items.push('ellipsis-right');
  }
  items.push(totalPages);
  return items;
}

export const GameHistoryTable: React.FC<GameHistoryTableProps> = ({
  effectiveGames,
  onSelectGame,
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  const totalCount = effectiveGames.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const endIdx = Math.min(startIdx + PAGE_SIZE, totalCount);
  const pagedGames = effectiveGames.slice(startIdx, endIdx);
  const pageItems = getPageItems(totalPages, safePage);

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          対局履歴
        </h2>
        <span className="text-xs text-stats-muted tabular-nums">
          {totalCount === 0
            ? '全 0 試合'
            : totalPages > 1
              ? `全 ${totalCount} 試合（${startIdx + 1}〜${endIdx}件目）`
              : `全 ${totalCount} 試合`}
        </span>
      </div>

      {totalCount === 0 ? (
        <div className="p-6 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
          表示可能な対局履歴がありません。
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border border-slate-border bg-slate-surface">
            <table className="w-full text-left text-xs border-collapse whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-border bg-slate-bg text-[11px] font-semibold text-stats-muted">
                  <th className="py-2 px-3 text-center w-10">#</th>
                  <th className="py-2 px-2.5">日付</th>
                  <th className="py-2 px-2.5">1位</th>
                  <th className="py-2 px-2.5">2位</th>
                  <th className="py-2 px-2.5">3位</th>
                  <th className="py-2 px-2.5">4位</th>
                  <th className="py-2 px-2 text-center">詳細</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border-subtle">
                {pagedGames.map((g, idx) => {
                  const pSorted = [...g.participants].sort((a, b) => a.rank - b.rank);
                  const formatP = (p?: { name: string; point: number }) => {
                    if (!p) return '-';
                    const ptStr = p.point > 0 ? `+${p.point.toFixed(1)}` : p.point.toFixed(1);
                    const ptColor =
                      p.point > 0
                        ? 'text-stats-plus'
                        : p.point < 0
                          ? 'text-stats-minus'
                          : 'text-stats-muted';
                    return (
                      <div className="flex items-center justify-between gap-1.5 min-w-[90px]">
                        <span className="text-stats-text font-medium truncate max-w-[55px]">
                          {p.name}
                        </span>
                        <span className={`tabular-nums text-[11px] font-semibold ${ptColor} w-11 text-right shrink-0`}>
                          {ptStr}
                        </span>
                      </div>
                    );
                  };

                  return (
                    <tr
                      key={g.game_id}
                      className="hover:bg-slate-elevated/70 transition-colors cursor-pointer"
                      onClick={() => onSelectGame(g.game_id)}
                    >
                      <td className="py-2 px-3 text-center tabular-nums text-stats-muted">
                        {totalCount - (startIdx + idx)}
                      </td>
                      <td className="py-2 px-2.5 text-stats-muted tabular-nums text-[11px]">
                        {formatJstDate(g.played_at, '日付不明')}
                      </td>
                      <td className="py-2 px-2.5">{formatP(pSorted[0])}</td>
                      <td className="py-2 px-2.5">{formatP(pSorted[1])}</td>
                      <td className="py-2 px-2.5">{formatP(pSorted[2])}</td>
                      <td className="py-2 px-2.5">{formatP(pSorted[3])}</td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          className="px-2 py-0.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-stats-text text-[11px] font-medium cursor-pointer"
                        >
                          詳細
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="対局履歴ページ切替"
              className="flex flex-wrap items-center justify-between gap-2 pt-1"
            >
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                className="px-2.5 py-1 rounded-sm border border-slate-border bg-slate-surface hover:bg-slate-elevated disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-stats-text cursor-pointer"
              >
                前へ
              </button>

              <div className="flex flex-wrap items-center justify-center gap-1">
                {pageItems.map((item) => {
                  if (typeof item !== 'number') {
                    return (
                      <span key={item} className="px-1.5 text-xs text-stats-muted">
                        ...
                      </span>
                    );
                  }
                  const active = item === safePage;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCurrentPage(item)}
                      aria-current={active ? 'page' : undefined}
                      className={`min-w-[28px] h-7 px-2 rounded-sm border text-xs tabular-nums font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-elevated border-stats-accent text-stats-accent'
                          : 'bg-slate-surface border-slate-border text-stats-muted hover:text-stats-text hover:bg-slate-elevated'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                className="px-2.5 py-1 rounded-sm border border-slate-border bg-slate-surface hover:bg-slate-elevated disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-stats-text cursor-pointer"
              >
                次へ
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
};

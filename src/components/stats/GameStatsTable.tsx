/**
 * 試合成績テーブルコンポーネント (GameStatsTable.tsx)
 * 総合pt、オカなしpt、平均順位、連対率、ラス回避率、順位割合
 */

'use client';

import React from 'react';
import { GameStatsRow, StatsSortKey } from '@/lib/mahjong/statsCalc';

interface GameStatsTableProps {
  gameStats: GameStatsRow[];
  sortBy: StatsSortKey;
  setSortBy: (sortBy: StatsSortKey) => void;
  hidePoints?: boolean;
}

export const GameStatsTable: React.FC<GameStatsTableProps> = ({
  gameStats,
  sortBy,
  setSortBy,
  hidePoints = false,
}) => {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          試合成績
        </h2>
        <div className="flex items-center gap-1.5 text-xs text-stats-muted">
          <span>並び順:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as StatsSortKey)}
            className="bg-slate-surface border border-slate-border rounded-sm px-2 py-1 text-xs text-stats-text font-medium focus:outline-none focus:border-stats-accent"
          >
            {!hidePoints && <option value="totalPt">総合pt</option>}
            {!hidePoints && <option value="okaNashiPt">オカなしpt</option>}
            <option value="avgRank">平均順位</option>
            <option value="games">試合数</option>
          </select>
        </div>
      </div>

      {gameStats.length === 0 ? (
        <div className="p-6 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
          条件に一致する試合成績がありません。
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-border bg-slate-surface">
          <table className="w-full text-left text-xs border-collapse whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-border bg-slate-bg text-[11px] font-semibold text-stats-muted">
                <th className="py-2 px-3">名前</th>
                <th className="py-2 px-2 text-center">試合数</th>
                {!hidePoints && <th className="py-2 px-2.5 text-right">総合pt</th>}
                {!hidePoints && <th className="py-2 px-2.5 text-right">オカなしpt</th>}
                <th className="py-2 px-2 text-center">平均順位</th>
                <th className="py-2 px-2 text-center">連対率</th>
                <th className="py-2 px-2 text-center">ラス回避率</th>
                <th className="py-2 px-2 text-center">1着率</th>
                <th className="py-2 px-2 text-center">2着率</th>
                <th className="py-2 px-2 text-center">3着率</th>
                <th className="py-2 px-2 text-center">4着率</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-border-subtle">
              {gameStats.map((s) => (
                <tr key={s.name} className="hover:bg-slate-elevated/70 transition-colors">
                  <td className="py-2 px-3 font-semibold text-sm text-stats-text">{s.name}</td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{s.games}</td>
                  {!hidePoints && (
                    <td
                      className={`py-2 px-2.5 text-right font-semibold tabular-nums ${
                        s.totalPt > 0
                          ? 'text-stats-plus'
                          : s.totalPt < 0
                          ? 'text-stats-minus'
                          : 'text-stats-muted'
                      }`}
                    >
                      {s.totalPt > 0 ? `+${s.totalPt.toFixed(1)}` : s.totalPt.toFixed(1)}
                    </td>
                  )}
                  {!hidePoints && (
                    <td className="py-2 px-2.5 text-right tabular-nums text-stats-text">
                      {s.okaNashiPt.toFixed(1)}
                    </td>
                  )}
                  <td className="py-2 px-2 text-center font-medium tabular-nums text-stats-text">
                    {s.avgRank.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                    {s.rentaiRate.toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                    {s.rasuAvoidRate.toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                    {s.rank1Rate.toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                    {s.rank2Rate.toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                    {s.rank3Rate.toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                    {s.rank4Rate.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

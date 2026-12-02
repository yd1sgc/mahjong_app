/**
 * レコード表示コンポーネント (StatsRecords.tsx)
 * 最高スコアTop5、最低スコアTop5、連勝記録（更新中含む）、役満記録
 */

'use client';

import React from 'react';
import { RecordsData } from '@/lib/mahjong/statsCalc';
import { YakumanDisplayItem } from '@/hooks/useStatsData';

interface StatsRecordsProps {
  records: RecordsData;
  yakumanRecords?: YakumanDisplayItem[];
}

const renderRankBadge = (rank: number) => {
  if (rank === 1) {
    return (
      <span className="w-4 h-4 rounded-sm flex items-center justify-center font-bold text-[10px] border border-stats-accent text-stats-accent bg-slate-elevated shrink-0 tabular-nums">
        1
      </span>
    );
  }
  return (
    <span className="w-4 h-4 rounded-sm flex items-center justify-center font-medium text-[10px] text-stats-muted shrink-0 tabular-nums">
      {rank}
    </span>
  );
};

export const StatsRecords: React.FC<StatsRecordsProps> = ({ records, yakumanRecords = [] }) => {
  return (
    <section className="flex flex-col gap-3.5 p-3.5 rounded-md bg-slate-surface border border-slate-border">
      <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
        レコード
      </h2>

      <div className="flex flex-col gap-4">
        {/* 最高スコア */}
        <div>
          <span className="text-[11px] font-semibold text-stats-muted block mb-1.5">
            最高スコア
          </span>
          <div className="bg-slate-bg rounded-sm border border-slate-border overflow-hidden">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-slate-border-subtle">
                {records.top5.map((r, i) => (
                  <tr key={i}>
                    <td className="py-1.5 px-2.5 w-8 text-center">
                      <div className="flex justify-center">{renderRankBadge(i + 1)}</div>
                    </td>
                    <td className="py-1.5 px-3 font-semibold text-stats-text">{r.name}</td>
                    <td className="py-1.5 px-3 text-right font-semibold tabular-nums text-stats-plus">
                      {r.score.toLocaleString()}
                    </td>
                    <td className="py-1.5 px-3 text-right text-[11px] text-stats-muted tabular-nums">
                      {r.date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 最低スコア */}
        <div>
          <span className="text-[11px] font-semibold text-stats-muted block mb-1.5">
            最低スコア
          </span>
          <div className="bg-slate-bg rounded-sm border border-slate-border overflow-hidden">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-slate-border-subtle">
                {records.bottom5.map((r, i) => (
                  <tr key={i}>
                    <td className="py-1.5 px-2.5 w-8 text-center">
                      <div className="flex justify-center">{renderRankBadge(i + 1)}</div>
                    </td>
                    <td className="py-1.5 px-3 font-semibold text-stats-text">{r.name}</td>
                    <td className="py-1.5 px-3 text-right font-semibold tabular-nums text-stats-minus">
                      {r.score.toLocaleString()}
                    </td>
                    <td className="py-1.5 px-3 text-right text-[11px] text-stats-muted tabular-nums">
                      {r.date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 連勝記録 */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold text-stats-muted">連勝記録</span>
          </div>

          {records.activeStreaks && records.activeStreaks.length > 0 && (
            <div className="mb-2 p-2.5 rounded-sm bg-slate-bg border border-stats-plus/40 space-y-1.5">
              {records.activeStreaks.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold border border-stats-plus/50 text-stats-plus rounded-sm">
                      更新中
                    </span>
                    <span className="font-semibold text-stats-text text-xs">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-1 tabular-nums">
                    <span className="text-stats-plus font-semibold text-xs">{item.currentStreak}</span>
                    <span className="text-[11px] text-stats-muted">連勝中</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {records.streaks.length === 0 ? (
            <div className="p-5 text-center text-stats-muted text-xs bg-slate-bg rounded-sm border border-slate-border">
              記録がありません。
            </div>
          ) : (
            <div className="bg-slate-bg rounded-sm border border-slate-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-border text-[11px] text-stats-muted font-semibold">
                    <th className="py-1.5 px-2.5 w-8 text-center">#</th>
                    <th className="py-1.5 px-3">名前</th>
                    <th className="py-1.5 px-3 text-right">連勝数</th>
                    <th className="py-1.5 px-3 text-right">達成日</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-border-subtle">
                  {records.streaks.map((s, i) => (
                    <tr key={i}>
                      <td className="py-1.5 px-2.5 w-8 text-center">
                        <div className="flex justify-center">{renderRankBadge(i + 1)}</div>
                      </td>
                      <td className="py-1.5 px-3 font-semibold text-stats-text">{s.name}</td>
                      <td className="py-1.5 px-3 text-right font-semibold tabular-nums text-stats-text">
                        {s.maxStreak} <span className="text-[11px] font-normal text-stats-muted">連勝</span>
                      </td>
                      <td className="py-1.5 px-3 text-right text-[11px] text-stats-muted tabular-nums">
                        {s.achievedDate || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 役満記録 */}
        <div className="pt-2 border-t border-slate-border-subtle">
          <span className="text-[11px] font-semibold text-stats-muted block mb-1.5">
            役満記録
          </span>
          {!yakumanRecords || yakumanRecords.length === 0 ? (
            <div className="p-4 text-center text-stats-muted text-xs bg-slate-bg rounded-sm border border-slate-border">
              役満の記録はありません。
            </div>
          ) : (
            <div className="bg-slate-bg rounded-sm border border-slate-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-border text-[11px] text-stats-muted font-semibold">
                    <th className="py-2 px-3">和了日</th>
                    <th className="py-2 px-3">和了者</th>
                    <th className="py-2 px-3">役満名</th>
                    <th className="py-2 px-3 text-right">和了方式</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-border-subtle">
                  {yakumanRecords.map((yr, i) => (
                    <tr key={yr.id || i} className="hover:bg-slate-elevated/50 transition-colors">
                      <td className="py-2 px-3 text-[11px] text-stats-muted tabular-nums whitespace-nowrap">
                        {yr.played_at}
                      </td>
                      <td className="py-2 px-3 font-semibold text-stats-text whitespace-nowrap">
                        {yr.member_name}
                      </td>
                      <td className="py-2 px-3 font-semibold text-stats-accent text-xs">
                        {yr.yakuman_name}
                      </td>
                      <td className="py-2 px-3 text-right text-stats-muted">
                        {yr.win_type_label}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

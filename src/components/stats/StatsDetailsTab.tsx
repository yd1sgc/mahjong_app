/**
 * 詳細成績（6タブ分割: 基本・打点・守備・立直・副露・親子）テーブルコンポーネント (StatsDetailsTab.tsx)
 */

'use client';

import React from 'react';
import { RoundStatsRow } from '@/lib/mahjong/statsCalc';

export type StatsDetailTab = 'basic' | 'datan' | 'syubi' | 'attack' | 'oyako' | 'luck';

interface StatsDetailsTabProps {
  roundStats: RoundStatsRow[];
  activeDetailTab: StatsDetailTab;
  setActiveDetailTab: (tab: StatsDetailTab) => void;
}

const renderOrasuCell = (rate: number, num: number, den: number) => {
  if (den <= 0) {
    return <span className="text-stats-muted">-</span>;
  }
  return (
    <span className="inline-flex items-baseline justify-center gap-1 tabular-nums">
      <span className="w-12 text-right text-stats-text">{rate.toFixed(1)}%</span>
      <span className="w-12 text-left text-[11px] text-stats-muted">
        ({num}/{den})
      </span>
    </span>
  );
};

export const StatsDetailsTab: React.FC<StatsDetailsTabProps> = ({
  roundStats,
  activeDetailTab,
  setActiveDetailTab,
}) => {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          詳細成績
        </h2>
      </div>

      {/* 6タブセレクター（下線スタイル） */}
      <div className="grid grid-cols-6 border-b border-slate-border bg-slate-surface rounded-t-md">
        {(
          [
            { id: 'basic', label: '基本' },
            { id: 'datan', label: '打点' },
            { id: 'syubi', label: '守備' },
            { id: 'attack', label: '攻撃' },
            { id: 'oyako', label: '親子' },
            { id: 'luck', label: '運' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveDetailTab(tab.id)}
            className={`py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeDetailTab === tab.id
                ? 'border-stats-accent text-stats-text bg-slate-elevated/60'
                : 'border-transparent text-stats-muted hover:text-stats-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {roundStats.length === 0 ? (
        <div className="p-6 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
          詳細局データがありません。
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-border bg-slate-surface">
          <table className="w-full text-left text-xs border-collapse whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-border bg-slate-bg text-[11px] font-semibold text-stats-muted">
                <th className="py-2 px-3 sticky left-0 z-10 bg-slate-bg border-r border-slate-border-subtle">名前</th>
                {activeDetailTab === 'basic' && (
                  <>
                    <th className="py-2 px-2 text-center">局数</th>
                    <th className="py-2 px-2 text-center">和了率</th>
                    <th className="py-2 px-2 text-center">ツモ率</th>
                    <th className="py-2 px-2 text-center">放銃率</th>
                    <th className="py-2 px-2 text-center">和銃差</th>
                    <th className="py-2 px-2 text-center">テンパイ率</th>
                    <th className="py-2 px-2.5 text-right">ノーテン罰符</th>
                    <th className="py-2 px-2.5 text-right">供託収支</th>
                  </>
                )}
                {activeDetailTab === 'datan' && (
                  <>
                    <th className="py-2 px-2.5 text-right">平均和了</th>
                    <th className="py-2 px-2.5 text-right">立直平均打点</th>
                    <th className="py-2 px-2.5 text-right">副露平均打点</th>
                    <th className="py-2 px-2.5 text-right">ダマ平均打点</th>
                    <th className="py-2 px-2.5 text-center">打点効率</th>
                    <th className="py-2 px-2.5 text-right">局収支</th>
                  </>
                )}
                {activeDetailTab === 'syubi' && (
                  <>
                    <th className="py-2 px-2 text-center">放銃率</th>
                    <th className="py-2 px-2 text-center">被リーチ放銃率</th>
                    <th className="py-2 px-2 text-center">被副露放銃率</th>
                    <th className="py-2 px-2 text-center">被ダマ放銃率</th>
                    <th className="py-2 px-2.5 text-right">平均放銃</th>
                  </>
                )}
                {activeDetailTab === 'attack' && (
                  <>
                    <th className="py-2 px-2 text-center">リーチ率</th>
                    <th className="py-2 px-2 text-center">立直和了率</th>
                    <th className="py-2 px-2 text-center">立直放銃率</th>
                    <th className="py-2 px-2 text-center">副露率</th>
                    <th className="py-2 px-2 text-center">副露和了率</th>
                    <th className="py-2 px-2 text-center">副露放銃率</th>
                    <th className="py-2 px-2 text-center">ダマ和了率</th>
                  </>
                )}
                {activeDetailTab === 'luck' && (
                  <>
                    <th className="py-2 px-2 text-center">被ツモ率</th>
                    <th className="py-2 px-2.5 text-right">被ツモ/局</th>
                    <th className="py-2 px-2 text-center">親かぶり率</th>
                    <th className="py-2 px-2.5 text-right">親かぶり/親</th>
                    <th className="py-2 px-2 text-center">満貫被ツモ</th>
                    <th className="py-2 px-2 text-center">オーラス捲られ</th>
                    <th className="py-2 px-2 text-center">オーラス逆転</th>
                    <th className="py-2 px-2 text-center">着順UP</th>
                    <th className="py-2 px-2 text-center">着順DOWN</th>
                  </>
                )}
                {activeDetailTab === 'oyako' && (
                  <>
                    <th className="py-2 px-2 text-center">親局</th>
                    <th className="py-2 px-2 text-center">子局</th>
                    <th className="py-2 px-2 text-center">連荘率</th>
                    <th className="py-2 px-2.5 text-right">親局収支</th>
                    <th className="py-2 px-2.5 text-right">子局収支</th>
                    <th className="py-2 px-2 text-center">親和了</th>
                    <th className="py-2 px-2 text-center">子和了</th>
                    <th className="py-2 px-2 text-center">親放銃</th>
                    <th className="py-2 px-2 text-center">子放銃</th>
                    <th className="py-2 px-2.5 text-right">親平均点</th>
                    <th className="py-2 px-2.5 text-right">子平均点</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-border-subtle">
              {roundStats.map((r) => (
                <tr key={r.name} className="hover:bg-slate-elevated/70 transition-colors">
                  <td className="py-2 px-3 font-semibold text-sm text-stats-text sticky left-0 z-10 bg-slate-surface border-r border-slate-border-subtle">{r.name}</td>
                  {activeDetailTab === 'basic' && (
                    <>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.kyokuCount}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.agariRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.tsumoRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.houjuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                        {`${r.agariHoujuDiff.toFixed(1)}%`}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.tenpaiRate.toFixed(1)}%</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">
                        {r.notenBappu.toLocaleString()}
                      </td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">
                        {r.kyotakuPoint.toLocaleString()}
                      </td>
                    </>
                  )}
                  {activeDetailTab === 'datan' && (
                    <>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-text">{r.avgAgari.toLocaleString()}</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">{r.riichiAvgAgari.toLocaleString()}</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">{r.furoAvgAgari.toLocaleString()}</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">{r.damaAvgAgari.toLocaleString()}</td>
                      <td className="py-2 px-2.5 text-center tabular-nums text-stats-muted">{r.efficiency.toFixed(2)}</td>
                      <td className="py-2 px-2.5 text-right font-semibold tabular-nums">
                        <span
                          className={
                            r.kyokuShuuchi > 0
                              ? 'text-stats-plus'
                              : r.kyokuShuuchi < 0
                                ? 'text-stats-minus'
                                : 'text-stats-muted'
                          }
                        >
                          {r.kyokuShuuchi > 0 ? `+${r.kyokuShuuchi.toLocaleString()}` : r.kyokuShuuchi.toLocaleString()}
                        </span>
                      </td>
                    </>
                  )}
                  {activeDetailTab === 'syubi' && (
                    <>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.houjuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.riichiHoujuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.furoHoujuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.damaHoujuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-text">{r.avgHouju.toLocaleString()}</td>
                    </>
                  )}
                  {activeDetailTab === 'attack' && (
                    <>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.riichiRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.riichiAgariRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.riichiHoujuRate2.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.furoRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.furoAgariRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.furoHoujuRate2.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.damaAgariRate.toFixed(1)}%</td>
                    </>
                  )}
                  {activeDetailTab === 'luck' && (
                    <>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.tsumorareRate.toFixed(1)}%</td>
                      <td className={`py-2 px-2.5 text-right tabular-nums ${r.tsumorareLossPerKyoku < 0 ? 'text-stats-minus' : 'text-stats-muted'}`}>
                        {r.tsumorareLossPerKyoku.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-text">{r.oyaKaburiRate.toFixed(1)}%</td>
                      <td className={`py-2 px-2.5 text-right tabular-nums ${r.oyaKaburiLossPerOyaKyoku < 0 ? 'text-stats-minus' : 'text-stats-muted'}`}>
                        {r.oyaKaburiLossPerOyaKyoku.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.manganTsumorareRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center">
                        {renderOrasuCell(r.orasuTopLostRate, r.orasuTopLost, r.orasuTopCount)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {renderOrasuCell(r.orasuComebackTopRate, r.orasuComebackTop, r.orasuChaseCount)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {renderOrasuCell(r.orasuRankUpRate, r.orasuRankUp, r.orasuChaseCount)}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {renderOrasuCell(r.orasuRankDownRate, r.orasuRankDown, r.orasuDropEligibleCount)}
                      </td>
                    </>
                  )}
                  {activeDetailTab === 'oyako' && (
                    <>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.oyaKyoku}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.koKyoku}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.oyaRenchanRate.toFixed(1)}%</td>
                      <td className="py-2 px-2.5 text-right font-semibold tabular-nums">
                        <span
                          className={
                            r.oyaKyokuShuuchi > 0
                              ? 'text-stats-plus'
                              : r.oyaKyokuShuuchi < 0
                                ? 'text-stats-minus'
                                : 'text-stats-muted'
                          }
                        >
                          {r.oyaKyokuShuuchi > 0 ? `+${r.oyaKyokuShuuchi.toLocaleString()}` : r.oyaKyokuShuuchi.toLocaleString()}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-right font-semibold tabular-nums">
                        <span
                          className={
                            r.koKyokuShuuchi > 0
                              ? 'text-stats-plus'
                              : r.koKyokuShuuchi < 0
                                ? 'text-stats-minus'
                                : 'text-stats-muted'
                          }
                        >
                          {r.koKyokuShuuchi > 0 ? `+${r.koKyokuShuuchi.toLocaleString()}` : r.koKyokuShuuchi.toLocaleString()}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.oyaAgariRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.koAgariRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.oyaHoujuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{r.koHoujuRate.toFixed(1)}%</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">{r.oyaAvgAgariPt.toLocaleString()}</td>
                      <td className="py-2 px-2.5 text-right tabular-nums text-stats-muted">{r.koAvgAgariPt.toLocaleString()}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

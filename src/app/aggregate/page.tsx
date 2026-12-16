/**
 * 合計集計画面（/aggregate）
 * 選択試合の合計ポイント計算、直近N試合選択、ゼロ和検算（合計0.0pt確認）特化UI
 */

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAggregateData } from '@/hooks/useAggregateData';
import { useSecretAdminUnlock } from '@/hooks/useSecretAdminUnlock';
import { AdminPinModal } from '@/components/manage/AdminPinModal';
import { filterAggregateVisibleGames } from '@/lib/mahjong/statsCalc';
import { formatJstMonthDaySlash } from '@/lib/mahjong/dateFormat';

const RECENT_PRESETS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20] as const;

interface PlayerAggregate {
  name: string;
  games: number;
  totalPt: number;
  avgRank: number;
  ranks: [number, number, number, number];
}

export default function AggregatePage() {
  const { games, loading, error, refetch } = useAggregateData();
  const {
    isUnlocked,
    showPinModal,
    handleSecretTap,
    handlePinSuccess,
    handlePinClose,
  } = useSecretAdminUnlock();

  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [showGameList, setShowGameList] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [copied, setCopied] = useState(false);

  // 未解除時は「最新年の全試合＋最新対局から48時間以内の連戦」のみ表示対象にする
  const visibleGames = useMemo(
    () => filterAggregateVisibleGames(games, isUnlocked),
    [games, isUnlocked]
  );

  const visibleGameIdSet = useMemo(
    () => new Set(visibleGames.map((g) => g.game_id)),
    [visibleGames]
  );

  const effectiveSelectedGameIds = useMemo(
    () => selectedGameIds.filter((id) => visibleGameIdSet.has(id)),
    [selectedGameIds, visibleGameIdSet]
  );

  // 初期選択: 表示対象から直近4試合（または存在する全試合）
  useEffect(() => {
    if (!loading && visibleGames.length > 0 && !hasInitialized) {
      const initialCount = Math.min(4, visibleGames.length);
      setSelectedGameIds(visibleGames.slice(0, initialCount).map((g) => g.game_id));
      setHasInitialized(true);
    }
  }, [loading, visibleGames, hasInitialized]);

  // 直近N試合選択
  const handleSelectRecent = (n: number) => {
    if (Number.isNaN(n)) return;
    if (n === -1) {
      // 全試合
      setSelectedGameIds(visibleGames.map((g) => g.game_id));
    } else {
      setSelectedGameIds(visibleGames.slice(0, n).map((g) => g.game_id));
    }
  };

  // プルダウン表示値（effectiveSelectedGameIds から決定論的に導出）
  const recentSelectValue = useMemo(() => {
    if (effectiveSelectedGameIds.length === 0 || visibleGames.length === 0) return 'custom';
    const selectedSet = new Set(effectiveSelectedGameIds);
    for (const n of RECENT_PRESETS) {
      if (
        effectiveSelectedGameIds.length === n &&
        visibleGames.length >= n &&
        visibleGames.slice(0, n).every((g) => selectedSet.has(g.game_id))
      ) {
        return String(n);
      }
    }
    if (
      effectiveSelectedGameIds.length === visibleGames.length &&
      visibleGames.every((g) => selectedSet.has(g.game_id))
    ) {
      return '-1';
    }
    return 'custom';
  }, [visibleGames, effectiveSelectedGameIds]);

  // 全解除
  const handleClear = () => {
    setSelectedGameIds([]);
  };

  // 個別チェック切り替え
  const handleToggleGame = (id: string) => {
    setSelectedGameIds((prev) => {
      const scoped = prev.filter((gid) => visibleGameIdSet.has(gid));
      return scoped.includes(id)
        ? scoped.filter((gid) => gid !== id)
        : [...scoped, id];
    });
  };

  // 選択試合に基づく集計計算（選択状態が変わった時のみ再計算）
  const { selectedGames, hasInProgressSelected, aggregatedPlayers, totalPtSum, isZeroSumValid } = useMemo(() => {
    const selectedIdSet = new Set(effectiveSelectedGameIds);
    const filteredGames = visibleGames.filter((g) => selectedIdSet.has(g.game_id));
    const hasInProgress = filteredGames.some((g) => g.isInProgress);

    const playerMap = new Map<string, PlayerAggregate>();

    for (const g of filteredGames) {
      for (const p of g.participants) {
        if (!playerMap.has(p.name)) {
          playerMap.set(p.name, {
            name: p.name,
            games: 0,
            totalPt: 0,
            avgRank: 0,
            ranks: [0, 0, 0, 0],
          });
        }
        const item = playerMap.get(p.name)!;
        item.games += 1;
        item.totalPt += p.point;
        if (p.rank >= 1 && p.rank <= 4) {
          item.ranks[p.rank - 1] += 1;
        }
      }
    }

    const sortedPlayers: PlayerAggregate[] = Array.from(playerMap.values())
      .map((p) => ({
        ...p,
        avgRank:
          p.games > 0
            ? (p.ranks[0] * 1 + p.ranks[1] * 2 + p.ranks[2] * 3 + p.ranks[3] * 4) / p.games
            : 0,
      }))
      .sort((a, b) => b.totalPt - a.totalPt);

    // 合計ポイント検算（ゼロ和チェック）
    const sumPt = sortedPlayers.reduce((sum, p) => sum + p.totalPt, 0);

    return {
      selectedGames: filteredGames,
      hasInProgressSelected: hasInProgress,
      aggregatedPlayers: sortedPlayers,
      totalPtSum: sumPt,
      isZeroSumValid: Math.abs(sumPt) < 0.05,
    };
  }, [visibleGames, effectiveSelectedGameIds]);

  // 結果コピー
  const handleCopy = async () => {
    if (aggregatedPlayers.length === 0) return;
    const header = hasInProgressSelected
      ? `【合計集計】${selectedGames.length}試合（進行中含む）`
      : `【合計集計】${selectedGames.length}試合`;
    const lines = [
      header,
      ...aggregatedPlayers.map((p, idx) => {
        const ptStr = p.totalPt > 0 ? `+${p.totalPt.toFixed(1)}` : p.totalPt.toFixed(1);
        return `${idx + 1}位 ${p.name} ${ptStr}pt`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Failed to copy', e);
    }
  };

  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col gap-4">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b border-slate-border pb-3">
        <h1
          onClick={handleSecretTap}
          className="text-lg sm:text-xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5 select-none"
        >
          合計集計
        </h1>

        <Link
          href="/"
          className="text-xs text-stats-muted hover:text-stats-text font-medium py-1.5 px-3 rounded-sm bg-slate-surface border border-slate-border hover:bg-slate-elevated transition-colors"
        >
          &larr; ホームへ戻る
        </Link>
      </header>

      {error && (
        <div className="p-3 rounded-sm bg-rose-950/40 border border-rose-800/70 text-stats-minus text-xs font-medium flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700 text-stats-minus font-medium shrink-0 transition-colors cursor-pointer"
          >
            再試行
          </button>
        </div>
      )}

      {/* 試合選択コントロール */}
      <div className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-stats-muted">
            対象試合
          </span>
          <div className="flex items-center gap-1.5">
            {hasInProgressSelected && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-slate-bg text-stats-accent border border-stats-accent/60">
                進行中含む
              </span>
            )}
            <span className="text-xs font-semibold px-2 py-0.5 rounded-sm bg-slate-bg text-stats-accent border border-stats-accent/50 tabular-nums">
              {effectiveSelectedGameIds.length} 試合
            </span>
          </div>
        </div>

        {/* 直近試合数セレクター ＆ 解除ボタン */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 bg-slate-bg px-3 py-1.5 rounded-sm border border-slate-border">
            <span className="text-xs font-medium text-stats-muted shrink-0">直近:</span>
            <select
              value={recentSelectValue}
              onChange={(e) => handleSelectRecent(Number(e.target.value))}
              className="w-full bg-transparent text-xs font-semibold text-stats-text focus:outline-none cursor-pointer"
            >
              {recentSelectValue === 'custom' && (
                <option value="custom" disabled className="bg-slate-surface text-stats-muted">
                  {effectiveSelectedGameIds.length === 0 ? '未選択' : '個別選択'}
                </option>
              )}
              {RECENT_PRESETS.map((n) => (
                <option key={n} value={String(n)} className="bg-slate-surface text-stats-text">
                  {n} 試合
                </option>
              ))}
              <option value="-1" className="bg-slate-surface text-stats-text">全 {visibleGames.length} 試合</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="h-9 px-3.5 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium transition-colors shrink-0 cursor-pointer"
          >
            解除
          </button>
        </div>

        {/* 試合個別選択リスト (アコーディオン) */}
        <div className="border-t border-slate-border-subtle pt-2">
          <button
            type="button"
            onClick={() => setShowGameList((prev) => !prev)}
            className="w-full text-left text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
          >
            <span>個別選択</span>
            <span className="text-[11px]">{showGameList ? '閉じる' : '表示'}</span>
          </button>

          {showGameList && (
            <div className="flex flex-col gap-1 max-h-56 overflow-y-auto mt-2 p-1.5 bg-slate-bg rounded-sm border border-slate-border">
              {visibleGames.map((g, idx) => {
                const isSelected = effectiveSelectedGameIds.includes(g.game_id);
                const topPlayer = g.participants[0]?.name || '不明';

                return (
                  <label
                    key={g.game_id}
                    className={`flex items-center justify-between p-2 rounded-sm text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-slate-elevated text-stats-text border border-stats-accent/50'
                        : 'bg-slate-surface/50 text-stats-muted hover:bg-slate-elevated/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleGame(g.game_id)}
                        className="w-4 h-4 rounded-sm accent-stats-accent cursor-pointer shrink-0"
                      />
                      <span className="shrink-0 w-7 text-stats-muted tabular-nums text-[11px]">#{visibleGames.length - idx}</span>
                      <span className="shrink-0 tabular-nums text-stats-muted text-[11px]">{formatJstMonthDaySlash(g.played_at)}</span>
                      <span className="text-xs font-medium text-stats-text truncate">{g.rule_name}</span>
                      {g.isInProgress && (
                        <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-sm bg-slate-bg text-stats-accent border border-stats-accent/60">
                          進行中
                        </span>
                      )}
                    </div>
                    <div className="w-24 shrink-0 flex items-center text-[11px]">
                      <span className="text-stats-muted shrink-0">1位:</span>
                      <span className="font-semibold text-stats-text truncate ml-1">{topPlayer}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── メイン集計テーブル ─── */}
      <section className="flex flex-col gap-2.5">
        <div
          className={`p-3 rounded-md border flex items-center justify-between gap-2 ${
            isZeroSumValid
              ? 'bg-slate-surface border-slate-border text-stats-text'
              : 'bg-rose-950/40 border-rose-800/70 text-stats-minus'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isZeroSumValid ? 'bg-stats-ok' : 'bg-stats-minus animate-pulse'
              }`}
            />
            <span className="text-xs font-semibold truncate">
              {isZeroSumValid ? '検算正常' : '検算不整合'}
            </span>
            <span
              className={`text-xs tabular-nums font-semibold ${
                isZeroSumValid ? 'text-stats-ok' : 'text-stats-minus'
              }`}
            >
              ({totalPtSum > 0 ? `+${totalPtSum.toFixed(1)}` : totalPtSum.toFixed(1)} pt)
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={selectedGames.length === 0}
            className="px-3 py-1.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border disabled:opacity-40 disabled:pointer-events-none text-stats-text text-xs font-medium transition-colors shrink-0 cursor-pointer"
          >
            {copied ? 'コピー完了' : '結果をコピー'}
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-stats-muted text-xs">
            集計中...
          </div>
        ) : selectedGames.length === 0 ? (
          <div className="p-8 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
            試合が選択されていません。
          </div>
        ) : (
          <div className="overflow-hidden rounded-md border border-slate-border bg-slate-surface">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-border bg-slate-bg text-[11px] font-semibold text-stats-muted">
                  <th className="py-2.5 px-3 text-center w-10">順</th>
                  <th className="py-2.5 px-3">名前</th>
                  <th className="py-2.5 px-3 text-center">試合数</th>
                  <th className="py-2.5 px-4 text-right">合計ポイント</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-border-subtle">
                {aggregatedPlayers.map((p, idx) => (
                  <tr key={p.name} className="hover:bg-slate-elevated/60 transition-colors">
                    <td className="py-2.5 px-3 text-center text-xs tabular-nums text-stats-muted">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-base text-stats-text">
                      {p.name}
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs tabular-nums text-stats-muted">
                      {p.games}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right text-base font-bold tabular-nums ${
                        p.totalPt > 0
                          ? 'text-stats-plus'
                          : p.totalPt < 0
                          ? 'text-stats-minus'
                          : 'text-stats-muted'
                      }`}
                    >
                      {p.totalPt > 0 ? `+${p.totalPt.toFixed(1)}` : p.totalPt.toFixed(1)} pt
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-border bg-slate-bg font-semibold text-sm">
                  <td colSpan={2} className="py-2.5 px-3 text-stats-muted">
                    合計検算
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-stats-muted">
                    {aggregatedPlayers.reduce((s, p) => s + p.games, 0)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right text-sm tabular-nums ${
                      isZeroSumValid ? 'text-stats-ok' : 'text-stats-minus'
                    }`}
                  >
                    {totalPtSum > 0 ? `+${totalPtSum.toFixed(1)}` : totalPtSum.toFixed(1)} pt
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* ─── サブ情報: 着順内訳 ─── */}
      {selectedGames.length > 0 && (
        <section className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="w-full text-left text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
          >
            <span>着順内訳</span>
            <span className="text-[11px]">{showDetails ? '閉じる' : '表示'}</span>
          </button>

          {showDetails && (
            <div className="overflow-x-auto mt-1">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-border text-stats-muted text-[11px]">
                    <th className="py-2 px-2">名前</th>
                    <th className="py-2 px-2 text-center">平均順位</th>
                    <th className="py-2 px-2 text-center text-stats-text">1着</th>
                    <th className="py-2 px-2 text-center text-slate-300">2着</th>
                    <th className="py-2 px-2 text-center text-stats-muted">3着</th>
                    <th className="py-2 px-2 text-center text-stats-minus">4着</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-border-subtle">
                  {aggregatedPlayers.map((p) => (
                    <tr key={p.name}>
                      <td className="py-2 px-2 font-semibold text-stats-text">{p.name}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">
                        {p.avgRank.toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-center tabular-nums font-semibold text-stats-text">{p.ranks[0]}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-slate-300">{p.ranks[1]}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-muted">{p.ranks[2]}</td>
                      <td className="py-2 px-2 text-center tabular-nums text-stats-minus">{p.ranks[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 最下部ホーム戻るボタン */}
      <footer className="pt-2 pb-6 flex justify-center">
        <Link
          href="/"
          className="h-10 px-6 rounded-sm bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors flex items-center justify-center"
        >
          &larr; ホーム画面へ戻る
        </Link>
      </footer>

      <AdminPinModal
        isOpen={showPinModal}
        onClose={handlePinClose}
        onSuccess={handlePinSuccess}
        title="表示モード切替"
        description="管理PINを入力してください。"
      />
    </main>
  );
}

/**
 * 成績集計画面 (/stats)
 * mahjong_personal の stats.py / calc.py 完全準拠
 * 各種集計ロジックおよびUIをコンポーネント分割してスリム化
 */

'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useStatsData } from '@/hooks/useStatsData';
import {
  calculateGameStats,
  calculateRoundStats,
  calculateChartData,
  calculateRecords,
  calculateCompatibilityMatrix,
  filterYakumanRecords,
  shouldHideStatsTotalPoints,
  resolveEffectiveStatsSortBy,
  StatsSortKey,
} from '@/lib/mahjong/statsCalc';
import { useSecretAdminUnlock } from '@/hooks/useSecretAdminUnlock';
import { AdminPinModal } from '@/components/manage/AdminPinModal';
import { GameFilterAccordion } from '@/components/stats/GameFilterAccordion';
import { GameStatsTable } from '@/components/stats/GameStatsTable';
import { StatsDetailsTab } from '@/components/stats/StatsDetailsTab';
import { StyleScatterChart } from '@/components/stats/StyleScatterChart';
import { ScoreTrendChart } from '@/components/stats/ScoreTrendChart';
import { StatsRecords } from '@/components/stats/StatsRecords';
import { SkillEstimationSection } from '@/components/stats/SkillEstimationSection';
import { CompatibilityMatrix } from '@/components/stats/CompatibilityMatrix';
import { GameHistoryTable } from '@/components/stats/GameHistoryTable';
import { GameDetailModal } from '@/components/stats/GameDetailModal';
import { getJstYear } from '@/lib/mahjong/dateFormat';

export default function StatsPage() {
  const { games, rounds, groups, rules, members, yakumanRecords, loading, error } = useStatsData();

  // フィルター状態
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [selectedRuleName, setSelectedRuleName] = useState<string>('all');
  const [selectedYearOverride, setSelectedYearOverride] = useState<string | null>(null);
  const [includeGuests, setIncludeGuests] = useState<boolean>(false);

  // 隠し操作による通算ポイント表示切替
  const {
    isUnlocked,
    showPinModal,
    handleSecretTap,
    handlePinSuccess,
    handlePinClose,
  } = useSecretAdminUnlock();

  // 詳細試合IDアコーディオンフィルター
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);

  // 試合成績ソート
  const [sortBy, setSortBy] = useState<StatsSortKey>('totalPt');

  // 詳細成績タブ (basic, datan, syubi, riichi, furo, oyako)
  const [activeDetailTab, setActiveDetailTab] = useState<'basic' | 'datan' | 'syubi' | 'riichi' | 'furo' | 'oyako'>('basic');

  // グラフ用選択プレイヤー
  const [chartMembers, setChartMembers] = useState<string[]>([]);

  // 相性マトリクス用選択プレイヤー
  const [matrixMembers, setMatrixMembers] = useState<string[]>([]);

  // 対局詳細モーダル
  const [modalGameId, setModalGameId] = useState<string | null>(null);

  // 年の選択肢
  const yearOptions = useMemo(() => {
    const set = new Set<string>();
    games.forEach((g) => {
      if (g.played_at) {
        const y = getJstYear(g.played_at);
        if (y) set.add(y);
      }
    });
    return Array.from(set).sort().reverse();
  }, [games]);

  // 初期集計年は最新年（今年）を自動選択
  const selectedYear = selectedYearOverride ?? yearOptions[0] ?? 'all';
  const isTotalPointsHidden = shouldHideStatsTotalPoints(selectedYear, isUnlocked);
  const effectiveSortBy = resolveEffectiveStatsSortBy(sortBy, isTotalPointsHidden);

  // ルール名の選択肢（対局データ内の名称およびテンプレートから集約・正規化）
  const ruleOptions = useMemo(() => {
    const set = new Set<string>();
    // テンプレートに登録されている表示名
    rules.forEach((r) => {
      if (r.name) set.add(r.name);
    });
    // 既に対局データで正規化されたルール名も追加
    games.forEach((g) => {
      if (g.rule_name) {
        const match = rules.find((r) => r.rule_id === g.rule_name);
        set.add(match ? match.name : g.rule_name);
      }
    });
    return Array.from(set).sort();
  }, [games, rules]);

  // フィルター変更ハンドラー（詳細試合ID選択をリセットして不整合を防止）
  const handleGroupChange = (groupId: string) => {
    setSelectedGroupId(groupId);
    setSelectedGameIds([]);

    if (groupId === 'all') {
      setSelectedRuleName('all');
    } else {
      // 選択されたグループのデフォルトルールを自動セット
      const targetGroup = groups.find((g) => g.group_id === groupId);
      if (targetGroup && targetGroup.default_rule_id) {
        const defRule = rules.find((r) => r.rule_id === targetGroup.default_rule_id);
        const defRuleName = defRule ? defRule.name : targetGroup.default_rule_id;
        setSelectedRuleName(defRuleName);
      } else {
        setSelectedRuleName('all');
      }
    }
  };

  const handleRuleChange = (ruleName: string) => {
    setSelectedRuleName(ruleName);
    setSelectedGameIds([]);
  };

  const handleYearChange = (year: string) => {
    setSelectedYearOverride(year);
    setSelectedGameIds([]);
  };

  // ゲストメンバーの判定セット（IDおよび名前）
  const { guestMemberIds, guestNames } = useMemo(() => {
    const idSet = new Set<string>();
    const nameSet = new Set<string>();
    members.forEach((m) => {
      if (m.is_guest === 1) {
        idSet.add(m.member_id);
        nameSet.add(m.member_name);
      }
    });
    return { guestMemberIds: idSet, guestNames: nameSet };
  }, [members]);

  // 第1段階: グループ・ルール名・年・ゲスト有無による基本母集団
  const baseFilteredGames = useMemo(() => {
    return games.filter((g) => {
      if (selectedGroupId !== 'all' && g.group_id !== selectedGroupId) return false;
      if (selectedRuleName !== 'all' && g.rule_name !== selectedRuleName) return false;
      if (selectedYear !== 'all' && getJstYear(g.played_at) !== selectedYear) return false;
      // ゲスト非表示時は、参加者にゲスト（is_guest === 1）が含まれる対局を除外
      if (!includeGuests && g.participants.some((p) => guestMemberIds.has(p.member_id))) {
        return false;
      }
      return true;
    });
  }, [games, selectedGroupId, selectedRuleName, selectedYear, includeGuests, guestMemberIds]);

  // 試合ID詳細フィルターで実際に集計対象となる試合群
  const effectiveGames = useMemo(() => {
    if (selectedGameIds.length === 0) {
      return baseFilteredGames;
    }
    return baseFilteredGames.filter((g) => selectedGameIds.includes(g.game_id));
  }, [baseFilteredGames, selectedGameIds]);

  // クイック選択ハンドラー
  const handleQuickSelect = (count: number) => {
    if (count === -1) {
      setSelectedGameIds(baseFilteredGames.map((g) => g.game_id));
    } else {
      setSelectedGameIds(baseFilteredGames.slice(0, count).map((g) => g.game_id));
    }
  };

  const handleClearSelection = () => {
    setSelectedGameIds([]);
  };

  const handleToggleGameId = (id: string) => {
    setSelectedGameIds((prev) =>
      prev.includes(id) ? prev.filter((gid) => gid !== id) : [...prev, id]
    );
  };

  // ── 試合成績集計 ──
  const rawGameStats = useMemo(() => {
    return calculateGameStats(effectiveGames, effectiveSortBy);
  }, [effectiveGames, effectiveSortBy]);

  const gameStats = useMemo(() => {
    if (includeGuests) return rawGameStats;
    return rawGameStats.filter((s) => !guestNames.has(s.name));
  }, [rawGameStats, includeGuests, guestNames]);

  // ── 詳細成績（6タブ用）集計 ──
  const { roundStats: rawRoundStats } = useMemo(() => {
    return calculateRoundStats(effectiveGames, rounds);
  }, [effectiveGames, rounds]);

  const roundStats = useMemo(() => {
    if (includeGuests) return rawRoundStats;
    return rawRoundStats.filter((s) => !guestNames.has(s.name));
  }, [rawRoundStats, includeGuests, guestNames]);

  // 全プレイヤー名リスト（試合数降順: セレクト・グラフ・マトリクス初期選択用）
  const allPlayerNames = useMemo(() => {
    return [...gameStats].sort((a, b) => b.games - a.games).map((s) => s.name);
  }, [gameStats]);

  // グラフ・マトリクス対象プレイヤーの自動同期
  useEffect(() => {
    if (allPlayerNames.length === 0) {
      setChartMembers([]);
      setMatrixMembers([]);
      return;
    }
    setChartMembers((prev) => {
      const valid = prev.filter((name) => allPlayerNames.includes(name));
      if (valid.length > 0) return valid;
      return allPlayerNames.slice(0, Math.min(5, allPlayerNames.length));
    });
    setMatrixMembers((prev) => {
      const valid = prev.filter((name) => allPlayerNames.includes(name));
      if (valid.length > 0) return valid;
      return allPlayerNames.slice(0, Math.min(5, allPlayerNames.length));
    });
  }, [allPlayerNames]);

  // ── 総合ポイント推移グラフデータ ──
  const chartData = useMemo(() => {
    if (isTotalPointsHidden) return [];
    return calculateChartData(effectiveGames, chartMembers);
  }, [effectiveGames, chartMembers, isTotalPointsHidden]);

  // ── レコード（最高Top5、最低Top5、連勝記録） ──
  const rawRecords = useMemo(() => {
    return calculateRecords(effectiveGames);
  }, [effectiveGames]);

  const records = useMemo(() => {
    if (includeGuests) return rawRecords;
    return {
      top5: rawRecords.top5.filter((r) => !guestNames.has(r.name)),
      bottom5: rawRecords.bottom5.filter((r) => !guestNames.has(r.name)),
      streaks: rawRecords.streaks.filter((r) => !guestNames.has(r.name)),
      activeStreaks: rawRecords.activeStreaks.filter((r) => !guestNames.has(r.name)),
    };
  }, [rawRecords, includeGuests, guestNames]);

  // ── フィルター適用後の役満記録 ──
  const effectiveYakumanRecords = useMemo(() => {
    return filterYakumanRecords(yakumanRecords, effectiveGames, includeGuests, guestNames);
  }, [yakumanRecords, effectiveGames, includeGuests, guestNames]);

  // ── 相性マトリクス ──
  const matrixData = useMemo(() => {
    return calculateCompatibilityMatrix(effectiveGames, matrixMembers);
  }, [effectiveGames, matrixMembers]);

  // 選択モーダル用のゲーム
  const selectedModalGame = useMemo(() => {
    if (!modalGameId) return null;
    return games.find((g) => g.game_id === modalGameId) || null;
  }, [modalGameId, games]);

  const selectedModalRounds = useMemo(() => {
    if (!modalGameId) return [];
    return rounds.filter((r) => r.game_id === modalGameId);
  }, [modalGameId, rounds]);

  // 対局履歴ページネーション初期化用キー
  const historyResetKey = `${selectedGroupId}:${selectedRuleName}:${selectedYear}:${includeGuests}:${selectedGameIds.join(',')}`;

  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col gap-5 pb-14">
      {/* ─── ヘッダー ─── */}
      <header className="flex items-center justify-between border-b border-slate-border pb-3">
        <div>
          <h1
            onClick={handleSecretTap}
            className="text-lg sm:text-xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5 select-none"
          >
            成績集計・分析
          </h1>
          <p className="text-xs text-stats-muted mt-1 tabular-nums pl-3">
            集計対象: {effectiveGames.length} 試合
          </p>
        </div>

        <Link
          href="/"
          className="text-xs text-stats-muted hover:text-stats-text font-medium py-1.5 px-3 rounded-sm bg-slate-surface border border-slate-border hover:bg-slate-elevated transition-colors"
        >
          &larr; ホームへ戻る
        </Link>
      </header>

      {error && (
        <div className="p-3.5 rounded-md bg-rose-950/40 border border-rose-800/70 text-stats-minus text-xs font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-16 text-center text-stats-muted text-xs">
          成績データを集計中...
        </div>
      ) : (
        <>
          {/* ─── 基本フィルターエリア ─── */}
          <section className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2.5">
          {/* グループ選択 */}
          <div>
            <label className="text-[11px] font-semibold text-stats-muted block mb-1">
              グループ
            </label>
            <select
              value={selectedGroupId}
              onChange={(e) => handleGroupChange(e.target.value)}
              className="w-full h-9 bg-slate-bg border border-slate-border rounded-sm px-2.5 text-xs text-stats-text font-medium focus:outline-none focus:border-stats-accent"
            >
              <option value="all">全グループ</option>
              {groups.map((g) => (
                <option key={g.group_id} value={g.group_id}>
                  {g.group_name}
                </option>
              ))}
            </select>
          </div>

          {/* ルール選択 */}
          <div>
            <label className="text-[11px] font-semibold text-stats-muted block mb-1">
              ルール
            </label>
            <select
              value={selectedRuleName}
              onChange={(e) => handleRuleChange(e.target.value)}
              className="w-full h-9 bg-slate-bg border border-slate-border rounded-sm px-2.5 text-xs text-stats-text font-medium focus:outline-none focus:border-stats-accent"
            >
              <option value="all">全ルール</option>
              {ruleOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 items-center">
          {/* 集計年選択 */}
          <div>
            <label className="text-[11px] font-semibold text-stats-muted block mb-1">
              集計期間
            </label>
            <select
              value={selectedYear}
              onChange={(e) => handleYearChange(e.target.value)}
              className="w-full h-9 bg-slate-bg border border-slate-border rounded-sm px-2.5 text-xs text-stats-text font-medium focus:outline-none focus:border-stats-accent"
            >
              <option value="all">全期間</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}年
                </option>
              ))}
            </select>
          </div>

          {/* ゲスト表示トグル */}
          <div className="pt-4 flex items-center">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-stats-muted hover:text-stats-text">
              <input
                type="checkbox"
                checked={includeGuests}
                onChange={(e) => {
                  setIncludeGuests(e.target.checked);
                  setSelectedGameIds([]);
                }}
                className="w-4 h-4 rounded-sm accent-stats-accent cursor-pointer"
              />
              <span>ゲストも表示する</span>
            </label>
          </div>
        </div>

        {/* 試合ID詳細フィルター（アコーディオン） */}
        <GameFilterAccordion
          baseFilteredGames={baseFilteredGames}
          selectedGameIds={selectedGameIds}
          onToggleGameId={handleToggleGameId}
          onQuickSelect={handleQuickSelect}
          onClearSelection={handleClearSelection}
        />
      </section>

      {/* ─── 試合成績セクション ─── */}
      <GameStatsTable
        gameStats={gameStats}
        sortBy={effectiveSortBy}
        setSortBy={setSortBy}
        hidePoints={isTotalPointsHidden}
      />

      {/* ─── 詳細成績テーブル (6タブ分割) ─── */}
      <StatsDetailsTab
        roundStats={roundStats}
        activeDetailTab={activeDetailTab}
        setActiveDetailTab={setActiveDetailTab}
      />

      {/* ─── 雀風スタイル分析（立直×副露 / 和了×放銃 / 6軸レーダー） ─── */}
      <StyleScatterChart roundStats={roundStats} />

      {/* ─── 総合ポイント推移グラフ ─── */}
      {!isTotalPointsHidden && (
        <ScoreTrendChart
          allPlayerNames={allPlayerNames}
          chartMembers={chartMembers}
          setChartMembers={setChartMembers}
          chartData={chartData}
        />
      )}

      {/* ─── レコード ─── */}
      <StatsRecords records={records} yakumanRecords={effectiveYakumanRecords} />

      {/* ─── 実力推定・同卓者分析 ─── */}
      <SkillEstimationSection
        selectedRuleName={selectedRuleName}
        effectiveGames={effectiveGames}
        allPlayerNames={allPlayerNames}
      />

      {/* ─── 相性マトリクス（直接対決） ─── */}
      <CompatibilityMatrix
        allPlayerNames={allPlayerNames}
        matrixMembers={matrixMembers}
        setMatrixMembers={setMatrixMembers}
        matrixData={matrixData}
      />

      {/* ─── 対局履歴 ─── */}
      <GameHistoryTable
        key={historyResetKey}
        effectiveGames={effectiveGames}
        onSelectGame={(id) => setModalGameId(id)}
      />

      {/* ─── 対局詳細モーダル ─── */}
      <GameDetailModal
        game={selectedModalGame}
        rounds={selectedModalRounds}
        onClose={() => setModalGameId(null)}
      />
        </>
      )}

      {/* ─── 最下部ホーム戻るボタン ─── */}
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

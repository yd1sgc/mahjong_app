/**
 * 実力推定・同卓時対戦分析コンポーネント (SkillEstimationSection.tsx)
 * MMC (mahjong-manage.com) 準拠の統計モデル
 * 公式スタッツ調・アコーディオン折りたたみ・純粋SVG描画
 */

'use client';

import React, { useState, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { GameData } from '@/lib/mahjong/statsCalc';
import {
  calculateSkillEstimation,
  calculateHeadToHeadEstimation,
  SkillEstimationSummary,
  HeadToHeadSummary,
} from '@/lib/mahjong/skillEstimation';

interface SkillEstimationSectionProps {
  selectedRuleName: string;
  effectiveGames: GameData[];
  allPlayerNames: string[];
}

export const SkillEstimationSection: React.FC<SkillEstimationSectionProps> = ({
  selectedRuleName,
  effectiveGames,
  allPlayerNames,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [showAllOpponents, setShowAllOpponents] = useState<boolean>(false);

  const activePlayer = useMemo(() => {
    if (allPlayerNames.length === 0) return null;
    if (selectedPlayer && allPlayerNames.includes(selectedPlayer)) {
      return selectedPlayer;
    }
    return allPlayerNames[0];
  }, [allPlayerNames, selectedPlayer]);

  const totalSummary: SkillEstimationSummary | null = useMemo(() => {
    if (selectedRuleName === 'all' || !activePlayer) return null;
    return calculateSkillEstimation(effectiveGames, activePlayer);
  }, [selectedRuleName, activePlayer, effectiveGames]);

  const headToHeadList: HeadToHeadSummary[] = useMemo(() => {
    if (selectedRuleName === 'all' || !activePlayer) return [];
    return calculateHeadToHeadEstimation(effectiveGames, activePlayer);
  }, [selectedRuleName, activePlayer, effectiveGames]);

  const displayedOpponents = useMemo(() => {
    if (showAllOpponents) return headToHeadList;
    return headToHeadList.slice(0, 5);
  }, [headToHeadList, showAllOpponents]);

  return (
    <section className="rounded-md bg-slate-surface border border-slate-border overflow-hidden">
      {/* アコーディオンヘッダー */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-3 flex items-center justify-between text-left hover:bg-slate-elevated transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
            実力推定・同卓者分析
          </h2>
          {selectedRuleName !== 'all' && (
            <span className="text-[11px] font-medium text-stats-muted bg-slate-bg border border-slate-border px-2 py-0.5 rounded-sm">
              {selectedRuleName}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-stats-muted tabular-nums">
            {isOpen ? '閉じる' : '開く'}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-stats-muted transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {/* アコーディオン展開コンテンツ */}
      {isOpen && (
        <div className="border-t border-slate-border p-3.5 flex flex-col gap-4">
          {selectedRuleName === 'all' ? (
            <div className="py-8 text-center text-xs text-stats-muted leading-relaxed">
              実力推定はウマ・オカが異なるルールを混在集計できません。
              <br />
              上部のフィルターから特定のルールを1つ選択してください。
            </div>
          ) : !activePlayer || !totalSummary ? (
            <div className="py-8 text-center text-xs text-stats-muted">
              該当する対局データがありません
            </div>
          ) : (
            <>
              {/* 分析対象プレイヤー選択チップ */}
              <div className="flex flex-wrap gap-1.5">
                {allPlayerNames.map((name) => {
                  const active = name === activePlayer;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setSelectedPlayer(name)}
                      className={`px-2.5 py-1 rounded-sm text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-elevated border-stats-accent text-stats-accent'
                          : 'bg-slate-bg border-slate-border text-stats-muted hover:text-stats-text'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>

              {/* トータル実力推定 */}
              <div className="p-3 rounded-sm bg-slate-bg border border-slate-border flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-slate-border-subtle pb-2">
                  <span className="text-xs font-bold text-stats-text">
                    {totalSummary.playerName} の実力推定
                  </span>
                  <span className="text-xs tabular-nums text-stats-muted">
                    {totalSummary.gameCount}戦
                  </span>
                </div>

                {/* 基本統計量グリッド */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="py-1.5 px-1 border-b border-slate-border-subtle">
                    <span className="text-[11px] text-stats-muted block">平均pt</span>
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        totalSummary.avgPt > 0
                          ? 'text-stats-plus'
                          : totalSummary.avgPt < 0
                            ? 'text-stats-minus'
                            : 'text-stats-text'
                      }`}
                    >
                      {totalSummary.avgPt > 0 ? `+${totalSummary.avgPt.toFixed(2)}` : totalSummary.avgPt.toFixed(2)}
                    </span>
                  </div>
                  <div className="py-1.5 px-1 border-b border-slate-border-subtle">
                    <span className="text-[11px] text-stats-muted block">平均順位</span>
                    <span className="text-sm font-semibold tabular-nums text-stats-text">
                      {totalSummary.avgRank.toFixed(2)}
                    </span>
                  </div>
                  <div className="py-1.5 px-1 border-b border-slate-border-subtle">
                    <span className="text-[11px] text-stats-muted block">標準偏差</span>
                    <span className="text-sm font-semibold tabular-nums text-stats-text">
                      {totalSummary.stdDev.toFixed(1)}
                    </span>
                  </div>
                  <div className="py-1.5 px-1 border-b border-slate-border-subtle">
                    <span className="text-[11px] text-stats-muted block">標準誤差</span>
                    <span className="text-sm font-semibold tabular-nums text-stats-muted">
                      &plusmn;{totalSummary.standardError.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* 実力確率グリッド */}
                <div>
                  <span className="text-[11px] font-medium text-stats-muted block mb-1.5">
                    期待収支の達成確率
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
                    {totalSummary.probabilities.map((p) => (
                      <div
                        key={p.targetPt}
                        className="p-1.5 rounded-sm bg-slate-surface border border-slate-border"
                      >
                        <span className="text-[10px] text-stats-muted block tabular-nums">
                          &ge; {p.targetPt}pt
                        </span>
                        <span
                          className={`text-xs tabular-nums font-semibold ${
                            p.probability >= 70
                              ? 'text-stats-plus'
                              : p.probability >= 50
                                ? 'text-stats-text'
                                : 'text-stats-muted'
                          }`}
                        >
                          {p.probability.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* トータル確率密度SVGチャート */}
                <div className="pt-1">
                  <SingleDistributionSvgChart
                    curve={totalSummary.curve}
                    mean={totalSummary.avgPt}
                    color="#58a6ff"
                  />
                </div>
              </div>

              {/* 同卓者別実力比較 */}
              {headToHeadList.length > 0 && (
                <div className="flex flex-col gap-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stats-text">同卓者との実力比較</span>
                    <span className="text-[11px] text-stats-muted tabular-nums">
                      全{headToHeadList.length}名
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {displayedOpponents.map((opp) => (
                      <HeadToHeadCard
                        key={opp.opponentName}
                        data={opp}
                        myName={totalSummary.playerName}
                      />
                    ))}
                  </div>

                  {headToHeadList.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllOpponents(!showAllOpponents)}
                      className="w-full py-2 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium transition-colors cursor-pointer"
                    >
                      {showAllOpponents
                        ? '上位5名のみ表示'
                        : `残り ${headToHeadList.length - 5} 名を表示`}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};

interface HeadToHeadCardProps {
  data: HeadToHeadSummary;
  myName: string;
}

const HeadToHeadCard: React.FC<HeadToHeadCardProps> = ({ data, myName }) => {
  const isSuperior = data.strongerThanOpponentProb >= 50.0;

  return (
    <div className="p-3 rounded-sm bg-slate-bg border border-slate-border flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-stats-text">VS {data.opponentName}</span>
          <span className="text-[11px] tabular-nums text-stats-muted">
            ({data.gameCount}戦)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-stats-muted">優位確率</span>
          <span
            className={`px-1.5 py-0.5 rounded-sm text-xs tabular-nums font-semibold border ${
              isSuperior
                ? 'bg-slate-surface text-stats-plus border-stats-plus/50'
                : 'bg-slate-surface text-stats-minus border-stats-minus/50'
            }`}
          >
            {data.strongerThanOpponentProb.toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-sm bg-slate-surface border border-slate-border-subtle">
          <span className="text-[11px] text-stats-plus font-medium truncate mr-1">
            {myName}
          </span>
          <div className="text-right">
            <span className={`font-semibold ${data.myAvgPt >= 0 ? 'text-stats-plus' : 'text-stats-minus'}`}>
              {data.myAvgPt >= 0 ? `+${data.myAvgPt.toFixed(1)}` : data.myAvgPt.toFixed(1)}
            </span>
            <span className="text-[11px] text-stats-muted ml-1">
              ({data.myAvgRank.toFixed(2)})
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-sm bg-slate-surface border border-slate-border-subtle">
          <span className="text-[11px] text-stats-minus font-medium truncate mr-1">
            {data.opponentName}
          </span>
          <div className="text-right">
            <span
              className={`font-semibold ${data.opponentAvgPt >= 0 ? 'text-stats-plus' : 'text-stats-minus'}`}
            >
              {data.opponentAvgPt >= 0
                ? `+${data.opponentAvgPt.toFixed(1)}`
                : data.opponentAvgPt.toFixed(1)}
            </span>
            <span className="text-[11px] text-stats-muted ml-1">
              ({data.opponentAvgRank.toFixed(2)})
            </span>
          </div>
        </div>
      </div>

      <div className="pt-0.5">
        <DualDistributionSvgChart
          curve1={data.myCurve}
          curve2={data.opponentCurve}
          color1="#58a6ff"
          color2="#e56b73"
        />
      </div>
    </div>
  );
};

interface DistributionChartLayout {
  width: number;
  height: number;
  pad: { top: number; bottom: number; left: number; right: number };
  plotW: number;
  plotH: number;
}

const SINGLE_CHART_LAYOUT: DistributionChartLayout = {
  width: 360,
  height: 110,
  pad: { top: 12, bottom: 22, left: 24, right: 24 },
  plotW: 360 - 24 - 24,
  plotH: 110 - 12 - 22,
};

const DUAL_CHART_LAYOUT: DistributionChartLayout = {
  width: 360,
  height: 100,
  pad: { top: 12, bottom: 20, left: 24, right: 24 },
  plotW: 360 - 24 - 24,
  plotH: 100 - 12 - 20,
};

function getDistributionX(val: number, layout: DistributionChartLayout): number {
  return layout.pad.left + ((val - -10) / 20) * layout.plotW;
}

function getDistributionY(
  val: number,
  maxY: number,
  layout: DistributionChartLayout
): number {
  return layout.pad.top + layout.plotH - (val / maxY) * layout.plotH;
}

function buildDistributionPath(
  curve: { x: number; y: number }[],
  maxY: number,
  layout: DistributionChartLayout
): string {
  return curve
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${getDistributionX(p.x, layout).toFixed(1)} ${getDistributionY(p.y, maxY, layout).toFixed(1)}`
    )
    .join(' ');
}

function buildDistributionArea(
  pathD: string,
  layout: DistributionChartLayout
): string {
  const bottomY = layout.pad.top + layout.plotH;
  return `${pathD} L ${getDistributionX(10, layout).toFixed(1)} ${bottomY} L ${getDistributionX(-10, layout).toFixed(1)} ${bottomY} Z`;
}

interface SingleDistributionSvgChartProps {
  curve: { x: number; y: number }[];
  mean: number;
  color: string;
}

const SingleDistributionSvgChart: React.FC<SingleDistributionSvgChartProps> = ({
  curve,
  mean,
  color,
}) => {
  const { width, height, pad, plotH } = SINGLE_CHART_LAYOUT;

  const maxY = useMemo(() => {
    let m = 0;
    curve.forEach((p) => {
      if (p.y > m) m = p.y;
    });
    return Math.max(m, 0.05);
  }, [curve]);

  const pathD = useMemo(
    () => buildDistributionPath(curve, maxY, SINGLE_CHART_LAYOUT),
    [curve, maxY]
  );

  const areaD = useMemo(
    () => buildDistributionArea(pathD, SINGLE_CHART_LAYOUT),
    [pathD]
  );

  const zeroX = getDistributionX(0, SINGLE_CHART_LAYOUT);
  const meanX = getDistributionX(Math.max(-10, Math.min(10, mean)), SINGLE_CHART_LAYOUT);

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[420px] h-auto select-none">
        <line
          x1={pad.left}
          y1={pad.top + plotH}
          x2={width - pad.right}
          y2={pad.top + plotH}
          stroke="#253041"
          strokeWidth="1"
        />
        <line
          x1={zeroX}
          y1={pad.top}
          x2={zeroX}
          y2={pad.top + plotH}
          stroke="#253041"
          strokeDasharray="2 2"
          strokeWidth="1"
        />
        <text x={zeroX} y={height - 6} fill="#8b97a8" fontSize="9" textAnchor="middle" fontFamily="monospace">
          0
        </text>
        <text x={pad.left} y={height - 6} fill="#8b97a8" fontSize="9" textAnchor="middle" fontFamily="monospace">
          -10
        </text>
        <text x={width - pad.right} y={height - 6} fill="#8b97a8" fontSize="9" textAnchor="middle" fontFamily="monospace">
          +10
        </text>

        <path d={areaD} fill={color} fillOpacity="0.14" />
        <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />

        <line
          x1={meanX}
          y1={pad.top}
          x2={meanX}
          y2={pad.top + plotH}
          stroke={color}
          strokeDasharray="1 2"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
};

interface DualDistributionSvgChartProps {
  curve1: { x: number; y: number }[];
  curve2: { x: number; y: number }[];
  color1: string;
  color2: string;
}

const DualDistributionSvgChart: React.FC<DualDistributionSvgChartProps> = ({
  curve1,
  curve2,
  color1,
  color2,
}) => {
  const { width, height, pad, plotH } = DUAL_CHART_LAYOUT;

  const maxY = useMemo(() => {
    let m = 0;
    curve1.forEach((p) => {
      if (p.y > m) m = p.y;
    });
    curve2.forEach((p) => {
      if (p.y > m) m = p.y;
    });
    return Math.max(m, 0.05);
  }, [curve1, curve2]);

  const pathD1 = useMemo(
    () => buildDistributionPath(curve1, maxY, DUAL_CHART_LAYOUT),
    [curve1, maxY]
  );

  const areaD1 = useMemo(
    () => buildDistributionArea(pathD1, DUAL_CHART_LAYOUT),
    [pathD1]
  );

  const pathD2 = useMemo(
    () => buildDistributionPath(curve2, maxY, DUAL_CHART_LAYOUT),
    [curve2, maxY]
  );

  const areaD2 = useMemo(
    () => buildDistributionArea(pathD2, DUAL_CHART_LAYOUT),
    [pathD2]
  );

  const zeroX = getDistributionX(0, DUAL_CHART_LAYOUT);

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[420px] h-auto select-none">
        <line
          x1={pad.left}
          y1={pad.top + plotH}
          x2={width - pad.right}
          y2={pad.top + plotH}
          stroke="#253041"
          strokeWidth="1"
        />
        <line
          x1={zeroX}
          y1={pad.top}
          x2={zeroX}
          y2={pad.top + plotH}
          stroke="#253041"
          strokeDasharray="2 2"
          strokeWidth="1"
        />
        <text x={zeroX} y={height - 5} fill="#8b97a8" fontSize="8" textAnchor="middle" fontFamily="monospace">
          0
        </text>

        <path d={areaD1} fill={color1} fillOpacity="0.12" />
        <path d={pathD1} fill="none" stroke={color1} strokeWidth="1.6" strokeLinecap="round" />

        <path d={areaD2} fill={color2} fillOpacity="0.12" />
        <path d={pathD2} fill="none" stroke={color2} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </div>
  );
};

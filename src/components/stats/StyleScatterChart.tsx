'use client';

import React, { useState, useMemo, useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { RoundStatsRow } from '@/lib/mahjong/statsCalc';
import { calculateStyleRadar, StyleRadarResult } from '@/lib/mahjong/styleRadar';

interface StyleScatterChartProps {
  roundStats: RoundStatsRow[];
}

type ChartType = 'riichi_furo' | 'agari_houju' | 'radar';

export function StyleScatterChart({ roundStats }: StyleScatterChartProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [chartType, setChartType] = useState<ChartType>('riichi_furo');
  const [minKyoku, setMinKyoku] = useState<'all' | '100' | '500' | '1000'>('all');
  const [selectedPlayerName, setSelectedPlayerName] = useState<string | null>(null);

  const chipsContainerRef = useRef<HTMLDivElement>(null);

  // 局数フィルター適用
  const filteredPlayers = useMemo(() => {
    if (minKyoku === 'all') return roundStats;
    const min = parseInt(minKyoku, 10);
    return roundStats.filter((p) => p.kyokuCount >= min);
  }, [roundStats, minKyoku]);

  // 選択プレイヤー（未選択またはフィルターで除外された場合は先頭）
  const activePlayer = useMemo(() => {
    if (filteredPlayers.length === 0) return null;
    const found = filteredPlayers.find((p) => p.name === selectedPlayerName);
    return found || filteredPlayers[0];
  }, [filteredPlayers, selectedPlayerName]);

  // 6軸レーダー算出
  const radarResult: StyleRadarResult | null = useMemo(() => {
    if (chartType !== 'radar' || filteredPlayers.length === 0) return null;
    return calculateStyleRadar(filteredPlayers);
  }, [chartType, filteredPlayers]);

  // 各種平均値
  const averages = useMemo(() => {
    if (filteredPlayers.length === 0) {
      return { avgRiichi: 0, avgFuro: 0, avgAgariRate: 0, avgHoujuRate: 0 };
    }
    const n = filteredPlayers.length;
    const rSum = filteredPlayers.reduce((acc, p) => acc + p.riichiRate, 0);
    const fSum = filteredPlayers.reduce((acc, p) => acc + p.furoRate, 0);
    const aSum = filteredPlayers.reduce((acc, p) => acc + p.agariRate, 0);
    const hSum = filteredPlayers.reduce((acc, p) => acc + p.houjuRate, 0);
    return {
      avgRiichi: Math.round((rSum / n) * 10) / 10,
      avgFuro: Math.round((fSum / n) * 10) / 10,
      avgAgariRate: Math.round((aSum / n) * 10) / 10,
      avgHoujuRate: Math.round((hSum / n) * 10) / 10,
    };
  }, [filteredPlayers]);

  // 散布図SVG座標マッピング設定 (viewBox: 0 0 480 410)
  const chartConfig = useMemo(() => {
    if (chartType === 'agari_houju') {
      const minX = 6;
      const maxX = 20;
      const minY = 12;
      const maxY = 32;
      const mapX = (houju: number) => 46 + ((houju - minX) / (maxX - minX)) * 400;
      const mapY = (agari: number) => 360 - ((agari - minY) / (maxY - minY)) * 330;
      const avgX = Math.max(46, Math.min(446, mapX(averages.avgHoujuRate)));
      const avgY = Math.max(30, Math.min(360, mapY(averages.avgAgariRate)));
      return {
        mapX,
        mapY,
        avgX,
        avgY,
        xTitle: '放銃率 (%)',
        yTitle: '和了率 (%)',
        xMinLabel: '6%',
        xAvgLabel: `${averages.avgHoujuRate}%`,
        xMaxLabel: '20%',
        yMinLabel: '12%',
        yAvgLabel: `${averages.avgAgariRate}%`,
        yMaxLabel: '32%',
        qTopLeft: '高和了・低放銃',
        qTopRight: '高和了・高放銃',
        qBottomLeft: '低和了・低放銃',
        qBottomRight: '低和了・高放銃',
      };
    }

    // riichi_furo
    const minX = 10;
    const maxX = 45;
    const minY = 5;
    const maxY = 38;
    const mapX = (furo: number) => 46 + ((furo - minX) / (maxX - minX)) * 400;
    const mapY = (riichi: number) => 360 - ((riichi - minY) / (maxY - minY)) * 330;
    const avgX = Math.max(46, Math.min(446, mapX(averages.avgFuro)));
    const avgY = Math.max(30, Math.min(360, mapY(averages.avgRiichi)));
    return {
      mapX,
      mapY,
      avgX,
      avgY,
      xTitle: '副露率 (%)',
      yTitle: '立直率 (%)',
      xMinLabel: '10%',
      xAvgLabel: `${averages.avgFuro}%`,
      xMaxLabel: '45%',
      yMinLabel: '5%',
      yAvgLabel: `${averages.avgRiichi}%`,
      yMaxLabel: '38%',
      qTopLeft: '面前立直主体',
      qTopRight: '立直・副露併用',
      qBottomLeft: 'ダマ・守備主体',
      qBottomRight: '副露主体',
    };
  }, [chartType, averages]);

  // 各プロット点の座標・衝突回避・ラベル位置計算
  const placedPoints = useMemo(() => {
    if (chartType === 'radar') return [];

    const list = filteredPlayers.map((p) => {
      const rawX = chartType === 'agari_houju' ? p.houjuRate : p.furoRate;
      const rawY = chartType === 'agari_houju' ? p.agariRate : p.riichiRate;
      const rawCx = chartConfig.mapX(rawX);
      const rawCy = chartConfig.mapY(rawY);
      const cx = Math.max(52, Math.min(440, rawCx));
      const cy = Math.max(38, Math.min(352, rawCy));

      let anchor: 'middle' | 'start' | 'end' = 'middle';
      let labelDx = 0;
      if (cx > 415) {
        anchor = 'end';
        labelDx = -6;
      } else if (cx < 78) {
        anchor = 'start';
        labelDx = 6;
      }

      const labelDy = cy < 50 ? 15 : -10;

      return {
        ...p,
        cx,
        cy,
        labelDx,
        labelDy,
        anchor,
      };
    });

    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const dx = list[i].cx - list[j].cx;
        const dy = list[i].cy - list[j].cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 26) {
          if (list[i].cy <= list[j].cy) {
            list[i].labelDy = -10;
            list[j].labelDy = 15;
          } else {
            list[i].labelDy = 15;
            list[j].labelDy = -10;
          }
        }
      }
    }

    return list;
  }, [chartType, filteredPlayers, chartConfig]);

  // 選択プレイヤーのレーダープロファイル
  const activeRadarProfile = useMemo(() => {
    if (!radarResult || !activePlayer) return null;
    return radarResult.players.find((p) => p.name === activePlayer.name) || radarResult.players[0];
  }, [radarResult, activePlayer]);

  // タイプ分類（客観的な指標傾向ラベル）
  const getPlayerTypeTitle = (player: RoundStatsRow) => {
    if (chartType === 'agari_houju') {
      const isHighAgari = player.agariRate >= averages.avgAgariRate;
      const isLowHouju = player.houjuRate < averages.avgHoujuRate;
      if (isHighAgari && isLowHouju) return '高和了・低放銃型';
      if (isHighAgari && !isLowHouju) return '高和了・高放銃型';
      if (!isHighAgari && isLowHouju) return '低和了・低放銃型';
      return '低和了・高放銃型';
    }

    if (chartType === 'radar') {
      if (!activeRadarProfile || !radarResult) return '6軸プロファイル';
      const diffs = activeRadarProfile.scores.map((s, idx) => ({
        label: radarResult.axes[idx].label,
        diff: s - radarResult.baseline,
      }));
      const strengths = diffs
        .filter((d) => d.diff >= 6)
        .sort((a, b) => b.diff - a.diff)
        .slice(0, 2)
        .map((d) => d.label);
      if (strengths.length > 0) {
        return `${strengths.join('・')} 優位`;
      }
      return '平均バランス型';
    }

    if (player.riichiRate >= averages.avgRiichi && player.furoRate < averages.avgFuro) {
      return '面前立直主体';
    }
    if (player.riichiRate >= averages.avgRiichi && player.furoRate >= averages.avgFuro) {
      return '立直・副露併用';
    }
    if (player.riichiRate < averages.avgRiichi && player.furoRate >= averages.avgFuro) {
      return '副露主体';
    }
    return 'ダマ・守備主体';
  };

  const activeTypeTitle = activePlayer ? getPlayerTypeTitle(activePlayer) : '';

  const getPlayerTypeDescription = (player: RoundStatsRow) => {
    if (chartType === 'agari_houju') {
      const isHighAgari = player.agariRate >= averages.avgAgariRate;
      const isLowHouju = player.houjuRate < averages.avgHoujuRate;
      if (isHighAgari && isLowHouju) return '和了率が母集団平均以上、放銃率が平均未満。';
      if (isHighAgari && !isLowHouju) return '和了率・放銃率ともに平均以上で手数・失点が大きめ。';
      if (!isHighAgari && isLowHouju) return '和了率・放銃率ともに平均未満で守備寄りの推移。';
      return '和了率が平均未満、放銃率が平均以上。';
    }

    if (chartType === 'radar') {
      return '破線（55）が選択母集団の平均。各軸は標準偏差ベースで正規化（守備のみ放銃率を反転）。';
    }

    if (player.riichiRate >= averages.avgRiichi && player.furoRate < averages.avgFuro) {
      return '立直率が平均以上、副露率が平均未満の面前志向。';
    }
    if (player.riichiRate >= averages.avgRiichi && player.furoRate >= averages.avgFuro) {
      return '立直率・副露率ともに平均以上で仕掛け・リーチとも積極的。';
    }
    if (player.riichiRate < averages.avgRiichi && player.furoRate >= averages.avgFuro) {
      return '副露率が平均以上、立直率が平均未満の仕掛け中心。';
    }
    return '立直率・副露率ともに平均未満で静観傾向。';
  };

  const activeTypeDescription = activePlayer ? getPlayerTypeDescription(activePlayer) : '';

  // 打点の動的閾値（母集団の3分位）
  const { highThreshold, lowThreshold } = useMemo(() => {
    if (filteredPlayers.length < 3) {
      return { highThreshold: 7200, lowThreshold: 6500 };
    }
    const scores = filteredPlayers
      .map((p) => p.avgAgari)
      .filter((s) => s > 0)
      .sort((a, b) => b - a);

    if (scores.length < 3) {
      return { highThreshold: 7200, lowThreshold: 6500 };
    }

    const n = scores.length;
    const highIdx = Math.floor(n / 3);
    const lowIdx = Math.floor((n * 2) / 3);

    let high = Math.round(scores[highIdx] / 100) * 100;
    let low = Math.round(scores[lowIdx] / 100) * 100;

    if (high <= low) {
      high = low + 100;
    }

    return { highThreshold: high, lowThreshold: low };
  }, [filteredPlayers]);

  const getAgariColor = (avgAgari: number) => {
    if (avgAgari >= highThreshold) return '#e56b73';
    if (avgAgari >= lowThreshold) return '#d4a843';
    return '#4fd1a5';
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY !== 0 && chipsContainerRef.current) {
      e.currentTarget.scrollLeft += e.deltaY;
    }
  };

  const handleScrollLeft = () => {
    if (chipsContainerRef.current) {
      chipsContainerRef.current.scrollLeft -= 160;
    }
  };

  const handleScrollRight = () => {
    if (chipsContainerRef.current) {
      chipsContainerRef.current.scrollLeft += 160;
    }
  };

  const sortedRenderPoints = useMemo(() => {
    return [...placedPoints].sort((a, b) => {
      const aSel = activePlayer?.name === a.name ? 1 : 0;
      const bSel = activePlayer?.name === b.name ? 1 : 0;
      return aSel - bSel;
    });
  }, [placedPoints, activePlayer]);

  // レーダーチャートSVG計算
  const radarGeometry = useMemo(() => {
    if (!radarResult || !activeRadarProfile) return null;
    const cx = 160;
    const cy = 122;
    const rMax = 82;
    const toPoint = (axisIdx: number, scoreVal: number) => {
      const angle = -Math.PI / 2 + (axisIdx * 2 * Math.PI) / 6;
      const r = (scoreVal / 100) * rMax;
      return {
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
      };
    };
    const buildPoly = (vals: number[]) =>
      vals
        .map((v, i) => {
          const pt = toPoint(i, v);
          return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
        })
        .join(' ');

    const gridPolys = [33, 66, 100].map((lv) => buildPoly([lv, lv, lv, lv, lv, lv]));
    const baselinePoly = buildPoly(Array(6).fill(radarResult.baseline));
    const playerPoly = buildPoly(activeRadarProfile.scores);
    const playerVertices = activeRadarProfile.scores.map((v, i) => toPoint(i, v));
    const axisLines = radarResult.axes.map((_, i) => toPoint(i, 100));
    const axisLabels = radarResult.axes.map((ax, i) => {
      const pt = toPoint(i, 120);
      let anchor: 'middle' | 'start' | 'end' = 'middle';
      if (i === 1 || i === 2) anchor = 'start';
      if (i === 4 || i === 5) anchor = 'end';
      const dy = i === 0 ? -2 : i === 3 ? 10 : 4;
      return {
        label: ax.label,
        x: pt.x,
        y: pt.y + dy,
        anchor,
      };
    });

    return {
      cx,
      cy,
      gridPolys,
      baselinePoly,
      playerPoly,
      playerVertices,
      axisLines,
      axisLabels,
    };
  }, [radarResult, activeRadarProfile]);

  return (
    <section className="rounded-md bg-slate-surface border border-slate-border overflow-hidden">
      {/* アコーディオンヘッダー */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-3 flex items-center justify-between text-left hover:bg-slate-elevated transition-colors cursor-pointer"
      >
        <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          雀風スタイル分析
        </h2>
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

      {isOpen && (
        <div className="border-t border-slate-border p-3.5 flex flex-col gap-3">
          {/* 上部コントロールバー */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-border-subtle">
            {/* グラフ種類タブ */}
            <div className="flex border-b border-slate-border-subtle self-start">
              {(
                [
                  { id: 'riichi_furo', label: '立直 × 副露' },
                  { id: 'agari_houju', label: '和了 × 放銃' },
                  { id: 'radar', label: '6軸レーダー' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartType(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                    chartType === tab.id
                      ? 'border-stats-accent text-stats-text'
                      : 'border-transparent text-stats-muted hover:text-stats-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 局数フィルター */}
            <div className="flex items-center gap-1.5 self-end sm:self-auto">
              <span className="text-[11px] text-stats-muted font-medium">局数:</span>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'all', label: '全員' },
                    { id: '100', label: '100+' },
                    { id: '500', label: '500+' },
                    { id: '1000', label: '1000+' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMinKyoku(item.id)}
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold border tabular-nums transition-colors cursor-pointer ${
                      minKyoku === item.id
                        ? 'bg-slate-elevated border-stats-accent text-stats-accent'
                        : 'bg-slate-bg border-slate-border text-stats-muted hover:text-stats-text'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredPlayers.length === 0 ? (
            <div className="py-10 text-center text-xs text-stats-muted">
              該当する局データがありません
            </div>
          ) : (
            <>
              {chartType === 'radar' && radarGeometry && radarResult ? (
                <>
                  {/* 6軸レーダーSVGエリア */}
                  <div className="flex justify-center bg-slate-bg rounded-sm p-2.5 border border-slate-border">
                    <svg
                      viewBox="0 0 320 246"
                      className="w-full max-w-[320px] h-auto select-none overflow-visible"
                    >
                      {radarGeometry.gridPolys.map((pts, idx) => (
                        <polygon
                          key={idx}
                          points={pts}
                          fill="none"
                          stroke="#253041"
                          strokeWidth="1"
                        />
                      ))}
                      {radarGeometry.axisLines.map((pt, idx) => (
                        <line
                          key={idx}
                          x1={radarGeometry.cx}
                          y1={radarGeometry.cy}
                          x2={pt.x}
                          y2={pt.y}
                          stroke="#1d2633"
                          strokeWidth="1"
                        />
                      ))}
                      {/* 母集団平均（55） */}
                      <polygon
                        points={radarGeometry.baselinePoly}
                        fill="none"
                        stroke="#8b97a8"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                      {/* 選択プレイヤー */}
                      <polygon
                        points={radarGeometry.playerPoly}
                        fill="#4fd1a5"
                        fillOpacity="0.2"
                        stroke="#4fd1a5"
                        strokeWidth="2"
                      />
                      {radarGeometry.playerVertices.map((pt, idx) => (
                        <circle
                          key={idx}
                          cx={pt.x}
                          cy={pt.y}
                          r="3.2"
                          fill="#4fd1a5"
                          stroke="#0d1117"
                          strokeWidth="1.2"
                        />
                      ))}
                      {radarGeometry.axisLabels.map((lbl, idx) => (
                        <text
                          key={idx}
                          x={lbl.x}
                          y={lbl.y}
                          textAnchor={lbl.anchor}
                          fontSize="12"
                          fontWeight="600"
                          fill="#eef2f6"
                        >
                          {lbl.label}
                        </text>
                      ))}
                    </svg>
                  </div>

                  {/* レーダー凡例 */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-stats-muted px-0.5 pb-2 border-b border-slate-border-subtle">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 border-t-2 border-stats-plus inline-block" />
                        <span>選択選手</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 border-t border-dashed border-stats-muted inline-block" />
                        <span>母集団平均</span>
                      </span>
                      <span className="text-[11px]">守備: 放銃率の低さ</span>
                    </div>
                    <span className="tabular-nums">
                      対象: <span className="text-stats-text font-semibold">{filteredPlayers.length}</span>名
                    </span>
                  </div>
                </>
              ) : (
                <>
                  {/* 散布図SVGエリア */}
                  <div className="flex justify-center bg-slate-bg rounded-sm p-2.5 border border-slate-border">
                    <svg
                      viewBox="0 0 480 410"
                      className="w-full max-w-[460px] h-auto select-none overflow-visible"
                    >
                      {/* 外枠 */}
                      <rect
                        x="46"
                        y="30"
                        width="400"
                        height="330"
                        fill="#0d1117"
                        stroke="#253041"
                        strokeWidth="1.2"
                      />

                      {/* 十字平均線 */}
                      <line
                        x1="46"
                        y1={chartConfig.avgY}
                        x2="446"
                        y2={chartConfig.avgY}
                        stroke="#d4a843"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />
                      <line
                        x1={chartConfig.avgX}
                        y1="30"
                        x2={chartConfig.avgX}
                        y2="360"
                        stroke="#d4a843"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />

                      {/* 象限ラベル */}
                      <text x="54" y="46" textAnchor="start" fontSize="10" fontWeight="600" fill="#8b97a8" opacity="0.75">
                        {chartConfig.qTopLeft}
                      </text>
                      <text x="438" y="46" textAnchor="end" fontSize="10" fontWeight="600" fill="#8b97a8" opacity="0.75">
                        {chartConfig.qTopRight}
                      </text>
                      <text x="54" y="348" textAnchor="start" fontSize="10" fontWeight="600" fill="#8b97a8" opacity="0.75">
                        {chartConfig.qBottomLeft}
                      </text>
                      <text x="438" y="348" textAnchor="end" fontSize="10" fontWeight="600" fill="#8b97a8" opacity="0.75">
                        {chartConfig.qBottomRight}
                      </text>

                      {/* 軸タイトル */}
                      <text x="46" y="18" textAnchor="start" fontSize="11" fontWeight="600" fill="#8b97a8">
                        {chartConfig.yTitle}
                      </text>
                      <text x="446" y="398" textAnchor="end" fontSize="11" fontWeight="600" fill="#8b97a8">
                        {chartConfig.xTitle}
                      </text>

                      {/* X軸目盛 */}
                      <text x="46" y="376" textAnchor="middle" fontSize="10" fill="#8b97a8" className="font-mono">
                        {chartConfig.xMinLabel}
                      </text>
                      <text x={chartConfig.avgX} y="376" textAnchor="middle" fontSize="10" fill="#d4a843" fontWeight="600" className="font-mono">
                        {chartConfig.xAvgLabel}
                      </text>
                      <text x="446" y="376" textAnchor="middle" fontSize="10" fill="#8b97a8" className="font-mono">
                        {chartConfig.xMaxLabel}
                      </text>

                      {/* Y軸目盛 */}
                      <text x="38" y="363" textAnchor="end" fontSize="10" fill="#8b97a8" className="font-mono">
                        {chartConfig.yMinLabel}
                      </text>
                      <text x="38" y={chartConfig.avgY + 3} textAnchor="end" fontSize="10" fill="#d4a843" fontWeight="600" className="font-mono">
                        {chartConfig.yAvgLabel}
                      </text>
                      <text x="38" y="35" textAnchor="end" fontSize="10" fill="#8b97a8" className="font-mono">
                        {chartConfig.yMaxLabel}
                      </text>

                      {/* プロット点 */}
                      {sortedRenderPoints.map((p) => {
                        const isSel = activePlayer?.name === p.name;
                        const color = getAgariColor(p.avgAgari);
                        const textX = p.cx + p.labelDx;
                        const textY = p.cy + p.labelDy;

                        return (
                          <g
                            key={p.name}
                            onClick={() => setSelectedPlayerName(p.name)}
                            className="cursor-pointer"
                          >
                            {isSel && (
                              <circle
                                cx={p.cx}
                                cy={p.cy}
                                r={9.5}
                                fill="none"
                                stroke="#d4a843"
                                strokeWidth={1.8}
                              />
                            )}
                            <circle
                              cx={p.cx}
                              cy={p.cy}
                              r={isSel ? 5.2 : 4}
                              fill={color}
                              stroke={isSel ? '#eef2f6' : '#0d1117'}
                              strokeWidth={isSel ? 1.8 : 1.2}
                            />
                            <text
                              x={textX}
                              y={textY}
                              textAnchor={p.anchor}
                              fontSize={isSel ? '11' : '9.5'}
                              fontWeight={isSel ? '700' : '600'}
                              fill={isSel ? '#d4a843' : '#eef2f6'}
                              stroke="#0d1117"
                              strokeWidth={3.5}
                              strokeLinejoin="round"
                              style={{ paintOrder: 'stroke fill' }}
                            >
                              {p.name}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* 散布図凡例 */}
                  <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-xs text-stats-muted px-0.5 border-b border-slate-border-subtle pb-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-stats-text font-medium">平均打点:</span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <span className="w-2.5 h-2.5 rounded-full bg-stats-minus inline-block shrink-0" />
                        &ge;{highThreshold.toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <span className="w-2.5 h-2.5 rounded-full bg-stats-accent inline-block shrink-0" />
                        {lowThreshold.toLocaleString()}~
                      </span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <span className="w-2.5 h-2.5 rounded-full bg-stats-plus inline-block shrink-0" />
                        &lt;{lowThreshold.toLocaleString()}
                      </span>
                    </div>
                    <span className="tabular-nums">
                      対象: <span className="text-stats-text font-semibold">{filteredPlayers.length}</span>名
                    </span>
                  </div>
                </>
              )}

              {/* プレイヤー選択チップ一覧 */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={handleScrollLeft}
                  className="hidden sm:flex absolute left-0 z-10 w-6 h-7 bg-slate-elevated/95 hover:bg-slate-border text-stats-text rounded-r items-center justify-center border border-slate-border cursor-pointer"
                  aria-label="左へスクロール"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div
                  ref={chipsContainerRef}
                  onWheel={handleWheel}
                  className="flex gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-none sm:px-2 scroll-smooth"
                >
                  {filteredPlayers.map((p) => {
                    const isSel = activePlayer?.name === p.name;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setSelectedPlayerName(p.name)}
                        className={`px-2.5 py-1 rounded-sm text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-slate-elevated border-stats-accent text-stats-accent'
                            : 'bg-slate-bg border-slate-border text-stats-muted hover:text-stats-text'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleScrollRight}
                  className="hidden sm:flex absolute right-0 z-10 w-6 h-7 bg-slate-elevated/95 hover:bg-slate-border text-stats-text rounded-l items-center justify-center border border-slate-border cursor-pointer"
                  aria-label="右へスクロール"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* 選択プレイヤー詳細エリア */}
              {activePlayer && (
                <div className="p-3 rounded-sm bg-slate-bg border border-slate-border">
                  <div className="mb-2.5 pb-2 border-b border-slate-border-subtle">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-stats-text">
                        {activePlayer.name}
                      </h3>
                      <span className="text-xs tabular-nums text-stats-muted">
                        {activePlayer.kyokuCount}局
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-xs font-semibold text-stats-accent">
                        {activeTypeTitle}
                      </span>
                    </div>

                    <p className="text-xs text-stats-muted mt-1 leading-relaxed">
                      {activeTypeDescription}
                    </p>
                  </div>

                  {chartType === 'radar' && radarResult && activeRadarProfile ? (
                    <div className="grid grid-cols-3 gap-x-3 gap-y-2 text-xs">
                      {radarResult.axes.map((ax, idx) => {
                        const rawVal = activeRadarProfile.rawValues[idx];
                        const valText =
                          ax.unit === '点'
                            ? `${rawVal.toLocaleString()}点`
                            : `${rawVal.toFixed(1)}%`;
                        const meanText =
                          ax.unit === '点'
                            ? `${ax.mean.toLocaleString()}点`
                            : `${ax.mean.toFixed(1)}%`;
                        return (
                          <div
                            key={ax.key}
                            className="py-1.5 border-b border-slate-border-subtle flex flex-col"
                          >
                            <span className="text-[11px] text-stats-muted">{ax.label}</span>
                            <span className="text-sm font-semibold tabular-nums text-stats-text">
                              {valText}
                            </span>
                            <span className="text-[10px] text-stats-muted tabular-nums">
                              平均 {meanText}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : chartType === 'agari_houju' ? (
                    <div className="grid grid-cols-3 gap-x-3 gap-y-2 text-xs">
                      <div className="py-1 border-b border-slate-border-subtle">
                        <span className="text-[11px] text-stats-muted block">和了率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.agariRate}%
                        </span>
                      </div>
                      <div className="py-1 border-b border-slate-border-subtle">
                        <span className="text-[11px] text-stats-muted block">放銃率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.houjuRate}%
                        </span>
                      </div>
                      <div className="py-1 border-b border-slate-border-subtle">
                        <span className="text-[11px] text-stats-muted block">和銃差</span>
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            activePlayer.agariHoujuDiff >= 0
                              ? 'text-stats-plus'
                              : 'text-stats-minus'
                          }`}
                        >
                          {activePlayer.agariHoujuDiff >= 0 ? '+' : ''}
                          {activePlayer.agariHoujuDiff}%
                        </span>
                      </div>
                      <div className="py-1">
                        <span className="text-[11px] text-stats-muted block">平均和了打点</span>
                        <span
                          className="text-sm font-semibold tabular-nums"
                          style={{ color: getAgariColor(activePlayer.avgAgari) }}
                        >
                          {activePlayer.avgAgari.toLocaleString()}点
                        </span>
                      </div>
                      <div className="py-1">
                        <span className="text-[11px] text-stats-muted block">平均放銃打点</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-muted">
                          {activePlayer.avgHouju.toLocaleString()}点
                        </span>
                      </div>
                      <div className="py-1">
                        <span className="text-[11px] text-stats-muted block">ツモ率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.tsumoRate}%
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-x-3 gap-y-2 text-xs">
                      <div className="py-1 border-b border-slate-border-subtle">
                        <span className="text-[11px] text-stats-muted block">立直率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.riichiRate}%
                        </span>
                      </div>
                      <div className="py-1 border-b border-slate-border-subtle">
                        <span className="text-[11px] text-stats-muted block">副露率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.furoRate}%
                        </span>
                      </div>
                      <div className="py-1 border-b border-slate-border-subtle">
                        <span className="text-[11px] text-stats-muted block">平均和了打点</span>
                        <span
                          className="text-sm font-semibold tabular-nums"
                          style={{ color: getAgariColor(activePlayer.avgAgari) }}
                        >
                          {activePlayer.avgAgari.toLocaleString()}点
                        </span>
                      </div>
                      <div className="py-1">
                        <span className="text-[11px] text-stats-muted block">ダマ和了率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.damaAgariRate}%
                        </span>
                      </div>
                      <div className="py-1">
                        <span className="text-[11px] text-stats-muted block">和了率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.agariRate}%
                        </span>
                      </div>
                      <div className="py-1">
                        <span className="text-[11px] text-stats-muted block">放銃率</span>
                        <span className="text-sm font-semibold tabular-nums text-stats-text">
                          {activePlayer.houjuRate}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

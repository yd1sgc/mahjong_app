/**
 * 最終確認 ＆ コミットステップ (Step 2: ロン・ツモ・ダブロン対応)
 */

'use client';

import React from 'react';
import { WinType, MultiWinnerDraft } from '@/types/mahjong';
import { calculateScore } from '@/lib/mahjong/calc';

interface ConfirmStepProps {
  winner: string | null;
  loser: string | null;
  winType: WinType;
  baseScore: number;
  honba: number;
  riichiSticks: number;
  honbaPt: number;
  riichiPt: number;
  totalReceive: number;
  multiWinners: MultiWinnerDraft[];
  closestWinner: string;
  submitting: boolean;
  onCommit: () => void;
  onBack: () => void;
  players?: string[];
  currentDealer?: string;
  han?: number;
  fu?: number;
}

function formatHanFu(han: number, fu: number): string {
  if (han >= 13) {
    const mult = Math.floor(han / 13);
    return mult > 1 ? `${mult}倍役満` : '役満';
  }
  return `${han}翻${fu}符`;
}

export const ConfirmStep: React.FC<ConfirmStepProps> = ({
  winner,
  loser,
  winType,
  baseScore,
  honba,
  riichiSticks,
  honbaPt,
  riichiPt,
  totalReceive,
  multiWinners,
  closestWinner,
  submitting,
  onCommit,
  onBack,
  players = [],
  currentDealer,
  han = 1,
  fu = 30,
}) => {
  const isMulti = winType === 'multi_ron';
  const isTsumo = winType === 'tsumo';
  const isWinnerDealer = winner === currentDealer;

  // ツモ計算（親/子の支払額）
  const scoreCalc = calculateScore(han, fu, isWinnerDealer, isTsumo);
  const honbaPerPlayer = honba > 0 ? Math.floor(honbaPt / 3) : 0;

  // ダブロン時の放銃者総支払額
  const multiTotalPayment = isMulti
    ? multiWinners.reduce((sum, w) => sum + w.score + honbaPt, 0)
    : 0;

  const tsumoPayers = isTsumo ? players.filter((p) => p !== winner) : [];
  const hanFuLabel = formatHanFu(han, fu);

  return (
    <div className="flex flex-col gap-2.5">
      {/* ─── CASE 1: 通常ロン和了 ─── */}
      {winType === 'ron' && (
        <div className="flex flex-col gap-2.5">
          {/* 主情報カード: 放銃者の実支払額に集中 */}
          <div className="bg-[#1f1f1f] border border-[#4a4a4a] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#333333]">
              <span className="text-base font-black text-[#e5e5e5] truncate">{loser}</span>
              <svg
                className="w-5 h-3.5 text-[#8a8a8a] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-base font-black text-white">{winner}</span>
                <span
                  className={`text-[11px] font-black px-1.5 py-0.5 rounded leading-none ${
                    isWinnerDealer ? 'bg-rose-600 text-white' : 'bg-[#262626] text-[#a3a3a3]'
                  }`}
                >
                  {isWinnerDealer ? '親' : '子'}
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#262626] border border-[#3d3d3d] text-[#d4d4d4] leading-none">
                  ロン
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1 py-1">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black font-mono text-white tabular-nums tracking-tight leading-none">
                  {(baseScore + honbaPt).toLocaleString()}
                </span>
                <span className="text-sm font-bold text-[#a3a3a3]">点</span>
              </div>
              <span className="text-xs font-mono text-[#8a8a8a] pt-1">
                {hanFuLabel} {baseScore.toLocaleString()}
                {honba > 0 ? ` ＋ ${honba}本場 ${honbaPt.toLocaleString()}` : ''}
              </span>
            </div>
          </div>

          {/* 副情報バー: 供託あり時のみ控えめに表示 */}
          {riichiSticks > 0 && (
            <div className="bg-[#0d0d0d] border border-[#262626] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#8a8a8a] font-medium truncate">
                供託{riichiSticks}本 (+{riichiPt.toLocaleString()}) 込
              </span>
              <span className="text-sm font-bold text-[#cccccc] font-mono tabular-nums shrink-0">
                {totalReceive.toLocaleString()}点
              </span>
            </div>
          )}
        </div>
      )}

      {/* ─── CASE 2: ツモ和了 ─── */}
      {winType === 'tsumo' && (
        <div className="flex flex-col gap-2.5">
          {/* 上部メタ行 */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base font-black text-white truncate">{winner}</span>
              <span
                className={`text-[11px] font-black px-1.5 py-0.5 rounded leading-none ${
                  isWinnerDealer ? 'bg-rose-600 text-white' : 'bg-[#262626] text-[#a3a3a3]'
                }`}
              >
                {isWinnerDealer ? '親' : '子'}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#262626] border border-[#3d3d3d] text-[#d4d4d4] leading-none">
                ツモ
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-[#a3a3a3] shrink-0">
              {hanFuLabel}
            </span>
          </div>

          {/* 主情報カード: 各自の実支払額3行に集中 */}
          <div className="bg-[#1f1f1f] border border-[#4a4a4a] rounded-xl p-3.5 flex flex-col gap-1">
            {honba > 0 && (
              <div className="text-xs font-bold text-[#a3a3a3] pb-1.5 border-b border-[#333333]">
                {honba}本場 (+{honbaPerPlayer.toLocaleString()}) 込
              </div>
            )}

            {tsumoPayers.map((p, idx) => {
              const isPDealer = p === currentDealer;
              const basePay = isPDealer ? scoreCalc.dealerPay : scoreCalc.nonDealerPay;
              const totalPay = basePay + honbaPerPlayer;
              const borderCls = idx < tsumoPayers.length - 1 ? 'border-b border-[#303030]' : '';

              return (
                <div key={p} className={`flex items-center justify-between py-1.5 ${borderCls}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base font-black text-white truncate">{p}</span>
                    <span
                      className={`text-[11px] font-black px-1.5 py-0.5 rounded leading-none ${
                        isPDealer ? 'bg-rose-600 text-white' : 'bg-[#262626] text-[#a3a3a3]'
                      }`}
                    >
                      {isPDealer ? '親' : '子'}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1 shrink-0">
                    <span className="text-3xl font-black font-mono text-white tabular-nums leading-none">
                      {totalPay.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-[#8a8a8a]">点</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 副情報バー: 受取合計は控えめに表示 */}
          <div className="bg-[#0d0d0d] border border-[#262626] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8a8a8a] font-medium truncate">
              {riichiSticks > 0
                ? `合計（供託${riichiSticks}本 +${riichiPt.toLocaleString()}）`
                : '合計'}
            </span>
            <span className="text-sm font-bold text-[#cccccc] font-mono tabular-nums shrink-0">
              {totalReceive.toLocaleString()}点
            </span>
          </div>
        </div>
      )}

      {/* ─── CASE 3: ダブロン ─── */}
      {isMulti && (
        <div className="flex flex-col gap-2.5">
          {/* 主情報カード: 放銃者の総支払額に集中 */}
          <div className="bg-[#1f1f1f] border border-[#4a4a4a] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#333333]">
              <span className="text-base font-black text-[#e5e5e5] truncate">{loser}</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#262626] border border-[#3d3d3d] text-[#d4d4d4] leading-none shrink-0">
                ダブロン
              </span>
            </div>
            <div className="flex flex-col items-center gap-1 py-1">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black font-mono text-white tabular-nums tracking-tight leading-none">
                  {multiTotalPayment.toLocaleString()}
                </span>
                <span className="text-sm font-bold text-[#a3a3a3]">点</span>
              </div>
              {honba > 0 && (
                <span className="text-xs font-mono text-[#8a8a8a] pt-1">
                  {honba}本場 +{honbaPt.toLocaleString()}×{multiWinners.length} 込
                </span>
              )}
            </div>
          </div>

          {/* 副情報カード: 各和了者の受取内訳 */}
          {multiWinners.map((w) => {
            const isClosest = w.winner === closestWinner;
            const myKyotaku = isClosest ? riichiPt : 0;
            const myTotal = w.score + honbaPt + myKyotaku;
            const isWD = w.winner === currentDealer;

            return (
              <div
                key={w.winner}
                className="bg-[#0d0d0d] border border-[#262626] rounded-xl px-3.5 py-2.5 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm font-black text-white truncate">{w.winner}</span>
                    <span
                      className={`text-[11px] font-black px-1.5 py-0.5 rounded leading-none ${
                        isWD ? 'bg-rose-600 text-white' : 'bg-[#262626] text-[#a3a3a3]'
                      }`}
                    >
                      {isWD ? '親' : '子'}
                    </span>
                    {isClosest && riichiSticks > 0 && (
                      <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#262626] text-[#cccccc] border border-[#3d3d3d] leading-none shrink-0">
                        上家取り
                      </span>
                    )}
                  </div>
                  <span className="text-base font-bold font-mono text-[#cccccc] tabular-nums shrink-0">
                    {myTotal.toLocaleString()}点
                  </span>
                </div>
                <div className="text-xs font-mono text-[#8a8a8a]">
                  素点 {w.score.toLocaleString()}
                  {honba > 0 ? ` ＋ 本場 ${honbaPt.toLocaleString()}` : ''}
                  {isClosest && riichiPt > 0 ? ` ＋ 供託 ${riichiPt.toLocaleString()}` : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── 操作ボタン（次局へ確定: 赤色化） ─── */}
      <div className="flex flex-col gap-2 pt-2">
        <button
          type="button"
          disabled={submitting}
          onClick={onCommit}
          className="w-full h-[52px] rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.99] disabled:opacity-40 text-white font-black text-base shadow-md transition-all flex items-center justify-center cursor-pointer"
        >
          {submitting ? '記録中...' : '和了を確定して次局へ →'}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="w-full h-10 rounded-xl bg-[#1a1a1a] hover:bg-[#262626] border border-[#333333] text-[#a3a3a3] hover:text-white font-bold text-sm transition-colors flex items-center justify-center cursor-pointer"
        >
          ← 点数選択に戻る
        </button>
      </div>
    </div>
  );
};

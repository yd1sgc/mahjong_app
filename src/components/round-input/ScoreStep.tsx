/**
 * 点数選択ステップ (Step 2: 3x4完全スクロールレスグリッド ＋ 倍満〜/その他ポップアップ)
 * 単一和了およびダブロン（複数和了者）の双方に対応
 */

'use client';

import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { WinType, MultiWinnerDraft } from '@/types/mahjong';
import { calculateScore } from '@/lib/mahjong/calc';
import {
  KO_RON_PRESETS_3X4,
  OYA_RON_PRESETS_3X4,
  KO_TSUMO_PRESETS_3X4,
  OYA_TSUMO_PRESETS_3X4,
  HIGH_SCORE_PRESETS,
  ScorePresetItem,
  HAN_OPTIONS,
  FU_OPTIONS,
} from '@/lib/mahjong/presets';
import { YakumanSelectModal } from './YakumanSelectModal';

const HAN_BUTTON_STYLE: Record<number, { card: string; sub: string }> = {
  1: { card: 'bg-[#111111] hover:bg-[#1c1c1c] border-[#262626]', sub: 'text-[#8a8a8a]' },
  2: { card: 'bg-[#151515] hover:bg-[#202020] border-[#333333]', sub: 'text-[#a3a3a3]' },
  3: { card: 'bg-[#1a1a1a] hover:bg-[#252525] border-[#454545]', sub: 'text-[#c4c4c4]' },
  4: { card: 'bg-[#202020] hover:bg-[#2b2b2b] border-[#5c5c5c]', sub: 'text-[#e5e5e5]' },
};

const HIGH_TIER_STYLE: { card: string; sub: string }[] = [
  { card: 'bg-[#161616] hover:bg-[#222222] border-[#333333]', sub: 'text-[#b3b3b3]' },
  { card: 'bg-[#1c1c1c] hover:bg-[#282828] border-[#4a4a4a]', sub: 'text-[#d4d4d4]' },
  { card: 'bg-[#242424] hover:bg-[#303030] border-[#666666]', sub: 'text-white' },
];

function formatSingleNumberLabel(raw: string): string {
  const num = Number(raw);
  return Number.isFinite(num) ? num.toLocaleString() : raw;
}

function renderPresetScore(pointsLabel: string) {
  if (pointsLabel.includes('/')) {
    return (
      <span className="text-[17px] font-black font-mono text-white tracking-tighter leading-none whitespace-nowrap tabular-nums">
        {pointsLabel}
      </span>
    );
  }
  if (pointsLabel.endsWith('オール')) {
    const formatted = formatSingleNumberLabel(pointsLabel.replace('オール', ''));
    return (
      <div className="flex items-baseline justify-center gap-0.5 leading-none whitespace-nowrap">
        <span className="text-[21px] font-black font-mono text-white tracking-tighter tabular-nums">
          {formatted}
        </span>
        <span className="text-[11px] font-bold text-[#a3a3a3]">オール</span>
      </div>
    );
  }
  return (
    <span className="text-[26px] font-black font-mono text-white tracking-tighter leading-none whitespace-nowrap tabular-nums">
      {formatSingleNumberLabel(pointsLabel)}
    </span>
  );
}

function renderHighPresetScore(pointsLabel: string) {
  if (pointsLabel.includes('/')) {
    return (
      <span className="text-[15px] font-black font-mono text-white tracking-tighter leading-none whitespace-nowrap tabular-nums">
        {pointsLabel}
      </span>
    );
  }
  if (pointsLabel.endsWith('オール')) {
    const formatted = formatSingleNumberLabel(pointsLabel.replace('オール', ''));
    return (
      <div className="flex items-baseline justify-center gap-0.5 leading-none whitespace-nowrap">
        <span className="text-[19px] font-black font-mono text-white tracking-tighter tabular-nums">
          {formatted}
        </span>
        <span className="text-[11px] font-bold text-[#a3a3a3]">オール</span>
      </div>
    );
  }
  return (
    <span className="text-[24px] font-black font-mono text-white tracking-tighter leading-none whitespace-nowrap tabular-nums">
      {formatSingleNumberLabel(pointsLabel)}
    </span>
  );
}

function renderWinTypeBadge(winType: WinType) {
  if (winType === 'tsumo') {
    return (
      <span className="text-xs font-black px-2 py-0.5 rounded bg-cyan-600 text-white shrink-0">
        ツモ
      </span>
    );
  }
  if (winType === 'multi_ron') {
    return (
      <span className="text-xs font-black px-2 py-0.5 rounded bg-amber-600 text-white shrink-0">
        ダブロン
      </span>
    );
  }
  return (
    <span className="text-xs font-black px-2 py-0.5 rounded bg-rose-600 text-white shrink-0">
      ロン
    </span>
  );
}

interface ScoreStepProps {
  winner: string | null;
  winType: WinType;
  currentDealer: string;
  multiWinners: MultiWinnerDraft[];
  minHan?: number;
  onSelectSingleScore: (p: { pts: number; han: number; fu: number; yakumanNames?: string[] }) => void;
  onUpdateMultiWinnerScore: (winner: string, pts: number, han: number, fu: number, yakumanNames?: string[]) => void;
  onBack: () => void;
  onNext: () => void;
}

export const ScoreStep: React.FC<ScoreStepProps> = ({
  winner,
  winType,
  currentDealer,
  multiWinners,
  minHan = 1,
  onSelectSingleScore,
  onUpdateMultiWinnerScore,
  onBack,
  onNext,
}) => {
  // ダブロン時のアクティブ和了者インデックス
  const [activeMultiIdx, setActiveMultiIdx] = useState(0);
  // 「倍満〜 / その他」展開モーダル
  const [showHighOrCustomModal, setShowHighOrCustomModal] = useState(false);
  // 役満選択モーダル
  const [showYakumanModal, setShowYakumanModal] = useState(false);
  const [customHan, setCustomHan] = useState(4);
  const [customFu, setCustomFu] = useState(25);

  const isMulti = winType === 'multi_ron';
  const currentTargetWinner = isMulti
    ? multiWinners[activeMultiIdx]?.winner || ''
    : winner || '';

  const isTargetDealer = currentTargetWinner === currentDealer;

  // 3x4プリセットの取得 (11件)
  const presets3x4: ScorePresetItem[] = (() => {
    if (winType === 'tsumo') {
      return isTargetDealer ? OYA_TSUMO_PRESETS_3X4 : KO_TSUMO_PRESETS_3X4;
    }
    return isTargetDealer ? OYA_RON_PRESETS_3X4 : KO_RON_PRESETS_3X4;
  })();

  // 高打点（倍満〜）プリセットの取得
  const highPresets = (() => {
    if (winType === 'tsumo') {
      return isTargetDealer ? HIGH_SCORE_PRESETS.oya_tsumo : HIGH_SCORE_PRESETS.ko_tsumo;
    }
    return isTargetDealer ? HIGH_SCORE_PRESETS.oya_ron : HIGH_SCORE_PRESETS.ko_ron;
  })();

  // プリセット選択時のハンドラ
  const handleSelectPreset = (p: ScorePresetItem) => {
    if (p.han < minHan) return;
    if (isMulti) {
      onUpdateMultiWinnerScore(currentTargetWinner, p.pts, p.han, p.fu);
      // 次の和了者が未設定なら自動的に次の和了者タブへ
      if (activeMultiIdx < multiWinners.length - 1) {
        setActiveMultiIdx((prev) => prev + 1);
      }
    } else {
      onSelectSingleScore(p);
      onNext();
    }
  };

  // 高打点・手動計算適用ハンドラ
  const handleApplyCustom = (pts: number, han: number, fu: number) => {
    if (han < minHan) return;
    // 役満（13翻以上）の場合は役満選択モーダルへ誘導
    if (han >= 13) {
      setShowHighOrCustomModal(false);
      setShowYakumanModal(true);
      return;
    }

    if (isMulti) {
      onUpdateMultiWinnerScore(currentTargetWinner, pts, han, fu);
      setShowHighOrCustomModal(false);
      if (activeMultiIdx < multiWinners.length - 1) {
        setActiveMultiIdx((prev) => prev + 1);
      }
    } else {
      onSelectSingleScore({ pts, han, fu });
      setShowHighOrCustomModal(false);
      onNext();
    }
  };

  // 役満選択モーダル適用ハンドラ
  const handleApplyYakuman = (
    selectedNames: string[],
    pts: number,
    han: number,
    fu: number
  ) => {
    if (isMulti) {
      onUpdateMultiWinnerScore(currentTargetWinner, pts, han, fu, selectedNames);
      setShowYakumanModal(false);
      if (activeMultiIdx < multiWinners.length - 1) {
        setActiveMultiIdx((prev) => prev + 1);
      }
    } else {
      onSelectSingleScore({ pts, han, fu, yakumanNames: selectedNames });
      setShowYakumanModal(false);
      onNext();
    }
  };

  // ダブロン時に全員の点数が設定済みか確認
  const allMultiReady =
    isMulti &&
    multiWinners.length >= 2 &&
    multiWinners.every((w) => w.score > 0);

  const normalPresets = presets3x4.slice(0, 9);
  const manganPreset = presets3x4[9];
  const hanemanPreset = presets3x4[10];
  const availableHanOptions = HAN_OPTIONS.filter((h) => h >= minHan);
  const effectiveCustomHan =
    customHan < minHan ? (availableHanOptions[0] ?? minHan) : customHan;

  return (
    <div className="flex flex-col gap-3">
      {/* ─── ヘッダー（和了者を最大強調・種別バッジ明示） ─── */}
      <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl font-black text-white tracking-tight truncate">
            {currentTargetWinner}
          </span>
          {isTargetDealer ? (
            <span className="text-xs font-black px-2 py-0.5 rounded bg-rose-600 text-white shadow-sm shrink-0">
              親
            </span>
          ) : (
            <span className="text-xs font-black px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700 shrink-0">
              子
            </span>
          )}
          {renderWinTypeBadge(winType)}
        </div>
        <button
          type="button"
          onClick={onBack}
          className="text-xs px-3 py-1.5 rounded-lg bg-neutral-850 hover:bg-neutral-800 text-neutral-200 hover:text-white border border-neutral-750 font-bold flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
        >
          ← 戻る
        </button>
      </div>

      {/* ─── ダブロン時の和了者切替タブ ─── */}
      {isMulti && (
        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-2 gap-1.5">
            {multiWinners.map((mw, idx) => {
              const isSelected = idx === activeMultiIdx;
              const isOya = mw.winner === currentDealer;
              return (
                <button
                  key={mw.winner}
                  type="button"
                  onClick={() => setActiveMultiIdx(idx)}
                  className={`h-11 rounded-xl font-black text-xs px-2.5 flex items-center justify-between border transition-all ${
                    isSelected
                      ? 'bg-white border-white text-black shadow-md'
                      : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="truncate">{mw.winner}</span>
                    {isOya && (
                      <span
                        className={`text-[10px] font-black px-1.5 py-0.2 rounded shrink-0 ${
                          isSelected
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-600/30 text-rose-300'
                        }`}
                      >
                        親
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs shrink-0 ml-1">
                    {mw.score > 0 ? `${mw.score.toLocaleString()}点` : '未選択'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── 翻数縛り発動中メッセージ ─── */}
      {minHan >= 2 && (
        <div className="px-3 py-1.5 rounded-lg bg-rose-950/70 border border-rose-500/70 flex items-center justify-between text-xs">
          <span className="font-black text-rose-200">{minHan}翻縛り発動中</span>
          <span className="font-bold text-rose-300">{minHan - 1}翻以下は選択不可</span>
        </div>
      )}

      {/* ─── 通常打点 (3x3) ＋ 区切り線 ＋ 満貫・跳満・その他 (3x1) ─── */}
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-3 gap-2">
          {normalPresets.map((preset) => {
            const style = HAN_BUTTON_STYLE[preset.han] ?? HAN_BUTTON_STYLE[1];
            const isRestricted = preset.han < minHan;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={isRestricted}
                onClick={() => handleSelectPreset(preset)}
                className={`h-[72px] rounded-xl border flex flex-col items-center justify-center gap-1.5 px-1 overflow-hidden transition-colors touch-manipulation ${
                  isRestricted
                    ? 'opacity-25 cursor-not-allowed pointer-events-none'
                    : 'active:bg-white active:text-black cursor-pointer'
                } ${style.card}`}
              >
                {renderPresetScore(preset.pointsLabel)}
                <span
                  className={`text-[13px] font-bold leading-none whitespace-nowrap ${style.sub}`}
                >
                  {preset.hanFuLabel}
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-neutral-800" />

        <div className="grid grid-cols-3 gap-2">
          {manganPreset && (
            <button
              type="button"
              disabled={manganPreset.han < minHan}
              onClick={() => handleSelectPreset(manganPreset)}
              className={`h-[72px] rounded-xl bg-[#221d13] border border-[#d4a843]/75 flex flex-col items-center justify-center gap-1.5 px-1 overflow-hidden transition-colors touch-manipulation ${
                manganPreset.han < minHan
                  ? 'opacity-25 cursor-not-allowed pointer-events-none'
                  : 'hover:bg-[#2d2618] active:bg-white active:text-black cursor-pointer'
              }`}
            >
              {renderPresetScore(manganPreset.pointsLabel)}
              <span className="text-[13px] font-black leading-none whitespace-nowrap text-[#d4a843]">
                {manganPreset.hanFuLabel}
              </span>
            </button>
          )}

          {hanemanPreset && (
            <button
              type="button"
              disabled={hanemanPreset.han < minHan}
              onClick={() => handleSelectPreset(hanemanPreset)}
              className={`h-[72px] rounded-xl bg-[#24161a] border border-[#e56b73]/75 flex flex-col items-center justify-center gap-1.5 px-1 overflow-hidden transition-colors touch-manipulation ${
                hanemanPreset.han < minHan
                  ? 'opacity-25 cursor-not-allowed pointer-events-none'
                  : 'hover:bg-[#301c22] active:bg-white active:text-black cursor-pointer'
              }`}
            >
              {renderPresetScore(hanemanPreset.pointsLabel)}
              <span className="text-[13px] font-black leading-none whitespace-nowrap text-[#e56b73]">
                {hanemanPreset.hanFuLabel}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowHighOrCustomModal(true)}
            className="h-[72px] rounded-xl bg-[#1a1a1a] hover:bg-[#242424] active:bg-white active:text-black border border-dashed border-[#525252] flex flex-col items-center justify-center gap-1.5 px-1 overflow-hidden transition-colors touch-manipulation cursor-pointer"
          >
            <SlidersHorizontal className="w-5 h-5 text-[#c4c4c4] shrink-0" />
            <span className="text-[13px] font-black text-[#e5e5e5] leading-none whitespace-nowrap">
              倍満〜/その他
            </span>
          </button>
        </div>
      </div>

      {/* ─── ダブロン時: 全員選択完了後の次へボタン ─── */}
      {isMulti && (
        <div className="pt-2">
          <button
            type="button"
            disabled={!allMultiReady}
            onClick={onNext}
            className={`w-full h-13 rounded-xl font-black text-sm shadow-md transition-all flex items-center justify-center ${
              allMultiReady
                ? 'bg-white hover:bg-neutral-200 active:scale-[0.99] text-black cursor-pointer'
                : 'bg-neutral-850 text-neutral-600 cursor-not-allowed border border-neutral-800'
            }`}
          >
            確認画面へ進む →
          </button>
        </div>
      )}

      {/* ─── モーダル: 倍満以上 ＆ 翻・符手動計算 ─── */}
      {showHighOrCustomModal && (
        <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-750 rounded-2xl p-4 flex flex-col gap-3 shadow-2xl">
            {/* ヘッダー: 和了者名 ＋ 親/子バッジ ＋ 種別バッジ */}
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl font-black text-white tracking-tight truncate">
                  {currentTargetWinner}
                </span>
                {isTargetDealer ? (
                  <span className="text-xs font-black px-2 py-0.5 rounded bg-rose-600 text-white shadow-sm shrink-0">
                    親
                  </span>
                ) : (
                  <span className="text-xs font-black px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700 shrink-0">
                    子
                  </span>
                )}
                {renderWinTypeBadge(winType)}
              </div>
              <button
                type="button"
                aria-label="閉じる"
                onClick={() => setShowHighOrCustomModal(false)}
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 font-bold text-base transition-colors shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* 高打点クイック選択（倍満・三倍満・役満） */}
            <div className="grid grid-cols-3 gap-2">
              {highPresets.map((hp, idx) => {
                const tierStyle = HIGH_TIER_STYLE[idx] ?? HIGH_TIER_STYLE[0];
                const isRestricted = hp.han < minHan;
                return (
                  <button
                    key={hp.label}
                    type="button"
                    disabled={isRestricted}
                    onClick={() => handleApplyCustom(hp.pts, hp.han, hp.fu)}
                    className={`h-[72px] rounded-xl border flex flex-col items-center justify-center gap-1.5 px-1 overflow-hidden transition-colors ${
                      isRestricted
                        ? 'opacity-25 cursor-not-allowed pointer-events-none'
                        : 'active:bg-white active:text-black cursor-pointer'
                    } ${tierStyle.card}`}
                  >
                    {renderHighPresetScore(hp.pointsLabel)}
                    <span className={`text-[13px] font-black leading-none whitespace-nowrap ${tierStyle.sub}`}>
                      {hp.hanFuLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 翻・符手動セレクタ */}
            <div className="flex flex-col gap-2.5 pt-2.5 border-t border-neutral-800">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-sm font-bold text-neutral-400 block mb-1">
                    翻
                  </label>
                  <select
                    value={effectiveCustomHan}
                    onChange={(e) => setCustomHan(Number(e.target.value))}
                    className="w-full h-12 bg-neutral-950 border border-neutral-700 rounded-xl px-3 text-lg font-black text-white"
                  >
                    {availableHanOptions.map((h) => (
                      <option key={h} value={h}>
                        {h >= 13 ? '13翻 (役満)' : `${h}翻`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-bold text-neutral-400 block mb-1">
                    符
                  </label>
                  <select
                    value={customFu}
                    onChange={(e) => setCustomFu(Number(e.target.value))}
                    className="w-full h-12 bg-neutral-950 border border-neutral-700 rounded-xl px-3 text-lg font-black text-white"
                  >
                    {FU_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}符
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* リアルタイム計算プレビュー表示 */}
              {(() => {
                const isTsumo = winType === 'tsumo';
                const customScore = calculateScore(effectiveCustomHan, customFu, isTargetDealer, isTsumo);

                return (
                  <>
                    <div className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl flex items-center justify-between gap-2 shadow-inner">
                      <span className="text-sm font-bold text-neutral-400 whitespace-nowrap">
                        {effectiveCustomHan}翻 {customFu}符
                      </span>
                      {isTsumo ? (
                        <div className="flex items-baseline gap-1.5 font-mono">
                          <span className="text-2xl font-black text-white tracking-tight">
                            {isTargetDealer
                              ? `${customScore.nonDealerPay.toLocaleString()}オール`
                              : `${customScore.nonDealerPay}/${customScore.dealerPay}`}
                          </span>
                          <span className="text-xs text-neutral-400 font-bold">
                            ({customScore.total.toLocaleString()}点)
                          </span>
                        </div>
                      ) : (
                        <span className="text-2xl font-black text-white font-mono tracking-tight">
                          {customScore.total.toLocaleString()}点
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyCustom(customScore.total, effectiveCustomHan, customFu)}
                      className="w-full h-12 rounded-xl bg-white hover:bg-neutral-200 active:scale-[0.99] text-black font-black text-base transition-all shadow-md flex items-center justify-center gap-1 mt-1 cursor-pointer"
                    >
                      点数を確定する →
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ─── モーダル: 役満選択 ─── */}
      {showYakumanModal && (
        <YakumanSelectModal
          isOpen={true}
          onClose={() => setShowYakumanModal(false)}
          winnerName={currentTargetWinner}
          isDealer={isTargetDealer}
          isTsumo={winType === 'tsumo'}
          winType={winType}
          onApply={handleApplyYakuman}
        />
      )}
    </div>
  );
};

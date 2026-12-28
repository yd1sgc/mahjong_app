'use client';

import React, { useState } from 'react';
import { WinType, YAKUMAN_CANDIDATES } from '@/types/mahjong';

interface YakumanSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  winnerName: string;
  isDealer: boolean;
  isTsumo: boolean;
  winType?: WinType;
  onApply: (selectedYakumans: string[], totalPts: number, han: number, fu: number) => void;
  initialSelected?: string[];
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

export const YakumanSelectModal: React.FC<YakumanSelectModalProps> = ({
  isOpen,
  onClose,
  winnerName,
  isDealer,
  isTsumo,
  winType,
  onApply,
  initialSelected = [],
}) => {
  const resolvedWinType: WinType = winType ?? (isTsumo ? 'tsumo' : 'ron');
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [customName, setCustomName] = useState('');
  const [customMult, setCustomMult] = useState(1);

  if (!isOpen) return null;

  const toggleYakuman = (name: string) => {
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  // 倍数の合計計算
  const candidateMap = new Map(YAKUMAN_CANDIDATES.map((c) => [c.name, c.mult]));
  let totalMult = 0;
  selected.forEach((name) => {
    totalMult += candidateMap.get(name) ?? 1;
  });
  if (customName.trim()) {
    totalMult += customMult;
  }

  // 1倍満たなければ最低1倍
  const effectiveMult = Math.max(1, totalMult);

  // 素点計算
  const baseYakumanPts = isDealer ? 48000 : 32000;
  const totalPts = baseYakumanPts * effectiveMult;

  // ツモ時/ロン時の表示ラベル
  const pointsLabel = (() => {
    if (isTsumo) {
      if (isDealer) {
        const each = 16000 * effectiveMult;
        return `${each.toLocaleString()}オール`;
      } else {
        const ko = 8000 * effectiveMult;
        const oya = 16000 * effectiveMult;
        return `${ko.toLocaleString()} / ${oya.toLocaleString()}`;
      }
    }
    return `${totalPts.toLocaleString()}点`;
  })();

  const handleConfirm = () => {
    const finalNames = [...selected];
    if (customName.trim()) {
      finalNames.push(customName.trim());
    }
    // 何も選ばれていなければ「役満」
    if (finalNames.length === 0) {
      finalNames.push('役満');
    }
    onApply(finalNames, totalPts, 13 * effectiveMult, 30);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-70 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-750 rounded-2xl p-4 flex flex-col gap-3 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl font-black text-white tracking-tight truncate">
              {winnerName}
            </span>
            {isDealer ? (
              <span className="text-xs font-black px-2 py-0.5 rounded bg-rose-600 text-white shadow-sm shrink-0">
                親
              </span>
            ) : (
              <span className="text-xs font-black px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700 shrink-0">
                子
              </span>
            )}
            {renderWinTypeBadge(resolvedWinType)}
          </div>
          <button
            type="button"
            aria-label="閉じる"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 font-bold text-base transition-colors shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 役満一覧 */}
        <div className="grid grid-cols-2 gap-2">
          {YAKUMAN_CANDIDATES.map((c) => {
            const isSelected = selected.includes(c.name);
            const btnStyle = isSelected
              ? 'bg-white border-white text-black'
              : c.mult > 1
              ? 'bg-[#1b1b1b] hover:bg-[#252525] border-[#454545] text-white'
              : 'bg-[#141414] hover:bg-[#1e1e1e] border-[#2a2a2a] text-[#d4d4d4]';
            const badgeStyle = isSelected
              ? 'bg-black border-black text-white'
              : 'bg-[#262626] border-[#525252] text-[#e5e5e5]';
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => toggleYakuman(c.name)}
                className={`h-12 rounded-xl font-black text-sm px-2.5 flex items-center justify-between border transition-colors text-left cursor-pointer ${btnStyle}`}
              >
                <span className="truncate">{c.name}</span>
                {c.mult > 1 && (
                  <span
                    className={`text-[11px] font-black px-1.5 py-0.5 rounded border ml-1 shrink-0 whitespace-nowrap ${badgeStyle}`}
                  >
                    {c.mult}倍
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* その他自由入力 */}
        <div className="flex gap-2 pt-2.5 border-t border-neutral-800">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="ローカル役満名（任意）"
            className="flex-1 min-w-0 h-11 bg-neutral-950 border border-neutral-700 rounded-xl px-3 text-base text-white font-bold placeholder:text-neutral-600 focus:outline-hidden focus:border-white"
          />
          <select
            value={customMult}
            onChange={(e) => setCustomMult(Number(e.target.value))}
            className="h-11 bg-neutral-950 border border-neutral-700 rounded-xl px-2.5 text-base text-white font-black focus:outline-hidden focus:border-white"
          >
            <option value={1}>1倍</option>
            <option value={2}>2倍</option>
            <option value={3}>3倍</option>
          </select>
        </div>

        {/* 決定サマリー・確定ボタン */}
        <div className="pt-2.5 border-t border-neutral-800 flex flex-col gap-2.5">
          <div className="flex items-center justify-between bg-neutral-950 px-3.5 py-2.5 rounded-xl border border-neutral-800">
            <span className="text-sm font-black text-neutral-300">
              {effectiveMult}倍役満
            </span>
            <span className="text-2xl font-black font-mono text-white tracking-tight">
              {pointsLabel}
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-[2] h-12 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-300 font-bold text-sm transition-colors cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-[3] h-12 rounded-xl bg-white hover:bg-neutral-200 text-black font-black text-base shadow-md transition-transform active:scale-[0.99] cursor-pointer"
            >
              役満を確定
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 試合ID詳細フィルターアコーディオンコンポーネント (GameFilterAccordion.tsx)
 * 直近N試合クイック選択、全選択、全解除、個別試合チェックボックス一覧
 */

'use client';

import React, { useState } from 'react';
import { GameData } from '@/lib/mahjong/statsCalc';
import { formatJstShortDateSlash } from '@/lib/mahjong/dateFormat';

interface GameFilterAccordionProps {
  baseFilteredGames: GameData[];
  selectedGameIds: string[];
  onToggleGameId: (id: string) => void;
  onQuickSelect: (count: number) => void;
  onClearSelection: () => void;
}

export const GameFilterAccordion: React.FC<GameFilterAccordionProps> = ({
  baseFilteredGames,
  selectedGameIds,
  onToggleGameId,
  onQuickSelect,
  onClearSelection,
}) => {
  const [showAccordion, setShowAccordion] = useState(false);

  return (
    <div className="border-t border-slate-border-subtle pt-2">
      <button
        type="button"
        onClick={() => setShowAccordion((prev) => !prev)}
        className="w-full text-left text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <span>試合IDで絞り込み</span>
          {selectedGameIds.length > 0 && (
            <span className="px-2 py-0.5 rounded-sm bg-slate-elevated text-stats-accent border border-stats-accent/50 text-[11px] tabular-nums">
              {selectedGameIds.length} 試合選択中
            </span>
          )}
        </span>
        <span className="text-[11px]">{showAccordion ? '閉じる' : '開く'}</span>
      </button>

      {showAccordion && (
        <div className="mt-2 p-2.5 bg-slate-bg rounded-sm border border-slate-border flex flex-col gap-2.5">
          {/* クイック選択ボタン群 */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '直近1試合', count: 1 },
              { label: '直近4試合', count: 4 },
              { label: '直近8試合', count: 8 },
              { label: '全選択', count: -1 },
            ].map((btn) => (
              <button
                key={btn.count}
                type="button"
                onClick={() => onQuickSelect(btn.count)}
                className="px-2.5 py-1 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-stats-text text-[11px] font-medium cursor-pointer"
              >
                {btn.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onClearSelection}
              className="px-2.5 py-1 rounded-sm bg-rose-950/50 hover:bg-rose-900/60 text-stats-minus border border-rose-800/60 text-[11px] font-medium cursor-pointer"
            >
              選択解除
            </button>
          </div>

          {/* 個別試合チェックボックス一覧 */}
          <div className="flex flex-col gap-1 max-h-48 overflow-y-auto pr-1">
            {baseFilteredGames.map((g, idx) => {
              const isSelected = selectedGameIds.includes(g.game_id);
              const topP = g.participants.find((p) => p.rank === 1)?.name || '不明';
              const gameNumber = baseFilteredGames.length - idx;
              return (
                <label
                  key={g.game_id}
                  className="flex items-center justify-between p-1.5 rounded-sm hover:bg-slate-elevated text-xs tabular-nums cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleGameId(g.game_id)}
                      className="w-3.5 h-3.5 rounded-sm accent-stats-accent cursor-pointer shrink-0"
                    />
                    <span className="shrink-0 w-7 text-stats-muted text-[11px]">
                      #{gameNumber}
                    </span>
                    <span className="shrink-0 text-stats-muted text-[11px]">
                      {formatJstShortDateSlash(g.played_at)}
                    </span>
                    <span className="text-xs font-medium text-stats-text truncate">
                      {g.rule_name}
                    </span>
                  </div>
                  <div className="w-24 shrink-0 flex items-center text-[11px]">
                    <span className="text-stats-muted shrink-0">1位:</span>
                    <span className="font-semibold text-stats-text truncate ml-1">{topP}</span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

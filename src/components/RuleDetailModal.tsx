/**
 * 詳細ルール確認モーダル (RuleDetailModal.tsx)
 * 過去アプリ（mahjong_personal）準拠：
 * 成績・試合進行には直接影響しないが、どのような取り決めで打っていたか
 * （喰いタン、赤牌、途中流局、パオ、チョンボ、ハウスルールメモ等）を
 * カテゴリ別に体系的に閲覧・確認できるモーダル
 */

'use client';

import React from 'react';
import { generateRuleDescription } from '@/lib/mahjong';
import { RuleConfig } from '@/types/mahjong';

interface RuleDetailModalProps {
  ruleName: string;
  config?: RuleConfig | Record<string, unknown> | null;
  onClose: () => void;
  onEdit?: () => void;
  isOfficial?: boolean;
}

export const RuleDetailModal: React.FC<RuleDetailModalProps> = ({
  ruleName,
  config,
  onClose,
  onEdit,
  isOfficial = false,
}) => {
  const desc = generateRuleDescription(config as RuleConfig);
  const categories = Object.keys(desc);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs select-none">
      <div className="w-full max-w-lg bg-slate-surface border border-slate-border rounded-md p-4 sm:p-5 shadow-2xl flex flex-col gap-4 max-h-[90dvh] overflow-y-auto">
        {/* モーダルヘッダー */}
        <div className="flex items-center justify-between border-b border-slate-border pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-stats-text">{ruleName}</h3>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-sm border ${
                isOfficial
                  ? 'bg-slate-bg text-stats-accent border-stats-accent/50'
                  : 'bg-slate-bg text-stats-plus border-stats-plus/50'
              }`}
            >
              {isOfficial ? '公式' : 'カスタム'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-sm bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-sm font-medium cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* ルール詳細カテゴリ一覧 */}
        <div className="flex flex-col gap-2.5">
          {categories.map((cat) => {
            const lines = desc[cat] || [];
            return (
              <div
                key={cat}
                className="p-3 rounded-sm bg-slate-bg border border-slate-border flex flex-col gap-1.5"
              >
                <span className="text-xs font-semibold text-stats-accent border-b border-slate-border-subtle pb-1">
                  {cat}
                </span>
                <div className="flex flex-col gap-1 pt-0.5">
                  {lines.map((line, idx) => (
                    <span
                      key={idx}
                      className="text-xs text-stats-text/90 leading-relaxed"
                    >
                      ・{line}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* アクションボタン群 */}
        <div className="flex gap-2 pt-1 border-t border-slate-border-subtle">
          {onEdit && !isOfficial && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit();
              }}
              className="flex-1 h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-plus/60 text-stats-plus text-xs font-semibold transition-colors flex items-center justify-center cursor-pointer"
            >
              このルールを編集する
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-stats-text text-xs font-semibold transition-colors cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};

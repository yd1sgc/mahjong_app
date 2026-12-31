/**
 * スコアボードUIコンポーネント（見た目と描画のみ）
 * mahjong_personal 準拠：縦4行リスト・点差トグル・副露/立直ボタン・完全スクロールレス
 */

'use client';

import React, { useState } from 'react';
import { GameStateSnapshot, RuleConfig } from '@/types/mahjong';
import { getDealer, getRoundName, canDeclareRiichi, getMinHanRequirement } from '@/lib/mahjong/rules';

interface ScoreBoardProps {
  players: string[];
  gameState: GameStateSnapshot | null;
  ruleConfig?: RuleConfig;
  onRiichiClick?: (player: string) => void;
  onFuroClick?: (player: string) => void;
  onRoundHeaderClick?: () => void;
  isRecorder?: boolean;
}

const SEAT_NAMES = ['東', '南', '西', '北'];

export const ScoreBoard: React.FC<ScoreBoardProps> = ({
  players,
  gameState,
  ruleConfig,
  onRiichiClick,
  onFuroClick,
  onRoundHeaderClick,
  isRecorder = false,
}) => {
  const [diffTarget, setDiffTarget] = useState<string | null>(null);

  if (!gameState || players.length < 4) {
    return (
      <div className="flex items-center justify-center p-8 text-neutral-400 text-sm font-bold">
        対局データを読み込み中...
      </div>
    );
  }

  const currentDealer = getDealer(players, gameState.roundIdx);
  const roundName = getRoundName(gameState.roundIdx);
  const riichiDeclared = gameState.riichiDeclared || [];
  const furoDeclared = gameState.furoDeclared || [];

  // 点差トグル処理
  const toggleDiffTarget = (player: string) => {
    setDiffTarget((prev) => (prev === player ? null : player));
  };

  const hasHonba = gameState.honba > 0;
  const hasRiichi = gameState.riichiStick > 0;
  const minHan = getMinHanRequirement(gameState.honba, ruleConfig);

  const roundHeaderContent = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {/* 局名（24px〜30px・白極太） */}
      <span className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-none shrink-0">
        {roundName}
      </span>

      {/* ディバイダー（縦の仕切り線） */}
      <div className="h-7 w-[1.5px] bg-neutral-700/80 rounded-full mx-0.5 shrink-0" />

      {/* バッジ群（0時は暗色、1以上は黒地＋カラー太枠＋白極太数字） */}
      <div className="flex items-center gap-2">
        <div
          className={`flex items-baseline gap-1 px-3 py-1.5 rounded-lg leading-none shadow-sm transition-colors ${
            hasHonba
              ? 'bg-neutral-950 border-2 border-amber-500'
              : 'bg-neutral-850 border border-neutral-750 text-neutral-500'
          }`}
        >
          <span
            className={`text-2xl sm:text-3xl font-black font-mono leading-none tracking-tight ${
              hasHonba ? 'text-white' : ''
            }`}
          >
            {gameState.honba}
          </span>
          <span
            className={`text-sm sm:text-base font-black leading-none ${
              hasHonba ? 'text-amber-300' : ''
            }`}
          >
            本場
          </span>
        </div>

        <div
          className={`flex items-baseline gap-1 px-3 py-1.5 rounded-lg leading-none shadow-sm transition-colors ${
            hasRiichi
              ? 'bg-neutral-950 border-2 border-cyan-400'
              : 'bg-neutral-850 border border-neutral-750 text-neutral-500'
          }`}
        >
          <span
            className={`text-sm sm:text-base font-black leading-none ${
              hasRiichi ? 'text-cyan-300' : ''
            }`}
          >
            供託
          </span>
          <span
            className={`text-2xl sm:text-3xl font-black font-mono leading-none tracking-tight ${
              hasRiichi ? 'text-white' : ''
            }`}
          >
            {gameState.riichiStick}
          </span>
        </div>

        {minHan >= 2 && (
          <span className="px-2 py-1 rounded-md bg-rose-950/90 border border-rose-500 text-rose-200 text-xs sm:text-sm font-black leading-none shrink-0 whitespace-nowrap">
            {minHan}翻縛り
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="w-full flex flex-col gap-2 select-none">
      {/* 局情報ヘッダー */}
      {onRoundHeaderClick ? (
        <button
          type="button"
          onClick={onRoundHeaderClick}
          aria-label="対局の流れ・履歴を表示"
          className="w-full text-left flex items-center justify-between bg-neutral-900 hover:bg-neutral-850 active:scale-[0.99] transition-all border border-neutral-800 rounded-xl px-4 py-2.5 sm:py-3 shadow-md cursor-pointer touch-manipulation"
        >
          {roundHeaderContent}
        </button>
      ) : (
        <div className="flex items-center justify-between bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-2.5 sm:py-3 shadow-md">
          {roundHeaderContent}
        </div>
      )}

      {/* 4名スコアボード (縦4行リスト) */}
      <div className="flex flex-col gap-1.5">
        {players.map((player, idx) => {
          const score = gameState.scores[player] ?? 0;
          const isDealer = player === currentDealer;
          const isRiichi = riichiDeclared.includes(player);
          const isFuro = furoDeclared.includes(player);
          const isDiffBase = diffTarget === player;
          const inDiffMode = Boolean(diffTarget) && !isDiffBase;

          // 点差計算
          let diffValue = 0;
          if (inDiffMode && diffTarget) {
            const baseScore = gameState.scores[diffTarget] ?? 0;
            diffValue = score - baseScore;
          }

          // 副露と立直の相互排他および最低持ち点チェック
          const canRiichi = isRecorder && !isRiichi && canDeclareRiichi(score, ruleConfig || {}, isFuro);
          const canFuro = isRecorder && !isRiichi;

          return (
            <div
              key={player}
              className={`flex items-stretch gap-2 p-1.5 rounded-xl transition-colors border ${
                isDiffBase
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-neutral-900/90 border-neutral-800'
              }`}
            >
              {/* 名前 ＆ 点数/点差ボタン (2段化・タップで点差トグル) */}
              <button
                type="button"
                onClick={() => toggleDiffTarget(player)}
                className="flex-1 h-[78px] sm:h-[84px] px-2.5 py-1.5 rounded-lg bg-neutral-850 hover:bg-neutral-800 active:scale-[0.99] transition-all flex flex-col justify-between text-left touch-manipulation"
              >
                {/* 上段: 席・名前・親バッジ (親バッジは右端固定) */}
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 shrink-0 rounded-md bg-neutral-800 text-neutral-200 text-sm font-black flex items-center justify-center border border-neutral-700 shadow-inner">
                      {SEAT_NAMES[idx]}
                    </span>
                    <span className="font-black text-lg text-white truncate max-w-[130px] sm:max-w-[170px] tracking-tight">
                      {player}
                    </span>
                  </div>
                  {isDealer && (
                    <span className="shrink-0 px-2 py-0.5 rounded-md bg-rose-600 text-white font-black text-xs leading-none shadow-sm">
                      親
                    </span>
                  )}
                </div>

                {/* 下段: 点数または点差表示 (高さ固定・重なり防止・10万点超自動適正化) */}
                <div className="h-9 flex items-end justify-end leading-none w-full">
                  {inDiffMode ? (
                    <span
                      className={`${
                        Math.abs(diffValue) >= 100000 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                      } font-black font-mono tracking-tight leading-none ${
                        diffValue >= 0 ? 'text-cyan-400' : 'text-rose-500'
                      }`}
                    >
                      {diffValue >= 0 ? `+${diffValue.toLocaleString()}` : diffValue.toLocaleString()}
                    </span>
                  ) : (
                    <span
                      className={`${
                        Math.abs(score) >= 100000 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                      } font-black font-mono tracking-tight text-white leading-none`}
                    >
                      {score.toLocaleString()}
                    </span>
                  )}
                </div>
              </button>

              {/* 副露ボタン (幅68px維持・文字24px超大型化・1文字固定) */}
              <button
                type="button"
                disabled={!isRecorder || (!canFuro && !isFuro)}
                onClick={() => onFuroClick && onFuroClick(player)}
                className={`w-[68px] sm:w-[72px] rounded-xl font-black flex items-center justify-center transition-all touch-manipulation border ${
                  isFuro
                    ? 'bg-cyan-400 border-cyan-300 text-black shadow-md'
                    : canFuro
                    ? 'bg-neutral-800 hover:bg-neutral-750 text-neutral-400 border-neutral-700'
                    : 'bg-neutral-900 text-neutral-600 border-neutral-800 opacity-40 cursor-not-allowed'
                }`}
                title={isFuro ? '副露（タップで解除）' : '副露を宣言'}
              >
                <span className="text-2xl font-black leading-none tracking-tight">
                  副
                </span>
              </button>

              {/* 立直ボタン (幅68px維持・文字24px超大型化・1文字固定) */}
              <button
                type="button"
                disabled={!isRecorder || (!canRiichi && !isRiichi)}
                onClick={() => onRiichiClick && onRiichiClick(player)}
                className={`w-[68px] sm:w-[72px] rounded-xl font-black flex items-center justify-center transition-all touch-manipulation border ${
                  isRiichi
                    ? 'bg-amber-500 border-amber-400 text-black shadow-md'
                    : canRiichi
                    ? 'bg-neutral-800 hover:bg-neutral-750 text-neutral-400 border-neutral-700'
                    : 'bg-neutral-900 text-neutral-600 border-neutral-800 opacity-40 cursor-not-allowed'
                }`}
                title={isRiichi ? '立直（タップで解除）' : '立直を宣言'}
              >
                <span className="text-2xl font-black leading-none tracking-tight">
                  立
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

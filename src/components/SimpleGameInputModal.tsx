'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { RuleConfig } from '@/types/mahjong';
import { calculateGameSettlement, getInitScore } from '@/lib/mahjong/rules';
import {
  buildSimpleGamePayload,
  SimpleGamePayload,
} from '@/lib/mahjong/simpleGame';

interface PlayerInfo {
  seat: number; // 1: 東, 2: 南, 3: 西, 4: 北
  memberId: string;
  playerName: string;
}

interface SimpleGameInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  ruleName: string;
  ruleConfig: RuleConfig;
  players: PlayerInfo[];
  onPersist: (payload: SimpleGamePayload) => Promise<void>;
}

const SEAT_LABELS = ['東家 (起家)', '南家', '西家', '北家'];

export function SimpleGameInputModal({
  isOpen,
  onClose,
  groupId,
  ruleName,
  ruleConfig,
  players,
  onPersist,
}: SimpleGameInputModalProps) {
  const initScore = getInitScore(ruleConfig);
  const expectedTotal = initScore * 4;

  // 各プレイヤーの持ち点入力（文字列で保持し、- 記号の直打ちを許容）
  const [scoreInputs, setScoreInputs] = useState<Record<number, string>>(() => ({
    1: String(initScore),
    2: String(initScore),
    3: String(initScore),
    4: String(initScore),
  }));

  // 対局日時（デフォルト: 現在日時 YYYY-MM-DDTHH:mm）
  const [playedAt, setPlayedAt] = useState<string>(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    const local = new Date(now.getTime() - offset);
    return local.toISOString().slice(0, 16);
  });

  const [saving, setSaving] = useState(false);
  const [savedResult, setSavedResult] = useState<{
    gameId: string;
    settlements: Array<{ seat: number; player: string; rank: number; score: number; point: number }>;
  } | null>(null);

  const parsedScores = useMemo(() => {
    const map: Record<number, number | null> = {};
    for (const p of players) {
      const trimmed = (scoreInputs[p.seat] ?? '').trim();
      if (/^-?\d+$/.test(trimmed)) {
        const num = Number(trimmed);
        map[p.seat] = Number.isSafeInteger(num) ? num : null;
      } else {
        map[p.seat] = null;
      }
    }
    return map;
  }, [players, scoreInputs]);

  const allValidNumbers = useMemo(
    () => players.length === 4 && players.every((p) => parsedScores[p.seat] !== null),
    [players, parsedScores]
  );

  // 合計点計算
  const totalScore = useMemo(() => {
    return players.reduce((sum, p) => sum + (parsedScores[p.seat] ?? 0), 0);
  }, [players, parsedScores]);

  const isValidTotal = allValidNumbers && totalScore === expectedTotal;
  const remainder = expectedTotal - totalScore;

  // リアルタイム精算プレビュー
  const settlementPreview = useMemo(() => {
    if (!isValidTotal) return null;
    const playerNames = players.map((p) => p.playerName);
    const scoreMap: Record<string, number> = {};
    players.forEach((p) => {
      scoreMap[p.playerName] = parsedScores[p.seat] ?? initScore;
    });

    return calculateGameSettlement(playerNames, scoreMap, ruleConfig, 0);
  }, [isValidTotal, players, parsedScores, initScore, ruleConfig]);

  if (!isOpen) return null;

  // スコア調整ハンドラ
  const updateScore = (seat: number, delta: number) => {
    const current = parsedScores[seat] ?? 0;
    setScoreInputs((prev) => ({
      ...prev,
      [seat]: String(current + delta),
    }));
  };

  // 保存処理
  const handleSave = async () => {
    if (saving) return;
    if (!isValidTotal) {
      alert(`4人の合計点数が${expectedTotal.toLocaleString()}点になるよう調整してください。`);
      return;
    }

    const parsedDate = new Date(playedAt);
    if (!playedAt || Number.isNaN(parsedDate.getTime())) {
      alert('対局日時を正しく入力してください。');
      return;
    }

    try {
      setSaving(true);
      const gameId = crypto.randomUUID();
      const isoPlayedAt = parsedDate.toISOString();

      const payload = buildSimpleGamePayload({
        gameId,
        groupId,
        playedAt: isoPlayedAt,
        ruleName,
        ruleConfig,
        players: players.map((p) => ({
          seat: p.seat,
          memberId: p.memberId,
          playerName: p.playerName,
          score: parsedScores[p.seat] ?? initScore,
          wasGroupMember: 1,
        })),
      });

      await onPersist(payload);

      // 完了結果の表示
      const resList = payload.participants
        .map((p) => ({
          seat: p.seat,
          player: p.player_name_snapshot,
          rank: p.rank,
          score: p.final_score,
          point: p.point,
        }))
        .sort((a, b) => a.rank - b.rank);

      setSavedResult({
        gameId,
        settlements: resList,
      });
    } catch (e: unknown) {
      console.error('Simple game save error:', e);
      const errMsg = e instanceof Error ? e.message : String(e);
      alert(`保存に失敗しました: ${errMsg}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-slate-surface border-t sm:border border-slate-border rounded-t-md sm:rounded-md p-4 sm:p-5 shadow-2xl flex flex-col gap-4 max-h-[95dvh] overflow-y-auto">
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-slate-border pb-3">
          <div>
            <h3 className="text-base font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
              結果のみ入力（簡易スコア記録）
            </h3>
            <p className="text-xs text-stats-muted mt-1 pl-3">
              ルール: {ruleName}
            </p>
          </div>
          {!savedResult && (
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-sm bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-sm font-medium cursor-pointer disabled:opacity-40"
            >
              ✕
            </button>
          )}
        </div>

        {/* 完了画面 */}
        {savedResult ? (
          <div className="flex flex-col gap-4 py-2">
            <div className="p-4 rounded-sm bg-slate-bg border border-stats-ok/50 text-center">
              <span className="text-xs font-semibold text-stats-ok block mb-1">
                記録完了
              </span>
              <p className="text-base font-bold text-stats-text">
                対局結果を正常に保存しました
              </p>
            </div>

            <div className="flex flex-col divide-y divide-slate-border-subtle bg-slate-bg rounded-sm border border-slate-border">
              {savedResult.settlements.map((item) => (
                <div
                  key={item.seat}
                  className="flex items-center justify-between py-2.5 px-3"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-sm flex items-center justify-center text-xs font-semibold border tabular-nums ${
                        item.rank === 1
                          ? 'bg-slate-elevated border-stats-accent text-stats-accent'
                          : 'bg-slate-surface border-slate-border text-stats-muted'
                      }`}
                    >
                      {item.rank}
                    </span>
                    <span className="text-sm font-semibold text-stats-text">{item.player}</span>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-sm text-stats-muted">
                      {item.score.toLocaleString()}点
                    </span>
                    <span
                      className={`text-sm font-semibold w-16 text-right ${
                        item.point > 0
                          ? 'text-stats-plus'
                          : item.point < 0
                          ? 'text-stats-minus'
                          : 'text-stats-muted'
                      }`}
                    >
                      {item.point > 0 ? `+${item.point.toFixed(1)}` : item.point.toFixed(1)}pt
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Link
                href="/stats"
                className="h-11 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-text font-medium text-sm flex items-center justify-center transition-colors"
              >
                成績集計を見る
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSavedResult(null);
                  onClose();
                }}
                className="h-11 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-sm transition-colors cursor-pointer"
              >
                完了（ホームへ戻る）
              </button>
            </div>
          </div>
        ) : (
          /* 入力フォーム画面 */
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between bg-slate-bg p-2.5 rounded-sm border border-slate-border">
              <label className="text-xs font-semibold text-stats-muted">対局日時</label>
              <input
                type="datetime-local"
                value={playedAt}
                onChange={(e) => setPlayedAt(e.target.value)}
                className="bg-slate-surface border border-slate-border rounded-sm px-2 py-1 text-xs text-stats-text font-medium tabular-nums focus:outline-none focus:border-stats-accent"
              />
            </div>

            <div
              className={`p-3 rounded-sm border flex items-center justify-between font-semibold text-xs sm:text-sm tabular-nums ${
                isValidTotal
                  ? 'bg-slate-bg border-stats-ok/50 text-stats-ok'
                  : 'bg-rose-950/40 border-rose-800/70 text-stats-minus'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-current" />
                <span>合計: {totalScore.toLocaleString()}点</span>
              </div>
              <div>
                {isValidTotal ? (
                  <span>適正 ({expectedTotal.toLocaleString()}点)</span>
                ) : !allValidNumbers ? (
                  <span>有効な整数を入力してください</span>
                ) : remainder > 0 ? (
                  <span>残り: +{remainder.toLocaleString()}点</span>
                ) : (
                  <span>超過: {Math.abs(remainder).toLocaleString()}点</span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {players.map((p) => {
                const preview = settlementPreview?.find((s) => s.seat === p.seat);
                const currentInput = scoreInputs[p.seat] ?? '';

                return (
                  <div
                    key={p.seat}
                    className="p-3 bg-slate-bg border border-slate-border rounded-sm flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-sm bg-slate-surface border border-slate-border text-stats-muted">
                          {SEAT_LABELS[p.seat - 1]}
                        </span>
                        <span className="text-sm font-semibold text-stats-text">{p.playerName}</span>
                      </div>
                      {preview && (
                        <div className="flex items-center gap-2 tabular-nums">
                          <span className="text-xs font-semibold text-stats-accent">
                            {preview.rank}位
                          </span>
                          <span
                            className={`text-xs font-semibold px-1.5 py-0.5 rounded-sm bg-slate-surface border border-slate-border-subtle ${
                              preview.point > 0
                                ? 'text-stats-plus'
                                : preview.point < 0
                                ? 'text-stats-minus'
                                : 'text-stats-muted'
                            }`}
                          >
                            {preview.point > 0 ? `+${preview.point.toFixed(1)}` : preview.point.toFixed(1)}pt
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="text"
                        value={currentInput}
                        onChange={(e) =>
                          setScoreInputs((prev) => ({ ...prev, [p.seat]: e.target.value }))
                        }
                        className="w-28 sm:w-32 h-9 bg-slate-surface border border-slate-border rounded-sm px-2 text-right text-sm font-mono tabular-nums font-semibold text-stats-text focus:outline-none focus:border-stats-accent"
                      />
                      <div className="flex-1 flex gap-1 items-center justify-end">
                        <button
                          type="button"
                          onClick={() => updateScore(p.seat, 1000)}
                          className="h-9 px-2 sm:px-2.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-[11px] font-medium text-stats-text cursor-pointer"
                        >
                          +1k
                        </button>
                        <button
                          type="button"
                          onClick={() => updateScore(p.seat, 10000)}
                          className="h-9 px-2 sm:px-2.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-[11px] font-medium text-stats-text cursor-pointer"
                        >
                          +10k
                        </button>
                        <button
                          type="button"
                          onClick={() => updateScore(p.seat, -1000)}
                          className="h-9 px-2 sm:px-2.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-[11px] font-medium text-stats-text cursor-pointer"
                        >
                          -1k
                        </button>
                        <button
                          type="button"
                          onClick={() => updateScore(p.seat, -10000)}
                          className="h-9 px-2 sm:px-2.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-[11px] font-medium text-stats-text cursor-pointer"
                        >
                          -10k
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-border">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="flex-1 h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={!isValidTotal || saving}
                onClick={handleSave}
                className={`flex-2 h-10 rounded-sm text-xs font-semibold border transition-colors ${
                  isValidTotal && !saving
                    ? 'bg-slate-elevated hover:bg-slate-border border-stats-ok/70 text-stats-ok cursor-pointer'
                    : 'bg-slate-bg border-slate-border-subtle text-stats-muted/50 cursor-not-allowed'
                }`}
              >
                {saving ? '保存中...' : '結果を記録して確定'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

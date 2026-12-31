/**
 * ホーム画面：対局開始・中断再開・成績・管理導線
 * mahjong_personal 準拠：中断対局の自動検知バナー・目的別大ボタン・絵文字なし
 *
 * グループ未選択初期化・フリー対局・ルール自動連動・メンバー絞り込み・重複除外対応
 * データ取得・対局作成・簡易保存は useHome に委譲する
 */

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RotateCw, GripVertical, Info, Shuffle, X } from 'lucide-react';
import { RuleTemplateRow } from '@/types/database';
import { SimpleGameInputModal } from '@/components/SimpleGameInputModal';
import { RuleDetailModal } from '@/components/RuleDetailModal';
import { RuleConfig } from '@/types/mahjong';
import { useHome } from '@/hooks/useHome';
import { formatJstMonthDayTime } from '@/lib/mahjong/dateFormat';

export default function HomePage() {
  const router = useRouter();
  const {
    games,
    members,
    groups,
    rules,
    error,
    selectedGroupId,
    selectedRuleId,
    selectedMembers,
    setSelectedRuleId,
    setSelectedMembers,
    handleGroupChange,
    resetSetup,
    shuffleSeats,
    rotateSeats,
    getAvailableMembersForSeat,
    isReadyToCreate,
    simpleGameGroupId,
    loadData,
    saveCurrentSetup,
    createGame,
    persistSimpleGame,
  } = useHome();

  const [showNewGameModal, setShowNewGameModal] = useState(false);
  const [showSimpleModal, setShowSimpleModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [gamePin, setGamePin] = useState('1234');
  const [detailModalRule, setDetailModalRule] = useState<RuleTemplateRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);

  const [swapSourceIdx, setSwapSourceIdx] = useState<number | null>(null);
  const [dragSourceIdx, setDragSourceIdx] = useState<number | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);
  const pointerStartPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const swapSeats = (idxA: number, idxB: number) => {
    if (idxA === idxB) return;
    setSelectedMembers((prev) => {
      const next = [...prev];
      const tmp = next[idxA];
      next[idxA] = next[idxB];
      next[idxB] = tmp;
      return next;
    });
  };

  const handleSeatTap = (idx: number) => {
    if (swapSourceIdx === null) {
      setSwapSourceIdx(idx);
    } else if (swapSourceIdx === idx) {
      setSwapSourceIdx(null);
    } else {
      swapSeats(swapSourceIdx, idx);
      setSwapSourceIdx(null);
    }
  };

  const handlePointerDown = (e: React.PointerEvent, idx: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartPosRef.current = { x: e.clientX, y: e.clientY };
    setDragSourceIdx(idx);
    setDropTargetIdx(null);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragSourceIdx === null) return;
    const elem = document.elementFromPoint(e.clientX, e.clientY);
    const seatElem = elem?.closest('[data-seat-idx]');
    if (seatElem) {
      const targetIdx = Number(seatElem.getAttribute('data-seat-idx'));
      if (!isNaN(targetIdx) && targetIdx !== dragSourceIdx) {
        setDropTargetIdx(targetIdx);
        return;
      }
    }
    setDropTargetIdx(null);
  };

  const handlePointerUp = (e: React.PointerEvent, idx: number) => {
    if (dragSourceIdx === null) return;
    const startPos = pointerStartPosRef.current;
    const isTap =
      startPos &&
      Math.hypot(e.clientX - startPos.x, e.clientY - startPos.y) < 6;

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}

    if (isTap) {
      handleSeatTap(idx);
    } else {
      const elem = document.elementFromPoint(e.clientX, e.clientY);
      const seatElem = elem?.closest('[data-seat-idx]');
      if (seatElem) {
        const targetIdx = Number(seatElem.getAttribute('data-seat-idx'));
        if (!isNaN(targetIdx) && targetIdx !== dragSourceIdx) {
          swapSeats(dragSourceIdx, targetIdx);
          setSwapSourceIdx(null);
        }
      }
    }

    setDragSourceIdx(null);
    setDropTargetIdx(null);
    pointerStartPosRef.current = null;
  };

  const handlePointerCancel = (e: React.PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    setDragSourceIdx(null);
    setDropTargetIdx(null);
    pointerStartPosRef.current = null;
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update();
        }
      }
      await loadData();
      setRefreshed(true);
      setTimeout(() => setRefreshed(false), 1500);
    } catch (err) {
      console.error('Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const activeGames = games.filter((g) => g.status === 'in_progress');
  const allSeatsSelected = selectedMembers.filter(Boolean).length === 4;

  const validateSelectedPlayers = (): boolean => {
    if (!selectedGroupId) {
      alert('グループを選択してください');
      return false;
    }
    const validMembers = selectedMembers.filter(Boolean);
    if (validMembers.length !== 4) {
      alert('4名のプレイヤーを選択してください');
      return false;
    }
    if (new Set(validMembers).size !== 4) {
      alert('プレイヤーが重複しています。異なる4名を選択してください');
      return false;
    }
    return true;
  };

  const handleStartSimpleGame = () => {
    if (!validateSelectedPlayers()) return;
    saveCurrentSetup();
    setShowNewGameModal(false);
    setShowSimpleModal(true);
  };

  const handleCreateGame = async () => {
    if (!validateSelectedPlayers()) return;

    const pin = gamePin.trim();
    if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      alert('引き継ぎ用の4桁PIN番号（数字4文字）を入力してください');
      return;
    }

    try {
      setCreating(true);
      const gameId = await createGame(pin);
      router.push(`/game?id=${gameId}`);
    } catch (e: unknown) {
      console.error(e);
      const errMsg = e instanceof Error ? e.message : String(e);
      alert(`対局作成に失敗しました: ${errMsg}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-lg mx-auto px-4 py-6 flex flex-col gap-5">
      <header className="flex items-center justify-between border-b border-slate-border pb-3">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          麻雀スコア管理
        </h1>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          title="キャッシュ・データを最新化"
          className="h-9 px-3 rounded-sm bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <RotateCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-stats-text' : ''}`} />
          <span>{refreshing ? '更新中' : refreshed ? '完了' : '更新'}</span>
        </button>
      </header>

      {error && (
        <div className="p-3 rounded-sm bg-rose-950/40 border border-rose-800/70 text-stats-minus text-xs font-medium flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadData()}
            className="px-3 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700 text-stats-minus font-medium shrink-0 transition-colors cursor-pointer"
          >
            再試行
          </button>
        </div>
      )}

      {activeGames.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {activeGames.map((activeGame) => (
            <div
              key={activeGame.game_id}
              className="p-4 rounded-md bg-slate-surface border border-stats-accent/60 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-sm border border-stats-accent/60 bg-slate-bg text-stats-accent">
                  進行中の対局
                </span>
                <span className="text-xs text-stats-muted tabular-nums">
                  {formatJstMonthDayTime(activeGame.played_at)}
                </span>
              </div>
              <p className="text-sm font-semibold text-stats-text">
                {activeGame.rule_name_snapshot}
              </p>
              <div className="flex gap-2 pt-1">
                <Link
                  href={`/game?id=${activeGame.game_id}`}
                  className="flex-1 h-11 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-sm transition-colors flex items-center justify-center"
                >
                  対局を再開する
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => {
            setShowNewGameModal(true);
          }}
          className="h-16 sm:h-18 rounded-md bg-rose-700 hover:bg-rose-600 text-white font-bold text-lg sm:text-xl border border-rose-500/40 transition-colors flex items-center justify-center touch-manipulation cursor-pointer"
        >
          対局を始める
        </button>

        <Link
          href="/stats"
          className="h-13 sm:h-14 rounded-md bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-text font-semibold text-base transition-colors flex items-center justify-center"
        >
          成績を見る
        </Link>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/manage/rules"
            className="h-12 rounded-md bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-text font-medium text-sm transition-colors flex items-center justify-center"
          >
            ルール管理
          </Link>

          <Link
            href="/manage/groups"
            className="h-12 rounded-md bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-text font-medium text-sm transition-colors flex items-center justify-center"
          >
            グループ・メンバー
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/manage/system"
            className="h-12 rounded-md bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-text font-medium text-sm transition-colors flex items-center justify-center"
          >
            データ管理
          </Link>

          <Link
            href="/aggregate"
            className="h-12 rounded-md bg-slate-surface hover:bg-slate-elevated border border-slate-border text-stats-text font-medium text-sm transition-colors flex items-center justify-center"
          >
            合計集計
          </Link>
        </div>
      </div>

      {showNewGameModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-slate-surface border-t sm:border border-slate-border rounded-t-md sm:rounded-md p-4 sm:p-5 shadow-2xl flex flex-col gap-3.5 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-border pb-3">
              <h3 className="text-lg font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
                新規対局の開始
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                {selectedGroupId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetSetup();
                      setSwapSourceIdx(null);
                    }}
                    className="h-9 px-3 flex items-center justify-center rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-stats-muted hover:text-stats-text text-xs font-semibold leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    リセット
                  </button>
                )}
                <button
                  type="button"
                  aria-label="閉じる"
                  onClick={() => {
                    setShowNewGameModal(false);
                    setSwapSourceIdx(null);
                  }}
                  className="w-9 h-9 flex items-center justify-center rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-stats-muted hover:text-stats-text shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="text-sm font-semibold text-stats-muted block mb-1.5">
                  対局グループ
                </label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => handleGroupChange(e.target.value)}
                  className={`w-full h-11 bg-slate-bg border rounded-sm px-3 text-base font-medium focus:outline-none focus:border-stats-accent ${
                    !selectedGroupId
                      ? 'border-stats-accent/60 text-stats-muted'
                      : 'border-slate-border text-stats-text'
                  }`}
                >
                  <option value="">グループを選択してください</option>
                  {groups
                    .filter(
                      (g) => g.display_id !== 'free' && g.group_name !== 'フリー対局'
                    )
                    .map((g) => (
                      <option key={g.group_id} value={g.group_id}>
                        {g.group_name}
                      </option>
                    ))}
                  <option value="free">フリー対局</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-semibold text-stats-muted block mb-1.5">
                  対局ルール
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedRuleId}
                    disabled={!selectedGroupId}
                    onChange={(e) => setSelectedRuleId(e.target.value)}
                    className={`flex-1 min-w-0 h-11 bg-slate-bg border rounded-sm px-3 text-base font-medium focus:outline-none focus:border-stats-accent ${
                      !selectedGroupId
                        ? 'border-slate-border-subtle text-stats-muted/50 cursor-not-allowed'
                        : 'border-slate-border text-stats-text'
                    }`}
                  >
                    {!selectedGroupId && <option value="">先にグループを選択してください</option>}
                    {rules.map((r) => (
                      <option key={r.rule_id} value={r.rule_id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedRuleId}
                    onClick={() => {
                      const r = rules.find((item) => item.rule_id === selectedRuleId);
                      if (r) setDetailModalRule(r);
                    }}
                    title="ルール詳細を確認"
                    aria-label="ルール詳細を確認"
                    className={`w-11 h-11 shrink-0 rounded-sm border flex items-center justify-center transition-colors ${
                      selectedRuleId
                        ? 'bg-slate-elevated hover:bg-slate-border border-slate-border text-stats-accent cursor-pointer'
                        : 'bg-slate-bg border-slate-border-subtle text-stats-muted/40 cursor-not-allowed'
                    }`}
                  >
                    <Info className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <label htmlFor="game-pin" className="text-sm font-semibold text-stats-muted">
                  引き継ぎ用4桁PIN番号
                </label>
                <input
                  id="game-pin"
                  type="text"
                  pattern="[0-9]*"
                  inputMode="numeric"
                  maxLength={4}
                  value={gamePin}
                  onChange={(e) => setGamePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="1234"
                  className="w-28 h-11 bg-slate-bg border border-slate-border rounded-sm px-3 text-base text-center text-stats-text font-mono tabular-nums font-semibold tracking-widest focus:outline-none focus:border-stats-accent"
                />
              </div>
            </div>

            <div className="border-t border-slate-border-subtle pt-3">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-stats-muted">
                  対局者
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={!allSeatsSelected}
                    onClick={() => {
                      rotateSeats();
                      setSwapSourceIdx(null);
                    }}
                    title="座順を1席送り（東→南→西→北→東）"
                    aria-label="座順をローテーション"
                    className={`w-10 h-10 rounded-sm border flex items-center justify-center transition-colors ${
                      allSeatsSelected
                        ? 'bg-slate-elevated hover:bg-slate-border border-slate-border text-stats-accent cursor-pointer'
                        : 'bg-slate-bg border-slate-border-subtle text-stats-muted/40 cursor-not-allowed'
                    }`}
                  >
                    <RotateCw className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    disabled={!allSeatsSelected}
                    onClick={() => {
                      shuffleSeats();
                      setSwapSourceIdx(null);
                    }}
                    title="4名の座順をランダムにシャッフル"
                    aria-label="4名の座順をシャッフル"
                    className={`w-10 h-10 rounded-sm border flex items-center justify-center transition-colors ${
                      allSeatsSelected
                        ? 'bg-slate-elevated hover:bg-slate-border border-slate-border text-stats-accent cursor-pointer'
                        : 'bg-slate-bg border-slate-border-subtle text-stats-muted/40 cursor-not-allowed'
                    }`}
                  >
                    <Shuffle className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {!selectedGroupId ? (
                <div className="p-4 bg-slate-bg rounded-sm border border-slate-border text-center text-sm text-stats-muted">
                  対局グループを選択すると、メンバー選択肢が表示されます
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {['東家 (起家)', '南家', '西家', '北家'].map((seatLabel, idx) => {
                    const availableMembers = getAvailableMembersForSeat(idx);
                    const isDragging = dragSourceIdx === idx;
                    const isDropTarget = dropTargetIdx === idx;
                    const isSelected = swapSourceIdx === idx;

                    return (
                      <div
                        key={idx}
                        data-seat-idx={idx}
                        className={`flex flex-col gap-1.5 p-2.5 rounded-sm border transition-all ${
                          isDragging
                            ? 'opacity-40 border-stats-accent scale-[0.98]'
                            : isDropTarget
                            ? 'border-dashed border-stats-accent bg-slate-elevated scale-[1.01]'
                            : isSelected
                            ? 'border-stats-accent bg-slate-elevated'
                            : 'border-slate-border bg-slate-bg'
                        }`}
                      >
                        <div
                          onPointerDown={(e) => handlePointerDown(e, idx)}
                          onPointerMove={handlePointerMove}
                          onPointerUp={(e) => handlePointerUp(e, idx)}
                          onPointerCancel={handlePointerCancel}
                          className="h-7 flex items-center justify-between px-0.5 rounded-sm cursor-grab active:cursor-grabbing select-none touch-none hover:bg-slate-elevated/60 transition-colors"
                        >
                          <div className="flex items-center gap-1.5">
                            <GripVertical
                              className={`w-4 h-4 shrink-0 ${
                                isSelected ? 'text-stats-accent' : 'text-stats-muted'
                              }`}
                            />
                            <span
                              className={`text-sm font-semibold whitespace-nowrap ${
                                isSelected ? 'text-stats-accent' : 'text-stats-muted'
                              }`}
                            >
                              {seatLabel}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="text-[11px] text-stats-accent font-semibold bg-slate-bg border border-stats-accent/50 px-1.5 py-0.5 rounded-sm shrink-0">
                              入替元
                            </span>
                          )}
                        </div>

                        <select
                          value={selectedMembers[idx]}
                          onChange={(e) => {
                            const next = [...selectedMembers];
                            next[idx] = e.target.value;
                            setSelectedMembers(next);
                            setSwapSourceIdx(null);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          className={`w-full h-11 bg-slate-surface border rounded-sm px-2.5 text-base font-semibold focus:outline-none focus:border-stats-accent ${
                            selectedMembers[idx]
                              ? 'border-slate-border text-stats-text'
                              : 'border-slate-border-subtle text-stats-muted'
                          }`}
                        >
                          <option value="">選択してください</option>
                          {availableMembers.map((m) => (
                            <option key={m.member_id} value={m.member_id}>
                              {m.member_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-3 border-t border-slate-border">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!isReadyToCreate}
                  onClick={handleStartSimpleGame}
                  className={`flex-[2] h-12 rounded-sm text-sm font-semibold whitespace-nowrap transition-colors border ${
                    isReadyToCreate
                      ? 'bg-slate-elevated hover:bg-slate-border border-stats-accent/70 text-stats-accent cursor-pointer'
                      : 'bg-slate-bg text-stats-muted/50 border-slate-border-subtle cursor-not-allowed'
                  }`}
                >
                  結果のみ入力
                </button>
                <button
                  type="button"
                  disabled={creating || !isReadyToCreate}
                  onClick={handleCreateGame}
                  className={`flex-[3] h-12 rounded-sm text-base font-bold whitespace-nowrap transition-colors ${
                    isReadyToCreate && !creating
                      ? 'bg-rose-700 hover:bg-rose-600 text-white border border-rose-500/40 cursor-pointer'
                      : 'bg-slate-bg text-stats-muted/50 border border-slate-border-subtle cursor-not-allowed'
                  }`}
                >
                  {creating ? '作成中...' : '対局を作成して開始'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowNewGameModal(false)}
                className="w-full h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-sm font-medium transition-colors cursor-pointer"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}

      {showSimpleModal && (
        <SimpleGameInputModal
          isOpen={true}
          onClose={() => setShowSimpleModal(false)}
          groupId={simpleGameGroupId}
          ruleName={rules.find((r) => r.rule_id === selectedRuleId)?.name || '標準ルール'}
          ruleConfig={((rules.find((r) => r.rule_id === selectedRuleId)?.config_json as unknown as RuleConfig) || {}) as RuleConfig}
          players={selectedMembers.map((mId, idx) => {
            const mem = members.find((m) => m.member_id === mId);
            return {
              seat: idx + 1,
              memberId: mId,
              playerName: mem?.member_name || `P${idx + 1}`,
            };
          })}
          onPersist={persistSimpleGame}
        />
      )}

      {detailModalRule && (
        <RuleDetailModal
          ruleName={detailModalRule.name}
          config={detailModalRule.config_json as unknown as RuleConfig}
          isOfficial={detailModalRule.kind === 'official'}
          onClose={() => setDetailModalRule(null)}
        />
      )}
    </main>
  );
}

/**
 * 対局ルール管理画面 (/manage/rules)
 * ルール一覧、公式ルール複製・カスタムルール新規作成、アーカイブ
 * 
 * モーダル表示ロジックは src/components/manage/RuleEditModal.tsx に分離
 */

'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { RuleTemplateRow } from '@/types/database';
import { RuleDetailModal } from '@/components/RuleDetailModal';
import { RuleEditModal } from '@/components/manage/RuleEditModal';
import { AdminPinModal } from '@/components/manage/AdminPinModal';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { RuleConfig } from '@/types/mahjong';

export default function RulesManagePage() {
  const [rules, setRules] = useState<RuleTemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // 詳細確認モーダル状態
  const [detailModalRule, setDetailModalRule] = useState<RuleTemplateRow | null>(null);

  // ルール作成・編集モーダル状態
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalSourceRule, setModalSourceRule] = useState<RuleTemplateRow | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);

  // 管理者PIN認証モーダル
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void | Promise<void>) | null>(null);

  const executeWithAdminAuth = useCallback((action: () => void | Promise<void>) => {
    if (isAdminAuthenticated()) {
      action();
    } else {
      setPendingAction(() => action);
      setShowPinModal(true);
    }
  }, []);

  // データ読込
  const loadRules = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const { data, error } = await supabase
        .from('rule_templates')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) {
        setLoadError(`ルールデータの取得に失敗しました: ${error.message}`);
        return;
      }
      if (data) setRules(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ルールデータの取得に失敗しました';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const activeRules = rules.filter((r) => r.is_archived === 0);
  const archivedRules = rules.filter((r) => r.is_archived === 1);

  // 公式ルールから初期値をコピーして新規作成モーダルを開く
  const handleOpenDuplicate = (sourceRule: RuleTemplateRow) => {
    setModalSourceRule(sourceRule);
    setIsDuplicate(true);
    setShowCreateModal(true);
  };

  // 既存カスタムルールの編集モーダルを開く (バージョンv~ 自動付与)
  const handleOpenEdit = (targetRule: RuleTemplateRow) => {
    setModalSourceRule(targetRule);
    setIsDuplicate(false);
    setShowCreateModal(true);
  };

  // 復元
  const handleRestoreRule = async (rule: RuleTemplateRow) => {
    executeWithAdminAuth(async () => {
      try {
        const { error } = await supabase
          .from('rule_templates')
          .update({ is_archived: 0 })
          .eq('rule_id', rule.rule_id);

        if (error) throw new Error(error.message);
        await loadRules();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '復元に失敗しました';
        alert(msg);
      }
    });
  };

  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col gap-5 pb-12">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b border-slate-border pb-3">
        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          対局ルール管理
        </h1>

        <Link
          href="/"
          className="text-xs text-stats-muted hover:text-stats-text font-medium py-1.5 px-3 rounded-sm bg-slate-surface border border-slate-border hover:bg-slate-elevated transition-colors"
        >
          &larr; ホームへ
        </Link>
      </header>

      {loading ? (
        <div className="p-12 text-center text-stats-muted text-xs">
          ルールデータを読込中...
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {loadError && (
            <div className="p-3 rounded-md bg-rose-950/40 border border-rose-800/70 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-stats-minus">{loadError}</span>
              <button
                type="button"
                onClick={loadRules}
                className="px-2.5 py-1 rounded-sm bg-slate-surface hover:bg-slate-elevated border border-slate-border text-xs font-medium text-stats-text shrink-0 cursor-pointer"
              >
                再読み込み
              </button>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stats-muted tabular-nums">
              登録ルール一覧 ({activeRules.length}件)
            </span>

            {activeRules.length > 0 && (
              <button
                type="button"
                onClick={() => handleOpenDuplicate(activeRules[0])}
                className="py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
              >
                + 公式を複製して新規作成
              </button>
            )}
          </div>

          {/* ルールカード一覧 */}
          <div className="flex flex-col gap-2.5">
            {activeRules.map((r) => {
              const cfg = (r.config_json || {}) as unknown as Partial<RuleConfig>;
              const basic = cfg.basic || {};
              const detail = cfg.detail || {};

              return (
                <div
                  key={r.rule_id}
                  className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-sm border shrink-0 ${
                          r.kind === 'official'
                            ? 'bg-slate-bg text-stats-accent border-stats-accent/50'
                            : 'bg-slate-bg text-stats-ok border-stats-ok/50'
                        }`}
                      >
                        {r.kind === 'official' ? '公式ルール' : 'カスタム'}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-stats-text truncate">
                        {r.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDetailModalRule(r)}
                        className="px-2.5 py-1 rounded-sm bg-slate-elevated hover:bg-slate-border text-[11px] font-medium text-stats-accent border border-stats-accent/50 transition-colors cursor-pointer"
                      >
                        詳細確認
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDuplicate(r)}
                        className="px-2.5 py-1 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-[11px] font-medium text-stats-muted hover:text-stats-text transition-colors cursor-pointer"
                      >
                        複製
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2.5 border-t border-slate-border-subtle">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-stats-muted">配給原点 / 返し点</span>
                      <span className="font-semibold tabular-nums text-stats-text">
                        {(basic.init_score ?? 25000).toLocaleString()}点 / {(basic.return_score ?? 30000).toLocaleString()}点
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-stats-muted">順位ウマ</span>
                      <span className="font-semibold tabular-nums text-stats-text">
                        {Array.isArray(basic.uma) ? basic.uma.join(', ') : '50, 10, -10, -30'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-stats-muted">連荘条件</span>
                      <span className="font-semibold text-stats-text">
                        {detail.renchan_rule === 'agari'
                          ? '和了連荘'
                          : detail.renchan_rule === 'noten'
                          ? 'ノーテン連荘'
                          : detail.renchan_rule === 'south_noten'
                          ? '南場ノーテン連荘'
                          : 'テンパイ連荘'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-stats-muted">飛び終了</span>
                      <span className="font-semibold text-stats-text">
                        {detail.tobi_end === 'zero_or_less'
                          ? '0点以下で終了'
                          : detail.tobi_end === 'none'
                          ? 'トビなし'
                          : '0点未満で終了'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* アーカイブ済みルール */}
          {archivedRules.length > 0 && (
            <div className="pt-2 border-t border-slate-border flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowArchived(!showArchived)}
                className="text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
              >
                <span>非表示・アーカイブ済み ({archivedRules.length}件)</span>
                <span className="text-[11px]">{showArchived ? '閉じる' : '表示'}</span>
              </button>

              {showArchived && (
                <div className="flex flex-col gap-1.5 pl-2 border-l-2 border-slate-border">
                  {archivedRules.map((r) => (
                    <div
                      key={r.rule_id}
                      className="p-2.5 rounded-sm bg-slate-surface border border-slate-border flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-stats-muted line-through">
                        {r.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRestoreRule(r)}
                        className="px-2 py-0.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent/50 text-[11px] font-medium text-stats-accent transition-colors cursor-pointer"
                      >
                        復元する
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── モーダル: ルール新規作成・編集 ─── */}
      <RuleEditModal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setModalSourceRule(null);
        }}
        onSaved={loadRules}
        rules={rules}
        sourceRule={modalSourceRule}
        isDuplicate={isDuplicate}
      />

      {/* ─── 詳細確認モーダル ─── */}
      {detailModalRule && (
        <RuleDetailModal
          ruleName={detailModalRule.name}
          config={detailModalRule.config_json as unknown as RuleConfig}
          isOfficial={detailModalRule.kind === 'official'}
          onClose={() => setDetailModalRule(null)}
          onEdit={() => {
            const target = detailModalRule;
            setDetailModalRule(null);
            handleOpenEdit(target);
          }}
        />
      )}

      {/* 管理者PIN認証モーダル */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={() => {
          setShowPinModal(false);
          setPendingAction(null);
        }}
        onSuccess={() => {
          setShowPinModal(false);
          if (pendingAction) {
            pendingAction();
            setPendingAction(null);
          }
        }}
      />
    </main>
  );
}

/**
 * グループ新規作成・編集モーダル (GroupFormModal.tsx)
 *
 * グループ名・デフォルトルール・所属メンバー一括選択・即席新規メンバー追加（ドラフト方式）を提供。
 * 既存グループのアーカイブは onRequestArchive 経由で確認・PIN認証フローへ委譲する。
 */

'use client';

import React, { useMemo, useState } from 'react';
import { GroupRow, MemberRow, RuleTemplateRow } from '@/types/database';
import {
  ExistingMemberItem,
  MAX_GROUP_NAME_LENGTH,
  MAX_MEMBER_NAME_LENGTH,
  validateGroupInput,
  validateMemberInput,
} from '@/lib/mahjong/validation';

export interface GroupFormSubmitPayload {
  mode: 'create' | 'edit';
  groupId?: string;
  groupName: string;
  defaultRuleId: string;
  selectedExistingMemberIds: string[];
  newMembersToCreate: { memberName: string; isGuest: boolean }[];
}

export interface GroupFormModalProps {
  editingGroup: GroupRow | null;
  allGroups: GroupRow[];
  allMembers: MemberRow[];
  activeMembers: MemberRow[];
  rules: RuleTemplateRow[];
  initialMemberIds: string[];
  onClose: () => void;
  onSubmit: (payload: GroupFormSubmitPayload) => Promise<void>;
  onRequestArchive?: (group: GroupRow) => void;
}

interface DraftQuickMember {
  tempId: string;
  memberName: string;
  isGuest: boolean;
}

export const GroupFormModal: React.FC<GroupFormModalProps> = ({
  editingGroup,
  allGroups,
  allMembers,
  activeMembers,
  rules,
  initialMemberIds,
  onClose,
  onSubmit,
  onRequestArchive,
}) => {
  const activeRules = useMemo(
    () => rules.filter((r) => r.is_archived === 0),
    [rules]
  );

  const archivedCurrentRule = useMemo(() => {
    if (!editingGroup) return null;
    if (activeRules.some((r) => r.rule_id === editingGroup.default_rule_id)) {
      return null;
    }
    return rules.find((r) => r.rule_id === editingGroup.default_rule_id) ?? null;
  }, [activeRules, editingGroup, rules]);

  const [groupName, setGroupName] = useState(
    editingGroup ? editingGroup.group_name : ''
  );
  const [defaultRuleId, setDefaultRuleId] = useState(() => {
    if (editingGroup) return editingGroup.default_rule_id;
    return activeRules[0]?.rule_id || '';
  });
  const [selectedIds, setSelectedIds] = useState<string[]>(() => [
    ...initialMemberIds,
  ]);
  const [memberFilter, setMemberFilter] = useState('');
  const [draftQuickMembers, setDraftQuickMembers] = useState<DraftQuickMember[]>(
    []
  );
  const [quickName, setQuickName] = useState('');
  const [quickIsGuest, setQuickIsGuest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredChecklist = useMemo(() => {
    const query = memberFilter.trim().toLowerCase();
    const items: {
      id: string;
      name: string;
      isGuest: boolean;
      isDraft: boolean;
    }[] = [
      ...draftQuickMembers.map((dm) => ({
        id: dm.tempId,
        name: dm.memberName,
        isGuest: dm.isGuest,
        isDraft: true,
      })),
      ...activeMembers.map((m) => ({
        id: m.member_id,
        name: m.member_name,
        isGuest: m.is_guest === 1,
        isDraft: false,
      })),
    ];

    if (!query) return items;
    return items.filter((item) => item.name.toLowerCase().includes(query));
  }, [activeMembers, draftQuickMembers, memberFilter]);

  const toggleMember = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        return prev.includes(id) ? prev : [...prev, id];
      }
      return prev.filter((item) => item !== id);
    });
  };

  const handleQuickAdd = () => {
    const draftExistingItems: ExistingMemberItem[] = draftQuickMembers.map(
      (dm) => ({
        member_id: dm.tempId,
        member_name: dm.memberName,
      })
    );
    const validation = validateMemberInput(quickName, [
      ...allMembers,
      ...draftExistingItems,
    ]);
    if (!validation.valid) {
      setFormError(validation.error || 'メンバー名を確認してください');
      return;
    }

    const tempId = `draft_${crypto.randomUUID()}`;
    setFormError(null);
    setDraftQuickMembers((prev) => [
      {
        tempId,
        memberName: validation.trimmedName,
        isGuest: quickIsGuest,
      },
      ...prev,
    ]);
    setSelectedIds((prev) => [...prev, tempId]);
    setQuickName('');
    setQuickIsGuest(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const validation = validateGroupInput(
      groupName,
      allGroups,
      editingGroup?.group_id
    );
    if (!validation.valid) {
      setFormError(validation.error || '入力内容を確認してください');
      return;
    }
    if (!defaultRuleId) {
      setFormError('デフォルト対局ルールを選択してください');
      return;
    }

    const selectedExistingMemberIds = activeMembers
      .filter((m) => selectedSet.has(m.member_id))
      .map((m) => m.member_id);

    const newMembersToCreate = draftQuickMembers
      .filter((dm) => selectedSet.has(dm.tempId))
      .map((dm) => ({
        memberName: dm.memberName,
        isGuest: dm.isGuest,
      }));

    try {
      setSubmitting(true);
      setFormError(null);
      await onSubmit({
        mode: editingGroup ? 'edit' : 'create',
        groupId: editingGroup?.group_id,
        groupName: validation.trimmedName,
        defaultRuleId,
        selectedExistingMemberIds,
        newMembersToCreate,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'グループの保存に失敗しました';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-border pb-2.5">
          <h3 className="text-base font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
            {editingGroup ? 'グループ編集' : '新規グループ作成'}
          </h3>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-sm bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            ×
          </button>
        </div>

        {formError && (
          <div className="p-2.5 rounded-sm bg-rose-950/50 border border-rose-800/70 text-stats-minus text-xs font-medium">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="group-name-input"
              className="text-xs font-semibold text-stats-muted"
            >
              グループ名（{MAX_GROUP_NAME_LENGTH}文字以内）
            </label>
            <input
              id="group-name-input"
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              maxLength={MAX_GROUP_NAME_LENGTH}
              placeholder="例: 親族麻雀"
              className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-sm focus:outline-hidden focus:border-stats-accent"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="group-rule-select"
              className="text-xs font-semibold text-stats-muted"
            >
              デフォルト対局ルール
            </label>
            <select
              id="group-rule-select"
              value={defaultRuleId}
              onChange={(e) => setDefaultRuleId(e.target.value)}
              className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-xs focus:outline-hidden focus:border-stats-accent"
            >
              {archivedCurrentRule && (
                <option value={archivedCurrentRule.rule_id}>
                  (旧) {archivedCurrentRule.name}
                </option>
              )}
              {activeRules.length === 0 && !archivedCurrentRule && (
                <option value="">ルールが登録されていません</option>
              )}
              {activeRules.map((r) => (
                <option key={r.rule_id} value={r.rule_id}>
                  {r.name} ({r.kind === 'official' ? '公式' : 'カスタム'})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 pt-2 border-t border-slate-border-subtle">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stats-muted">
                所属メンバー一括選択
              </span>
              <span className="text-xs font-semibold text-stats-accent tabular-nums">
                選択中: {selectedIds.length}名
              </span>
            </div>

            <input
              type="text"
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              placeholder="メンバー名で絞り込み..."
              className="w-full h-9 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text text-xs focus:outline-hidden focus:border-stats-accent"
            />

            <div className="flex flex-col gap-1 max-h-40 overflow-y-auto p-2 rounded-sm bg-slate-bg border border-slate-border">
              {filteredChecklist.length === 0 ? (
                <div className="text-xs text-stats-muted p-2 text-center">
                  該当するメンバーがいません
                </div>
              ) : (
                filteredChecklist.map((item) => {
                  const isChecked = selectedSet.has(item.id);
                  return (
                    <label
                      key={item.id}
                      className="flex items-center justify-between gap-2 p-1.5 rounded-sm hover:bg-slate-elevated cursor-pointer text-xs text-stats-text"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            toggleMember(item.id, e.target.checked)
                          }
                          className="w-4 h-4 rounded-sm bg-slate-surface border-slate-border accent-stats-accent shrink-0"
                        />
                        <span className="truncate font-medium">
                          {item.name}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {item.isDraft && (
                          <span className="text-xs px-1.5 py-0.5 rounded-sm bg-slate-elevated border border-stats-accent/60 text-stats-accent">
                            新規
                          </span>
                        )}
                        {item.isGuest && (
                          <span className="text-xs px-1.5 py-0.5 rounded-sm bg-slate-surface border border-slate-border text-stats-muted">
                            ゲスト
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="p-2.5 rounded-sm bg-slate-bg border border-slate-border flex flex-col gap-2">
              <span className="text-xs font-medium text-stats-muted">
                未登録メンバーをその場で追加（保存時に確定）
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleQuickAdd();
                    }
                  }}
                  maxLength={MAX_MEMBER_NAME_LENGTH}
                  placeholder={`名前 (${MAX_MEMBER_NAME_LENGTH}文字以内)`}
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-sm bg-slate-surface border border-slate-border text-stats-text text-xs focus:outline-hidden focus:border-stats-accent"
                />
                <label className="flex items-center gap-1.5 text-xs text-stats-muted cursor-pointer shrink-0 select-none">
                  <input
                    type="checkbox"
                    checked={quickIsGuest}
                    onChange={(e) => setQuickIsGuest(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-sm bg-slate-surface border-slate-border accent-stats-accent"
                  />
                  <span>ゲスト</span>
                </label>
                <button
                  type="button"
                  onClick={handleQuickAdd}
                  disabled={submitting}
                  className="h-9 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  追加
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={submitting || !groupName.trim() || !defaultRuleId}
              className="h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent disabled:opacity-50 text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
            >
              {submitting
                ? '保存中...'
                : editingGroup
                ? '変更を保存'
                : '作成する'}
            </button>
          </div>

          {editingGroup && onRequestArchive && (
            <div className="pt-3 border-t border-slate-border">
              <button
                type="button"
                disabled={submitting}
                onClick={() => onRequestArchive(editingGroup)}
                className="w-full h-9 rounded-sm bg-slate-bg border border-slate-border hover:border-rose-800/70 hover:bg-rose-950/30 text-stats-muted hover:text-stats-minus text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                このグループを非表示にする（アーカイブ）
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

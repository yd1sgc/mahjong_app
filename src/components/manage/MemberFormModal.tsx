/**
 * メンバー新規追加・編集モーダル (MemberFormModal.tsx)
 *
 * メンバー名・ゲスト区分・所属グループ（複数選択可）の登録および編集を提供。
 * 新規登録時にも所属グループを同時指定可能。
 * 既存メンバーのアーカイブは onRequestArchive 経由で確認・PIN認証フローへ委譲する。
 */

'use client';

import React, { useMemo, useState } from 'react';
import { GroupRow, MemberRow } from '@/types/database';
import {
  MAX_MEMBER_NAME_LENGTH,
  validateMemberInput,
} from '@/lib/mahjong/validation';

export interface MemberFormSubmitPayload {
  mode: 'create' | 'edit';
  memberId?: string;
  memberName: string;
  isGuest: boolean;
  selectedGroupIds: string[];
}

export interface MemberFormModalProps {
  editingMember: MemberRow | null;
  allMembers: MemberRow[];
  activeGroups: GroupRow[];
  initialGroupIds: string[];
  onClose: () => void;
  onSubmit: (payload: MemberFormSubmitPayload) => Promise<void>;
  onRequestArchive?: (member: MemberRow) => void;
}

export const MemberFormModal: React.FC<MemberFormModalProps> = ({
  editingMember,
  allMembers,
  activeGroups,
  initialGroupIds,
  onClose,
  onSubmit,
  onRequestArchive,
}) => {
  const [memberName, setMemberName] = useState(
    editingMember ? editingMember.member_name : ''
  );
  const [isGuest, setIsGuest] = useState(
    editingMember ? editingMember.is_guest === 1 : false
  );
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(() => [
    ...initialGroupIds,
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedGroupSet = useMemo(
    () => new Set(selectedGroupIds),
    [selectedGroupIds]
  );

  const toggleGroup = (groupId: string, checked: boolean) => {
    setSelectedGroupIds((prev) => {
      if (checked) {
        return prev.includes(groupId) ? prev : [...prev, groupId];
      }
      return prev.filter((id) => id !== groupId);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const validation = validateMemberInput(
      memberName,
      allMembers,
      editingMember?.member_id
    );
    if (!validation.valid) {
      setFormError(validation.error || '入力内容を確認してください');
      return;
    }

    try {
      setSubmitting(true);
      setFormError(null);
      await onSubmit({
        mode: editingMember ? 'edit' : 'create',
        memberId: editingMember?.member_id,
        memberName: validation.trimmedName,
        isGuest,
        selectedGroupIds,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'メンバーの保存に失敗しました';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-border pb-2.5">
          <h3 className="text-base font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
            {editingMember ? 'メンバー編集' : '新規メンバー追加'}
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
              htmlFor="member-name-input"
              className="text-xs font-semibold text-stats-muted"
            >
              メンバー名（{MAX_MEMBER_NAME_LENGTH}文字以内）
            </label>
            <input
              id="member-name-input"
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              maxLength={MAX_MEMBER_NAME_LENGTH}
              placeholder="例: 佐藤"
              className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-sm focus:outline-hidden focus:border-stats-accent"
              autoFocus
            />
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer p-2.5 rounded-sm bg-slate-bg border border-slate-border hover:border-stats-accent/50 transition-colors">
            <input
              type="checkbox"
              checked={isGuest}
              onChange={(e) => setIsGuest(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded-sm bg-slate-surface border-slate-border accent-stats-accent shrink-0"
            />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-stats-text">
                外部参加者（ゲスト・臨時メンバー）
              </span>
              <span className="text-xs text-stats-muted leading-snug">
                チェックを外して所属グループを設定すると、過去の試合も含めて正規メンバー成績に合算されます
              </span>
            </div>
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-stats-muted">
              所属グループの選択（複数選択可）
            </span>
            {activeGroups.length === 0 ? (
              <div className="text-xs text-stats-muted p-3 bg-slate-bg rounded-sm border border-slate-border">
                登録されているグループはありません
              </div>
            ) : (
              <div className="flex flex-col gap-1 max-h-36 overflow-y-auto p-2 rounded-sm bg-slate-bg border border-slate-border">
                {activeGroups.map((g) => {
                  const isChecked = selectedGroupSet.has(g.group_id);
                  return (
                    <label
                      key={g.group_id}
                      className="flex items-center gap-2.5 p-1.5 rounded-sm hover:bg-slate-elevated cursor-pointer text-xs font-medium text-stats-text"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) =>
                          toggleGroup(g.group_id, e.target.checked)
                        }
                        className="w-4 h-4 rounded-sm bg-slate-surface border-slate-border accent-stats-accent shrink-0"
                      />
                      <span className="truncate">{g.group_name}</span>
                    </label>
                  );
                })}
              </div>
            )}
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
              disabled={submitting || !memberName.trim()}
              className="h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent disabled:opacity-50 text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
            >
              {submitting
                ? '保存中...'
                : editingMember
                ? '変更を保存'
                : '登録する'}
            </button>
          </div>

          {editingMember && onRequestArchive && (
            <div className="pt-3 border-t border-slate-border">
              <button
                type="button"
                disabled={submitting}
                onClick={() => onRequestArchive(editingMember)}
                className="w-full h-9 rounded-sm bg-slate-bg border border-slate-border hover:border-rose-800/70 hover:bg-rose-950/30 text-stats-muted hover:text-stats-minus text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                このメンバーを非表示にする
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

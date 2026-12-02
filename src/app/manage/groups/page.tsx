/**
 * グループ・メンバー管理画面 (/manage/groups)
 * メンバーCRUD（追加・名前変更・アーカイブ・復元）およびグループCRUD
 */

'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { MemberRow, GroupRow, RuleTemplateRow } from '@/types/database';
import {
  validateMemberInput,
  validateGroupInput,
  generateUniqueGroupDisplayId,
  MAX_MEMBER_NAME_LENGTH,
  MAX_GROUP_NAME_LENGTH,
} from '@/lib/mahjong/validation';
import { AdminPinModal } from '@/components/manage/AdminPinModal';
import { isAdminAuthenticated } from '@/lib/adminAuth';

interface GroupMembership {
  group_id: string;
  member_id: string;
}

export default function GroupsManagePage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [groupMemberships, setGroupMemberships] = useState<GroupMembership[]>([]);
  const [rules, setRules] = useState<RuleTemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMembersList, setShowMembersList] = useState(false);
  const [showArchivedMembers, setShowArchivedMembers] = useState(false);

  // メンバー追加モーダル
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberIsGuest, setNewMemberIsGuest] = useState(false);
  const [submittingMember, setSubmittingMember] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);

  // メンバー総合編集モーダル
  const [editingMember, setEditingMember] = useState<MemberRow | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberIsGuest, setEditMemberIsGuest] = useState(false);
  const [editMemberGroupIds, setEditMemberGroupIds] = useState<string[]>([]);
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // グループ作成モーダル
  const [showAddGroupModal, setShowAddGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedRuleId, setSelectedRuleId] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [submittingGroup, setSubmittingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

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
  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [
        { data: memData },
        { data: grpData },
        { data: gmData },
        { data: rData },
      ] = await Promise.all([
        supabase.from('members').select('*').order('member_name'),
        supabase.from('groups').select('*').eq('is_archived', 0),
        supabase.from('group_memberships').select('group_id, member_id'),
        supabase.from('rule_templates').select('*').eq('is_archived', 0),
      ]);

      if (memData) setMembers(memData);
      if (grpData) setGroups(grpData);
      if (gmData) setGroupMemberships(gmData as GroupMembership[]);
      if (rData) {
        setRules(rData);
        if (rData.length > 0) {
          setSelectedRuleId((prev) => prev || rData[0].rule_id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 有効メンバーとアーカイブ済みメンバーの分離
  const activeMembers = members.filter((m) => m.is_archived === 0);
  const archivedMembers = members.filter((m) => m.is_archived === 1);

  // 1. 新規メンバー登録
  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateMemberInput(newMemberName, members);
    if (!validation.valid) {
      setMemberError(validation.error || '入力内容を確認してください');
      return;
    }
    const trimmed = validation.trimmedName;

    try {
      setSubmittingMember(true);
      setMemberError(null);

      const { error } = await supabase.from('members').insert({
        member_id: crypto.randomUUID(),
        member_name: trimmed,
        is_guest: newMemberIsGuest ? 1 : 0,
        is_archived: 0,
      });

      if (error) throw new Error(error.message);

      setNewMemberName('');
      setNewMemberIsGuest(false);
      setShowAddMemberModal(false);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '登録に失敗しました';
      setMemberError(msg);
    } finally {
      setSubmittingMember(false);
    }
  };

  // 2. メンバー編集モーダルを開く
  const openEditModal = (member: MemberRow) => {
    setEditingMember(member);
    setEditMemberName(member.member_name);
    setEditMemberIsGuest(member.is_guest === 1);
    const currentGroups = groupMemberships
      .filter((gm) => gm.member_id === member.member_id)
      .map((gm) => gm.group_id);
    setEditMemberGroupIds(currentGroups);
    setEditError(null);
  };

  // 3. メンバー編集の保存（名前・ゲスト設定・所属グループ）
  const handleSaveMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    const validation = validateMemberInput(editMemberName, members, editingMember.member_id);
    if (!validation.valid) {
      setEditError(validation.error || '入力内容を確認してください');
      return;
    }
    const trimmed = validation.trimmedName;

    executeWithAdminAuth(async () => {
      try {
        setSubmittingEdit(true);
        setEditError(null);

        // (1) members テーブル更新 (名前、ゲストフラグ)
        const { error: memErr } = await supabase
          .from('members')
          .update({
            member_name: trimmed,
            is_guest: editMemberIsGuest ? 1 : 0,
          })
          .eq('member_id', editingMember.member_id);

        if (memErr) throw new Error(memErr.message);

        // (2) group_memberships テーブル同期
        const { error: delErr } = await supabase
          .from('group_memberships')
          .delete()
          .eq('member_id', editingMember.member_id);

        if (delErr) throw new Error(delErr.message);

        if (editMemberGroupIds.length > 0) {
          const inserts = editMemberGroupIds.map((gId) => ({
            group_id: gId,
            member_id: editingMember.member_id,
          }));
          const { error: insErr } = await supabase
            .from('group_memberships')
            .insert(inserts);

          if (insErr) throw new Error(insErr.message);
        }

        setEditingMember(null);
        await loadData();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '更新に失敗しました';
        setEditError(msg);
      } finally {
        setSubmittingEdit(false);
      }
    });
  };

  // 4. 編集モーダル内からのアーカイブ（非表示化）
  const handleArchiveFromModal = async () => {
    if (!editingMember) return;
    if (
      !confirm(
        `「${editingMember.member_name}」を非表示（アーカイブ）にしますか？\n過去の対局成績は保持されます。`
      )
    ) {
      return;
    }

    executeWithAdminAuth(async () => {
      try {
        setSubmittingEdit(true);
        const { error } = await supabase
          .from('members')
          .update({ is_archived: 1 })
          .eq('member_id', editingMember.member_id);

        if (error) throw new Error(error.message);

        setEditingMember(null);
        await loadData();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'アーカイブに失敗しました';
        alert(msg);
      } finally {
        setSubmittingEdit(false);
      }
    });
  };

  // 3. メンバーアーカイブ（論理削除）
  const handleArchiveMember = async (member: MemberRow) => {
    if (!confirm(`「${member.member_name}」をアーカイブ（非表示）にしますか？\n過去の対局成績は保持されます。`)) {
      return;
    }

    executeWithAdminAuth(async () => {
      try {
        const { error } = await supabase
          .from('members')
          .update({ is_archived: 1 })
          .eq('member_id', member.member_id);

        if (error) throw new Error(error.message);
        await loadData();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'アーカイブに失敗しました';
        alert(msg);
      }
    });
  };

  // 4. メンバー復元
  const handleRestoreMember = async (member: MemberRow) => {
    executeWithAdminAuth(async () => {
      try {
        const { error } = await supabase
          .from('members')
          .update({ is_archived: 0 })
          .eq('member_id', member.member_id);

        if (error) throw new Error(error.message);
        await loadData();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '復元に失敗しました';
        alert(msg);
      }
    });
  };

  // 5. 新規グループ作成
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateGroupInput(newGroupName, groups);
    if (!validation.valid) {
      setGroupError(validation.error || '入力内容を確認してください');
      return;
    }
    const trimmed = validation.trimmedName;

    if (!selectedRuleId) {
      setGroupError('デフォルトルールを選択してください');
      return;
    }

    try {
      setSubmittingGroup(true);
      setGroupError(null);

      const newGroupId = crypto.randomUUID();
      const displayId = generateUniqueGroupDisplayId(
        trimmed,
        groups.map((g) => g.display_id),
        newGroupId
      );

      // (1) groups レコード作成
      const { error: gErr } = await supabase.from('groups').insert({
        group_id: newGroupId,
        display_id: displayId,
        group_name: trimmed,
        default_rule_id: selectedRuleId,
        is_archived: 0,
      });

      if (gErr) throw new Error(gErr.message);

      // (2) group_memberships レコード作成
      if (selectedMemberIds.length > 0) {
        const memberships = selectedMemberIds.map((mId) => ({
          group_id: newGroupId,
          member_id: mId,
        }));
        const { error: mErr } = await supabase.from('group_memberships').insert(memberships);
        if (mErr) throw new Error(mErr.message);
      }

      setNewGroupName('');
      setSelectedMemberIds([]);
      setShowAddGroupModal(false);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'グループ作成に失敗しました';
      setGroupError(msg);
    } finally {
      setSubmittingGroup(false);
    }
  };

  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col gap-5 pb-12">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b border-slate-border pb-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5">
            グループ・メンバー管理
          </h1>
          <p className="text-xs text-stats-muted mt-1 pl-3">
            対局参加メンバーおよびグループの登録・変更
          </p>
        </div>

        <Link
          href="/"
          className="text-xs text-stats-muted hover:text-stats-text font-medium py-1.5 px-3 rounded-sm bg-slate-surface border border-slate-border hover:bg-slate-elevated transition-colors"
        >
          &larr; ホームへ
        </Link>
      </header>

      {loading ? (
        <div className="p-12 text-center text-stats-muted text-xs">
          データを読込中...
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* ─── セクション1: メンバー管理 ─── */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
                  プレイヤーメンバー
                </h2>
                <span className="text-xs text-stats-muted pl-3 tabular-nums">
                  登録済み: {activeMembers.length}名
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMemberError(null);
                  setNewMemberName('');
                  setNewMemberIsGuest(false);
                  setShowAddMemberModal(true);
                }}
                className="py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
              >
                + メンバーを追加
              </button>
            </div>

            {/* アコーディオン開閉トグルボタン */}
            <button
              type="button"
              onClick={() => setShowMembersList(!showMembersList)}
              className="w-full p-3 rounded-md bg-slate-surface hover:bg-slate-elevated border border-slate-border flex items-center justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-stats-text tabular-nums">
                  メンバー一覧 ({activeMembers.length}名)
                </span>
                <span className="text-[11px] text-stats-muted">
                  {showMembersList ? '折りたたむ' : '展開して表示・編集'}
                </span>
              </div>
              <span className="text-xs font-medium text-stats-accent">
                {showMembersList ? '閉じる' : '表示する'}
              </span>
            </button>

            {/* 有効メンバー一覧 */}
            {showMembersList && (
              <div className="flex flex-col gap-2">
                {activeMembers.length === 0 ? (
                  <div className="p-6 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
                    登録されているメンバーはいません。「+ メンバーを追加」から登録してください。
                  </div>
                ) : (
                  activeMembers.map((m) => {
                    const memberGroupNames = groupMemberships
                      .filter((gm) => gm.member_id === m.member_id)
                      .map((gm) => groups.find((g) => g.group_id === gm.group_id))
                      .filter(
                        (g): g is GroupRow =>
                          Boolean(g) &&
                          g!.display_id !== 'free' &&
                          g!.group_name !== 'フリー対局'
                      )
                      .map((g) => g.group_name);

                    return (
                      <div
                        key={m.member_id}
                        className="p-3 rounded-md bg-slate-surface border border-slate-border flex items-center justify-between gap-2"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-stats-text truncate">
                              {m.member_name}
                            </span>
                            {m.is_guest === 1 && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-sm bg-slate-bg text-stats-muted border border-slate-border shrink-0">
                                ゲスト
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 flex-wrap">
                            {memberGroupNames.length > 0 ? (
                              memberGroupNames.map((name) => (
                                <span
                                  key={name}
                                  className="text-[10px] font-medium px-1.5 py-0.5 rounded-sm bg-slate-bg text-stats-accent border border-stats-accent/40"
                                >
                                  {name}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-stats-muted">
                                未所属
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="shrink-0 py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-xs font-medium text-stats-text transition-colors cursor-pointer"
                        >
                          編集
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* アーカイブ済みメンバー */}
            {archivedMembers.length > 0 && (
              <div className="pt-2 border-t border-slate-border flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setShowArchivedMembers(!showArchivedMembers)}
                  className="text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
                >
                  <span>非表示・アーカイブ済み ({archivedMembers.length}名)</span>
                  <span className="text-[11px]">{showArchivedMembers ? '閉じる' : '表示'}</span>
                </button>

                {showArchivedMembers && (
                  <div className="flex flex-col gap-1.5 pl-2 border-l-2 border-slate-border">
                    {archivedMembers.map((m) => (
                      <div
                        key={m.member_id}
                        className="p-2.5 rounded-sm bg-slate-surface border border-slate-border flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-stats-muted line-through">
                          {m.member_name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRestoreMember(m)}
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
          </section>

          {/* ─── セクション2: グループ管理 ─── */}
          <section className="flex flex-col gap-3 pt-4 border-t border-slate-border">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
                  対局グループ
                </h2>
                <span className="text-xs text-stats-muted pl-3 tabular-nums">
                  登録グループ: {groups.length}件
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setGroupError(null);
                  setNewGroupName('');
                  setSelectedMemberIds([]);
                  setShowAddGroupModal(true);
                }}
                className="py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border text-stats-text font-medium text-xs transition-colors border border-slate-border cursor-pointer"
              >
                + グループを作成
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {groups.map((g) => (
                <div
                  key={g.group_id}
                  className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm sm:text-base font-bold text-stats-text">
                      {g.group_name}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-sm bg-slate-bg border border-slate-border text-stats-muted">
                      ID: {g.display_id}
                    </span>
                  </div>

                  <div className="text-xs text-stats-muted">
                    <span>
                      全登録メンバー（{activeMembers.length}名）が利用可能
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ─── モーダル: メンバー追加 ─── */}
      {showAddMemberModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-xl">
            <h3 className="text-base font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
              新規メンバー追加
            </h3>

            {memberError && (
              <div className="p-2.5 rounded-sm bg-rose-950/50 border border-rose-800/70 text-stats-minus text-xs font-medium">
                {memberError}
              </div>
            )}

            <form onSubmit={handleAddMember} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stats-muted">
                  メンバー名（表示名）
                </label>
                <input
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  maxLength={MAX_MEMBER_NAME_LENGTH}
                  placeholder="例: 佐藤"
                  className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-sm focus:outline-hidden focus:border-stats-accent"
                  autoFocus
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newMemberIsGuest}
                  onChange={(e) => setNewMemberIsGuest(e.target.checked)}
                  className="w-4 h-4 rounded-sm bg-slate-bg border-slate-border accent-stats-accent"
                />
                <span className="text-xs text-stats-text">
                  外部参加者（ゲスト・臨時メンバー）
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={submittingMember || !newMemberName.trim()}
                  className="h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent disabled:opacity-50 text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
                >
                  {submittingMember ? '保存中...' : '登録する'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── モーダル: メンバー総合編集 ─── */}
      {editingMember && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-border pb-2.5">
              <h3 className="text-base font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
                メンバー編集
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="w-7 h-7 flex items-center justify-center rounded-sm bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium cursor-pointer"
              >
                ✕
              </button>
            </div>

            {editError && (
              <div className="p-2.5 rounded-sm bg-rose-950/50 border border-rose-800/70 text-stats-minus text-xs font-medium">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveMemberEdit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stats-muted">
                  メンバー名（表示名）
                </label>
                <input
                  type="text"
                  value={editMemberName}
                  onChange={(e) => setEditMemberName(e.target.value)}
                  maxLength={MAX_MEMBER_NAME_LENGTH}
                  className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-sm focus:outline-hidden focus:border-stats-accent"
                  autoFocus
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer p-2.5 rounded-sm bg-slate-bg border border-slate-border hover:border-stats-accent/50 transition-colors">
                <input
                  type="checkbox"
                  checked={editMemberIsGuest}
                  onChange={(e) => setEditMemberIsGuest(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded-sm bg-slate-surface border-slate-border accent-stats-accent"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold text-stats-text">
                    外部参加者（ゲスト・臨時メンバー）
                  </span>
                  <span className="text-[11px] text-stats-muted leading-tight">
                    ※チェックを外して所属グループを設定すると、過去にゲストとして打った試合も含めて正規メンバー成績に合算されます
                  </span>
                </div>
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stats-muted">
                  所属グループの選択（複数選択可）
                </label>
                {groups.filter(
                  (g) => g.display_id !== 'free' && g.group_name !== 'フリー対局'
                ).length === 0 ? (
                  <div className="text-xs text-stats-muted p-3 bg-slate-bg rounded-sm border border-slate-border">
                    登録されているグループはありません
                  </div>
                ) : (
                  <div className="flex flex-col gap-1 max-h-36 overflow-y-auto p-2 rounded-sm bg-slate-bg border border-slate-border">
                    {groups
                      .filter(
                        (g) =>
                          g.display_id !== 'free' && g.group_name !== 'フリー対局'
                      )
                      .map((g) => {
                        const isChecked = editMemberGroupIds.includes(g.group_id);
                        return (
                          <label
                            key={g.group_id}
                            className="flex items-center gap-2.5 p-1.5 rounded-sm hover:bg-slate-elevated cursor-pointer text-xs font-medium text-stats-text"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEditMemberGroupIds((prev) => [
                                    ...prev,
                                    g.group_id,
                                  ]);
                                } else {
                                  setEditMemberGroupIds((prev) =>
                                    prev.filter((id) => id !== g.group_id)
                                  );
                                }
                              }}
                              className="w-4 h-4 rounded-sm bg-slate-surface border-slate-border accent-stats-accent"
                            />
                            <span>{g.group_name}</span>
                          </label>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit || !editMemberName.trim()}
                  className="h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent disabled:opacity-50 text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
                >
                  {submittingEdit ? '保存中...' : '変更を保存'}
                </button>
              </div>

              <div className="pt-3 border-t border-slate-border flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={handleArchiveFromModal}
                  disabled={submittingEdit}
                  className="w-full h-9 rounded-sm bg-slate-bg border border-slate-border hover:border-rose-800/70 hover:bg-rose-950/30 text-stats-muted hover:text-stats-minus text-xs font-medium transition-colors cursor-pointer"
                >
                  このメンバーを非表示にする
                </button>
                <span className="text-[11px] text-stats-muted text-center">
                  ※過去の対局成績は保持され、いつでも復元できます
                </span>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── モーダル: グループ作成 ─── */}
      {showAddGroupModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-xl">
            <h3 className="text-base font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
              新規グループ作成
            </h3>

            {groupError && (
              <div className="p-2.5 rounded-sm bg-rose-950/50 border border-rose-800/70 text-stats-minus text-xs font-medium">
                {groupError}
              </div>
            )}

            <form onSubmit={handleCreateGroup} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stats-muted">
                  グループ名
                </label>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  maxLength={MAX_GROUP_NAME_LENGTH}
                  placeholder="例: 親族麻雀部"
                  className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-sm focus:outline-hidden focus:border-stats-accent"
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-stats-muted">
                  デフォルト対局ルール
                </label>
                <select
                  value={selectedRuleId}
                  onChange={(e) => setSelectedRuleId(e.target.value)}
                  className="w-full h-10 px-3 rounded-sm bg-slate-bg border border-slate-border text-stats-text font-medium text-xs focus:outline-hidden focus:border-stats-accent"
                >
                  {rules.map((r) => (
                    <option key={r.rule_id} value={r.rule_id}>
                      {r.name} ({r.kind === 'official' ? '公式' : 'カスタム'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddGroupModal(false)}
                  className="h-10 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={submittingGroup || !newGroupName.trim()}
                  className="h-10 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent disabled:opacity-50 text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
                >
                  {submittingGroup ? '作成中...' : '作成する'}
                </button>
              </div>
            </form>
          </div>
        </div>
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

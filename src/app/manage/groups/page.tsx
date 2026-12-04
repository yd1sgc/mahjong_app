/**
 * グループ・メンバー管理画面 (/manage/groups)
 * 対局グループ優先タブ構成・一括所属設定・検索/絞り込み・確認＋PIN認証付きアーカイブ/復元
 */

'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/supabasePagination';
import { GroupRow, MemberRow, RuleTemplateRow } from '@/types/database';
import { generateUniqueGroupDisplayId } from '@/lib/mahjong/validation';
import {
  computeMembershipDiff,
  filterMembers,
  GroupMembershipItem,
  isFreeGroup,
} from '@/lib/mahjong/groupManagement';
import { AdminPinModal } from '@/components/manage/AdminPinModal';
import {
  GroupFormModal,
  GroupFormSubmitPayload,
} from '@/components/manage/GroupFormModal';
import {
  MemberFormModal,
  MemberFormSubmitPayload,
} from '@/components/manage/MemberFormModal';
import { isAdminAuthenticated } from '@/lib/adminAuth';

interface ConfirmDialogState {
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
}

const GROUP_MEMBER_PREVIEW_LIMIT = 5;

export default function GroupsManagePage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [groupMemberships, setGroupMemberships] = useState<
    GroupMembershipItem[]
  >([]);
  const [rules, setRules] = useState<RuleTemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'groups' | 'members'>('groups');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberGroupFilter, setMemberGroupFilter] = useState('all');
  const [showArchivedGroups, setShowArchivedGroups] = useState(false);
  const [showArchivedMembers, setShowArchivedMembers] = useState(false);

  // モーダル状態（null = 閉じている, { target: null } = 新規作成, { target: Row } = 編集）
  const [groupModalState, setGroupModalState] = useState<{
    target: GroupRow | null;
  } | null>(null);
  const [memberModalState, setMemberModalState] = useState<{
    target: MemberRow | null;
  } | null>(null);

  // 確認ダイアログ & 管理者PINモーダル
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(
    null
  );
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const pinResolveRef = useRef<((authenticated: boolean) => void) | null>(null);

  const requestAdminAuth = useCallback((): Promise<boolean> => {
    if (isAdminAuthenticated()) {
      return Promise.resolve(true);
    }
    if (pinResolveRef.current) {
      pinResolveRef.current(false);
      pinResolveRef.current = null;
    }
    return new Promise<boolean>((resolve) => {
      pinResolveRef.current = resolve;
      setShowPinModal(true);
    });
  }, []);

  const handlePinSuccess = () => {
    setShowPinModal(false);
    const resolve = pinResolveRef.current;
    pinResolveRef.current = null;
    resolve?.(true);
  };

  const handlePinClose = () => {
    setShowPinModal(false);
    const resolve = pinResolveRef.current;
    pinResolveRef.current = null;
    resolve?.(false);
  };

  // データ全件読込（アーカイブ含む・決定的順序）
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);

      const [memData, grpData, gmData, ruleData] = await Promise.all([
        fetchAllRows<MemberRow>((from, to) =>
          supabase
            .from('members')
            .select('*')
            .order('member_name', { ascending: true })
            .order('member_id', { ascending: true })
            .range(from, to)
        ),
        fetchAllRows<GroupRow>((from, to) =>
          supabase
            .from('groups')
            .select('*')
            .order('created_at', { ascending: true })
            .order('group_id', { ascending: true })
            .range(from, to)
        ),
        fetchAllRows<GroupMembershipItem>((from, to) =>
          supabase
            .from('group_memberships')
            .select('group_id, member_id')
            .order('group_id', { ascending: true })
            .order('member_id', { ascending: true })
            .range(from, to)
        ),
        fetchAllRows<RuleTemplateRow>((from, to) =>
          supabase
            .from('rule_templates')
            .select('*')
            .order('created_at', { ascending: true })
            .order('rule_id', { ascending: true })
            .range(from, to)
        ),
      ]);

      setMembers(memData);
      setGroups(grpData);
      setGroupMemberships(gmData);
      setRules(ruleData);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'データの取得に失敗しました';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 派生データ
  const activeMembers = useMemo(
    () => members.filter((m) => m.is_archived === 0),
    [members]
  );
  const archivedMembers = useMemo(
    () => members.filter((m) => m.is_archived === 1),
    [members]
  );
  const activeGroups = useMemo(
    () => groups.filter((g) => g.is_archived === 0 && !isFreeGroup(g)),
    [groups]
  );
  const archivedGroups = useMemo(
    () => groups.filter((g) => g.is_archived === 1 && !isFreeGroup(g)),
    [groups]
  );

  const activeMemberMap = useMemo(() => {
    const map = new Map<string, MemberRow>();
    for (const m of activeMembers) {
      map.set(m.member_id, m);
    }
    return map;
  }, [activeMembers]);

  const activeGroupMap = useMemo(() => {
    const map = new Map<string, GroupRow>();
    for (const g of activeGroups) {
      map.set(g.group_id, g);
    }
    return map;
  }, [activeGroups]);

  const activeGroupIdSet = useMemo(
    () => new Set(activeGroups.map((g) => g.group_id)),
    [activeGroups]
  );

  const ruleNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rules) {
      map.set(r.rule_id, r.name);
    }
    return map;
  }, [rules]);

  const membersByGroupId = useMemo(() => {
    const map = new Map<string, MemberRow[]>();
    for (const ms of groupMemberships) {
      const member = activeMemberMap.get(ms.member_id);
      if (!member) continue;
      let list = map.get(ms.group_id);
      if (!list) {
        list = [];
        map.set(ms.group_id, list);
      }
      list.push(member);
    }
    return map;
  }, [activeMemberMap, groupMemberships]);

  const groupsByMemberId = useMemo(() => {
    const map = new Map<string, GroupRow[]>();
    for (const ms of groupMemberships) {
      const group = activeGroupMap.get(ms.group_id);
      if (!group) continue;
      let list = map.get(ms.member_id);
      if (!list) {
        list = [];
        map.set(ms.member_id, list);
      }
      list.push(group);
    }
    return map;
  }, [activeGroupMap, groupMemberships]);

  const filteredMembers = useMemo(
    () =>
      filterMembers(
        activeMembers,
        groupMemberships,
        activeGroupIdSet,
        memberSearch,
        memberGroupFilter
      ),
    [
      activeGroupIdSet,
      activeMembers,
      groupMemberships,
      memberGroupFilter,
      memberSearch,
    ]
  );

  // グループ作成・編集の保存
  const handleGroupSubmit = async (payload: GroupFormSubmitPayload) => {
    setActionError(null);

    if (payload.mode === 'edit') {
      const authed = await requestAdminAuth();
      if (!authed) return;
    }

    try {
      const createdMemberIds: string[] = [];
      if (payload.newMembersToCreate.length > 0) {
        const newMembersRows = payload.newMembersToCreate.map((nm) => {
          const memberId = crypto.randomUUID();
          createdMemberIds.push(memberId);
          return {
            member_id: memberId,
            member_name: nm.memberName,
            is_guest: nm.isGuest ? 1 : 0,
            is_archived: 0,
          };
        });
        const { error: memInsErr } = await supabase
          .from('members')
          .insert(newMembersRows);
        if (memInsErr) throw new Error(memInsErr.message);
      }

      if (payload.mode === 'create') {
        const newGroupId = crypto.randomUUID();
        const displayId = generateUniqueGroupDisplayId(
          payload.groupName,
          groups.map((g) => g.display_id),
          newGroupId
        );

        const { error: grpErr } = await supabase.from('groups').insert({
          group_id: newGroupId,
          display_id: displayId,
          group_name: payload.groupName,
          default_rule_id: payload.defaultRuleId,
          is_archived: 0,
        });
        if (grpErr) throw new Error(grpErr.message);

        const targetMemberIds = Array.from(
          new Set([...payload.selectedExistingMemberIds, ...createdMemberIds])
        );
        if (targetMemberIds.length > 0) {
          const { error: msErr } = await supabase
            .from('group_memberships')
            .insert(
              targetMemberIds.map((mId) => ({
                group_id: newGroupId,
                member_id: mId,
              }))
            );
          if (msErr) throw new Error(msErr.message);
        }
      } else {
        const groupId = payload.groupId;
        if (!groupId) throw new Error('対象グループIDが不明です');

        const { error: grpUpdErr } = await supabase
          .from('groups')
          .update({
            group_name: payload.groupName,
            default_rule_id: payload.defaultRuleId,
          })
          .eq('group_id', groupId);
        if (grpUpdErr) throw new Error(grpUpdErr.message);

        const currentMemberIds = groupMemberships
          .filter((gm) => gm.group_id === groupId)
          .map((gm) => gm.member_id);
        const editableScopeIds = activeMembers.map((m) => m.member_id);
        const diff = computeMembershipDiff(
          currentMemberIds,
          payload.selectedExistingMemberIds,
          editableScopeIds
        );

        if (diff.toRemove.length > 0) {
          const { error: delErr } = await supabase
            .from('group_memberships')
            .delete()
            .eq('group_id', groupId)
            .in('member_id', diff.toRemove);
          if (delErr) throw new Error(delErr.message);
        }

        const toInsertIds = Array.from(
          new Set([...diff.toAdd, ...createdMemberIds])
        );
        if (toInsertIds.length > 0) {
          const { error: insErr } = await supabase
            .from('group_memberships')
            .insert(
              toInsertIds.map((mId) => ({
                group_id: groupId,
                member_id: mId,
              }))
            );
          if (insErr) throw new Error(insErr.message);
        }
      }

      setGroupModalState(null);
      await loadData();
    } catch (err: unknown) {
      await loadData();
      throw err;
    }
  };

  // メンバー新規追加・編集の保存
  const handleMemberSubmit = async (payload: MemberFormSubmitPayload) => {
    setActionError(null);

    if (payload.mode === 'edit') {
      const authed = await requestAdminAuth();
      if (!authed) return;
    }

    try {
      if (payload.mode === 'create') {
        const newMemberId = crypto.randomUUID();
        const { error: memErr } = await supabase.from('members').insert({
          member_id: newMemberId,
          member_name: payload.memberName,
          is_guest: payload.isGuest ? 1 : 0,
          is_archived: 0,
        });
        if (memErr) throw new Error(memErr.message);

        if (payload.selectedGroupIds.length > 0) {
          const uniqueGroupIds = Array.from(new Set(payload.selectedGroupIds));
          const { error: msErr } = await supabase
            .from('group_memberships')
            .insert(
              uniqueGroupIds.map((gId) => ({
                group_id: gId,
                member_id: newMemberId,
              }))
            );
          if (msErr) throw new Error(msErr.message);
        }
      } else {
        const memberId = payload.memberId;
        if (!memberId) throw new Error('対象メンバーIDが不明です');

        const { error: memUpdErr } = await supabase
          .from('members')
          .update({
            member_name: payload.memberName,
            is_guest: payload.isGuest ? 1 : 0,
          })
          .eq('member_id', memberId);
        if (memUpdErr) throw new Error(memUpdErr.message);

        const currentGroupIds = groupMemberships
          .filter((gm) => gm.member_id === memberId)
          .map((gm) => gm.group_id);
        const editableScopeIds = activeGroups.map((g) => g.group_id);
        const diff = computeMembershipDiff(
          currentGroupIds,
          payload.selectedGroupIds,
          editableScopeIds
        );

        if (diff.toRemove.length > 0) {
          const { error: delErr } = await supabase
            .from('group_memberships')
            .delete()
            .eq('member_id', memberId)
            .in('group_id', diff.toRemove);
          if (delErr) throw new Error(delErr.message);
        }

        if (diff.toAdd.length > 0) {
          const { error: insErr } = await supabase
            .from('group_memberships')
            .insert(
              diff.toAdd.map((gId) => ({
                group_id: gId,
                member_id: memberId,
              }))
            );
          if (insErr) throw new Error(insErr.message);
        }
      }

      setMemberModalState(null);
      await loadData();
    } catch (err: unknown) {
      await loadData();
      throw err;
    }
  };

  // アーカイブ・復元の共通確認＋PIN認証フロー
  const runProtectedArchiveAction = async (
    table: 'groups' | 'members',
    targetId: string,
    nextArchived: 0 | 1,
    closeModalOnSuccess?: () => void
  ) => {
    setActionError(null);
    const authed = await requestAdminAuth();
    if (!authed) return;

    try {
      const { error } =
        table === 'groups'
          ? await supabase
              .from('groups')
              .update({ is_archived: nextArchived })
              .eq('group_id', targetId)
          : await supabase
              .from('members')
              .update({ is_archived: nextArchived })
              .eq('member_id', targetId);
      if (error) throw new Error(error.message);

      closeModalOnSuccess?.();
      await loadData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : '状態の更新に失敗しました';
      setActionError(msg);
      await loadData();
    }
  };

  const requestArchiveGroup = (group: GroupRow) => {
    setConfirmDialog({
      title: 'グループの非表示',
      message: `「${group.group_name}」を非表示（アーカイブ）にしますか？\n過去の対局成績は保持されます。`,
      onConfirm: () =>
        runProtectedArchiveAction('groups', group.group_id, 1, () =>
          setGroupModalState(null)
        ),
    });
  };

  const requestRestoreGroup = (group: GroupRow) => {
    setConfirmDialog({
      title: 'グループの復元',
      message: `「${group.group_name}」を復元して一覧に再表示しますか？`,
      onConfirm: () =>
        runProtectedArchiveAction('groups', group.group_id, 0),
    });
  };

  const requestArchiveMember = (member: MemberRow) => {
    setConfirmDialog({
      title: 'メンバーの非表示',
      message: `「${member.member_name}」を非表示（アーカイブ）にしますか？\n過去の対局成績は保持されます。`,
      onConfirm: () =>
        runProtectedArchiveAction('members', member.member_id, 1, () =>
          setMemberModalState(null)
        ),
    });
  };

  const requestRestoreMember = (member: MemberRow) => {
    setConfirmDialog({
      title: 'メンバーの復元',
      message: `「${member.member_name}」を復元して有効メンバーに戻しますか？`,
      onConfirm: () =>
        runProtectedArchiveAction('members', member.member_id, 0),
    });
  };

  const handleConfirmProceed = async () => {
    if (!confirmDialog || confirmSubmitting) return;
    const action = confirmDialog.onConfirm;
    setConfirmDialog(null);
    try {
      setConfirmSubmitting(true);
      await action();
    } finally {
      setConfirmSubmitting(false);
    }
  };

  return (
    <main className="w-full min-h-screen bg-slate-bg text-stats-text max-w-xl mx-auto p-4 flex flex-col gap-4 pb-12">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b border-slate-border pb-3 gap-2">
        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-stats-text border-l-[3px] border-stats-accent pl-2.5">
          グループ・メンバー管理
        </h1>

        <Link
          href="/"
          className="text-xs text-stats-muted hover:text-stats-text font-medium py-1.5 px-3 rounded-sm bg-slate-surface border border-slate-border hover:bg-slate-elevated transition-colors shrink-0"
        >
          &larr; ホームへ
        </Link>
      </header>

      {/* セグメントタブ */}
      <div className="grid grid-cols-2 gap-2 border-b border-slate-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('groups')}
          className={`py-2 px-3 rounded-sm text-xs font-bold transition-colors cursor-pointer border tabular-nums ${
            activeTab === 'groups'
              ? 'bg-slate-elevated border-stats-accent text-stats-accent'
              : 'bg-slate-surface border-slate-border text-stats-muted hover:text-stats-text'
          }`}
        >
          対局グループ ({activeGroups.length}件)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`py-2 px-3 rounded-sm text-xs font-bold transition-colors cursor-pointer border tabular-nums ${
            activeTab === 'members'
              ? 'bg-slate-elevated border-stats-accent text-stats-accent'
              : 'bg-slate-surface border-slate-border text-stats-muted hover:text-stats-text'
          }`}
        >
          メンバー ({activeMembers.length}名)
        </button>
      </div>

      {/* エラー通知 */}
      {(loadError || actionError) && (
        <div className="p-3 rounded-sm bg-rose-950/40 border border-rose-800/70 text-stats-minus text-xs font-medium flex items-center justify-between gap-3">
          <span className="min-w-0 break-words">{loadError || actionError}</span>
          {loadError ? (
            <button
              type="button"
              onClick={() => loadData()}
              className="px-3 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700 text-stats-minus font-medium shrink-0 transition-colors cursor-pointer"
            >
              再試行
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="px-2 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700 text-stats-minus font-medium shrink-0 transition-colors cursor-pointer"
            >
              閉じる
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-stats-muted text-xs">
          データを読込中...
        </div>
      ) : activeTab === 'groups' ? (
        /* ─── タブ1: 対局グループ ─── */
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stats-muted tabular-nums">
              登録グループ: {activeGroups.length}件
            </span>

            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setGroupModalState({ target: null });
              }}
              className="py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
            >
              + グループを作成
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {activeGroups.length === 0 ? (
              <div className="p-6 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
                グループが登録されていません。「+ グループを作成」から登録してください。
              </div>
            ) : (
              activeGroups.map((g) => {
                const grpMembers = membersByGroupId.get(g.group_id) ?? [];
                const shownMembers = grpMembers.slice(
                  0,
                  GROUP_MEMBER_PREVIEW_LIMIT
                );
                const restCount = grpMembers.length - shownMembers.length;
                const ruleName =
                  ruleNameMap.get(g.default_rule_id) ?? '未設定';

                return (
                  <div
                    key={g.group_id}
                    className="p-3.5 rounded-md bg-slate-surface border border-slate-border flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm sm:text-base font-bold text-stats-text truncate min-w-0">
                        {g.group_name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setGroupModalState({ target: g });
                        }}
                        className="shrink-0 py-1 px-2.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-xs font-medium text-stats-text transition-colors cursor-pointer"
                      >
                        編集
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-16 shrink-0 text-stats-muted">
                        ルール
                      </span>
                      <span className="font-medium text-stats-accent truncate min-w-0">
                        {ruleName}
                      </span>
                    </div>

                    <div className="flex items-start gap-2 text-xs">
                      <span className="w-16 shrink-0 text-stats-muted tabular-nums pt-0.5">
                        所属 {grpMembers.length}名
                      </span>
                      <div className="flex items-center gap-1 flex-wrap min-w-0">
                        {grpMembers.length === 0 ? (
                          <span className="text-stats-muted pt-0.5">
                            未登録
                          </span>
                        ) : (
                          <>
                            {shownMembers.map((m) => (
                              <span
                                key={m.member_id}
                                className="px-1.5 py-0.5 rounded-sm bg-slate-bg border border-slate-border-subtle text-stats-text text-xs"
                              >
                                {m.member_name}
                              </span>
                            ))}
                            {restCount > 0 && (
                              <span className="text-xs text-stats-muted pl-0.5 tabular-nums">
                                他{restCount}名
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {archivedGroups.length > 0 && (
            <div className="pt-2 border-t border-slate-border flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowArchivedGroups((prev) => !prev)}
                className="text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
              >
                <span className="tabular-nums">
                  非表示・アーカイブ済み ({archivedGroups.length}件)
                </span>
                <span>{showArchivedGroups ? '閉じる' : '表示'}</span>
              </button>

              {showArchivedGroups && (
                <div className="flex flex-col gap-1.5 pl-2 border-l-2 border-slate-border">
                  {archivedGroups.map((g) => (
                    <div
                      key={g.group_id}
                      className="p-2.5 rounded-sm bg-slate-surface border border-slate-border flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-stats-muted line-through truncate min-w-0">
                        {g.group_name}
                      </span>
                      <button
                        type="button"
                        onClick={() => requestRestoreGroup(g)}
                        className="shrink-0 px-2 py-0.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent/50 text-xs font-medium text-stats-accent transition-colors cursor-pointer"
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
      ) : (
        /* ─── タブ2: メンバー ─── */
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stats-muted tabular-nums">
              表示中: {filteredMembers.length}名 / 全{activeMembers.length}名
            </span>

            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setMemberModalState({ target: null });
              }}
              className="py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-xs transition-colors cursor-pointer"
            >
              + メンバーを追加
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="名前で検索..."
              className="w-full h-9 px-3 rounded-sm bg-slate-surface border border-slate-border text-stats-text text-xs focus:outline-hidden focus:border-stats-accent"
            />
            <select
              value={memberGroupFilter}
              onChange={(e) => setMemberGroupFilter(e.target.value)}
              className="w-full h-9 px-3 rounded-sm bg-slate-surface border border-slate-border text-stats-text text-xs focus:outline-hidden focus:border-stats-accent"
            >
              <option value="all">すべてのグループ</option>
              <option value="unassigned">未所属のみ</option>
              {activeGroups.map((g) => (
                <option key={g.group_id} value={g.group_id}>
                  {g.group_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            {filteredMembers.length === 0 ? (
              <div className="p-6 text-center text-stats-muted text-xs bg-slate-surface rounded-md border border-slate-border">
                条件に一致するメンバーはいません。
              </div>
            ) : (
              filteredMembers.map((m) => {
                const memberGroups = groupsByMemberId.get(m.member_id) ?? [];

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
                          <span className="text-xs font-medium px-1.5 py-0.5 rounded-sm bg-slate-bg text-stats-muted border border-slate-border shrink-0">
                            ゲスト
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        {memberGroups.length > 0 ? (
                          memberGroups.map((g) => (
                            <span
                              key={g.group_id}
                              className="text-xs font-medium px-1.5 py-0.5 rounded-sm bg-slate-bg text-stats-accent border border-stats-accent/40"
                            >
                              {g.group_name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-stats-muted">
                            未所属
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setMemberModalState({ target: m });
                      }}
                      className="shrink-0 py-1.5 px-3 rounded-sm bg-slate-elevated hover:bg-slate-border border border-slate-border text-xs font-medium text-stats-text transition-colors cursor-pointer"
                    >
                      編集
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {archivedMembers.length > 0 && (
            <div className="pt-2 border-t border-slate-border flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowArchivedMembers((prev) => !prev)}
                className="text-xs font-medium text-stats-muted hover:text-stats-text flex items-center justify-between py-1 cursor-pointer"
              >
                <span className="tabular-nums">
                  非表示・アーカイブ済み ({archivedMembers.length}名)
                </span>
                <span>{showArchivedMembers ? '閉じる' : '表示'}</span>
              </button>

              {showArchivedMembers && (
                <div className="flex flex-col gap-1.5 pl-2 border-l-2 border-slate-border">
                  {archivedMembers.map((m) => (
                    <div
                      key={m.member_id}
                      className="p-2.5 rounded-sm bg-slate-surface border border-slate-border flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-stats-muted line-through truncate min-w-0">
                        {m.member_name}
                      </span>
                      <button
                        type="button"
                        onClick={() => requestRestoreMember(m)}
                        className="shrink-0 px-2 py-0.5 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent/50 text-xs font-medium text-stats-accent transition-colors cursor-pointer"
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
      )}

      {/* ─── モーダル: グループ新規作成・編集 ─── */}
      {groupModalState && (
        <GroupFormModal
          key={groupModalState.target?.group_id ?? 'new-group'}
          editingGroup={groupModalState.target}
          allGroups={groups}
          allMembers={members}
          activeMembers={activeMembers}
          rules={rules}
          initialMemberIds={
            groupModalState.target
              ? (
                  membersByGroupId.get(groupModalState.target.group_id) ?? []
                ).map((m) => m.member_id)
              : []
          }
          onClose={() => setGroupModalState(null)}
          onSubmit={handleGroupSubmit}
          onRequestArchive={
            groupModalState.target ? requestArchiveGroup : undefined
          }
        />
      )}

      {/* ─── モーダル: メンバー新規追加・編集 ─── */}
      {memberModalState && (
        <MemberFormModal
          key={memberModalState.target?.member_id ?? 'new-member'}
          editingMember={memberModalState.target}
          allMembers={members}
          activeGroups={activeGroups}
          initialGroupIds={
            memberModalState.target
              ? (
                  groupsByMemberId.get(memberModalState.target.member_id) ?? []
                ).map((g) => g.group_id)
              : []
          }
          onClose={() => setMemberModalState(null)}
          onSubmit={handleMemberSubmit}
          onRequestArchive={
            memberModalState.target ? requestArchiveMember : undefined
          }
        />
      )}

      {/* ─── モーダル: 確認ダイアログ（アーカイブ・復元） ─── */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[55] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-slate-surface border border-slate-border rounded-md p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-border pb-2.5">
              <h3 className="text-sm font-bold text-stats-text border-l-[3px] border-stats-accent pl-2.5">
                {confirmDialog.title}
              </h3>
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={() => setConfirmDialog(null)}
                className="w-7 h-7 flex items-center justify-center rounded-sm bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                ×
              </button>
            </div>
            <p className="text-xs text-stats-text leading-relaxed whitespace-pre-line">
              {confirmDialog.message}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={() => setConfirmDialog(null)}
                className="h-9 rounded-sm bg-slate-bg hover:bg-slate-elevated border border-slate-border text-stats-muted hover:text-stats-text font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={handleConfirmProceed}
                className="h-9 rounded-sm bg-slate-elevated hover:bg-slate-border border border-stats-accent text-stats-accent font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                続行する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 管理者PIN認証モーダル */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={handlePinClose}
        onSuccess={handlePinSuccess}
      />
    </main>
  );
}

/**
 * グループ・メンバー管理の純粋ロジックモジュール (groupManagement.ts)
 * ReactやSupabaseに依存しない副作用のない純粋関数群
 */

import { GroupRow, MemberRow } from '@/types/database';

export interface GroupMembershipItem {
  group_id: string;
  member_id: string;
}

export interface MembershipDiff {
  toAdd: string[];
  toRemove: string[];
}

/**
 * システム内部用の「フリー対局」グループかどうかを判定する
 */
export function isFreeGroup(group: Pick<GroupRow, 'display_id' | 'group_name'>): boolean {
  return group.display_id === 'free' || group.group_name === 'フリー対局';
}

/**
 * 編集可能なスコープ内での所属ID差分（追加分・削除分）を算出する
 * アーカイブ済みメンバー／グループやフリー対局など、スコープ外の所属レコードは変更対象にしない
 */
export function computeMembershipDiff(
  currentIds: readonly string[],
  nextIds: readonly string[],
  editableScopeIds: readonly string[]
): MembershipDiff {
  const scopeSet = new Set(editableScopeIds);
  const currentSet = new Set(currentIds.filter((id) => scopeSet.has(id)));
  const nextSet = new Set(nextIds.filter((id) => scopeSet.has(id)));

  const toAdd: string[] = [];
  for (const id of nextSet) {
    if (!currentSet.has(id)) {
      toAdd.push(id);
    }
  }

  const toRemove: string[] = [];
  for (const id of currentSet) {
    if (!nextSet.has(id)) {
      toRemove.push(id);
    }
  }

  return { toAdd, toRemove };
}

/**
 * メンバー一覧を名前検索およびグループ絞り込み条件でフィルタリングする
 * - groupFilter === 'all': 全件（検索語のみ適用）
 * - groupFilter === 'unassigned': activeGroupIds に含まれるグループへ1件も所属していないメンバー
 * - それ以外: 指定された group_id に所属しているメンバー
 */
export function filterMembers(
  members: readonly MemberRow[],
  memberships: readonly GroupMembershipItem[],
  activeGroupIds: ReadonlySet<string>,
  searchQuery: string,
  groupFilter: string
): MemberRow[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const memberGroupsMap = new Map<string, Set<string>>();
  for (const ms of memberships) {
    if (!activeGroupIds.has(ms.group_id)) continue;
    let set = memberGroupsMap.get(ms.member_id);
    if (!set) {
      set = new Set<string>();
      memberGroupsMap.set(ms.member_id, set);
    }
    set.add(ms.group_id);
  }

  return members.filter((member) => {
    if (normalizedQuery && !member.member_name.toLowerCase().includes(normalizedQuery)) {
      return false;
    }

    if (groupFilter === 'all') {
      return true;
    }

    const activeBelonging = memberGroupsMap.get(member.member_id);
    if (groupFilter === 'unassigned') {
      return !activeBelonging || activeBelonging.size === 0;
    }

    return Boolean(activeBelonging && activeBelonging.has(groupFilter));
  });
}

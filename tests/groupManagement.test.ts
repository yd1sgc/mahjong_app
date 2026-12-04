import { describe, expect, it } from 'vitest';
import {
  computeMembershipDiff,
  filterMembers,
  GroupMembershipItem,
  isFreeGroup,
} from '../src/lib/mahjong/groupManagement';
import { MemberRow } from '../src/types/database';

function makeMember(
  id: string,
  name: string,
  overrides: Partial<MemberRow> = {}
): MemberRow {
  return {
    member_id: id,
    user_id: null,
    member_name: name,
    is_guest: 0,
    is_archived: 0,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('groupManagement 純粋ロジック検証 (groupManagement.test.ts)', () => {
  describe('1. isFreeGroup', () => {
    it('display_id が free のグループをフリー対局と判定すること', () => {
      expect(isFreeGroup({ display_id: 'free', group_name: '任意名' })).toBe(
        true
      );
    });

    it('group_name が フリー対局 のグループをフリー対局と判定すること', () => {
      expect(
        isFreeGroup({ display_id: 'grp_123', group_name: 'フリー対局' })
      ).toBe(true);
    });

    it('通常グループは false を返すこと', () => {
      expect(
        isFreeGroup({ display_id: 'shinzoku', group_name: '親族麻雀' })
      ).toBe(false);
    });
  });

  describe('2. computeMembershipDiff', () => {
    it('追加分と削除分を正確に算出すること', () => {
      const diff = computeMembershipDiff(
        ['m1', 'm2', 'm3'],
        ['m2', 'm3', 'm4', 'm5'],
        ['m1', 'm2', 'm3', 'm4', 'm5']
      );
      expect(diff.toAdd).toEqual(['m4', 'm5']);
      expect(diff.toRemove).toEqual(['m1']);
    });

    it('重複IDが含まれていても一意に正規化して差分を算出すること', () => {
      const diff = computeMembershipDiff(
        ['m1', 'm1', 'm2'],
        ['m2', 'm3', 'm3'],
        ['m1', 'm2', 'm3']
      );
      expect(diff.toAdd).toEqual(['m3']);
      expect(diff.toRemove).toEqual(['m1']);
    });

    it('editableScopeIds に含まれないID（アーカイブ済みやフリー対局）は追加も削除もしないこと', () => {
      const diff = computeMembershipDiff(
        ['m1', 'm_archived', 'g_free'],
        ['m2', 'm_out_of_scope'],
        ['m1', 'm2']
      );
      expect(diff.toAdd).toEqual(['m2']);
      expect(diff.toRemove).toEqual(['m1']);
    });

    it('変更がない場合は空配列を返すこと', () => {
      const diff = computeMembershipDiff(
        ['m1', 'm2'],
        ['m2', 'm1'],
        ['m1', 'm2', 'm3']
      );
      expect(diff.toAdd).toEqual([]);
      expect(diff.toRemove).toEqual([]);
    });
  });

  describe('3. filterMembers', () => {
    const members: MemberRow[] = [
      makeMember('m1', '田中'),
      makeMember('m2', 'Alice'),
      makeMember('m3', '佐藤'),
      makeMember('m4', '高橋'),
    ];
    const memberships: GroupMembershipItem[] = [
      { group_id: 'g1', member_id: 'm1' },
      { group_id: 'g2', member_id: 'm2' },
      // m3 はアーカイブ済みグループのみに所属
      { group_id: 'g_archived', member_id: 'm3' },
      // m4 はどのグループにも未所属
    ];
    const activeGroupIds = new Set(['g1', 'g2']);

    it('all 指定かつ検索語が空のときは全メンバーを返すこと', () => {
      const res = filterMembers(members, memberships, activeGroupIds, '', 'all');
      expect(res.map((m) => m.member_id)).toEqual(['m1', 'm2', 'm3', 'm4']);
    });

    it('検索語は前後トリムおよび大文字小文字を無視して部分一致すること', () => {
      const res = filterMembers(
        members,
        memberships,
        activeGroupIds,
        '  ali  ',
        'all'
      );
      expect(res.map((m) => m.member_id)).toEqual(['m2']);
    });

    it('unassigned 指定時は有効グループに1件も所属していないメンバー（アーカイブ済みのみ所属含む）を返すこと', () => {
      const res = filterMembers(
        members,
        memberships,
        activeGroupIds,
        '',
        'unassigned'
      );
      expect(res.map((m) => m.member_id)).toEqual(['m3', 'm4']);
    });

    it('特定グループ指定時はそのグループ所属メンバーのみを返すこと', () => {
      const res = filterMembers(members, memberships, activeGroupIds, '', 'g1');
      expect(res.map((m) => m.member_id)).toEqual(['m1']);
    });

    it('名前検索とグループ絞り込みを同時に適用すること', () => {
      const res = filterMembers(
        members,
        memberships,
        activeGroupIds,
        '佐',
        'unassigned'
      );
      expect(res.map((m) => m.member_id)).toEqual(['m3']);

      const empty = filterMembers(
        members,
        memberships,
        activeGroupIds,
        '田中',
        'unassigned'
      );
      expect(empty).toEqual([]);
    });
  });
});

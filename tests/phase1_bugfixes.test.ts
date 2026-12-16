import { describe, expect, it } from 'vitest';
import { calculateGameSettlement, checkGameEnd } from '@/lib/mahjong/rules';
import { mapDbRoundsToRecords, RoundWithSeats } from '@/lib/mahjong/roundMapper';
import { generateUniqueGroupDisplayId } from '@/lib/mahjong/validation';
import { GameParticipantRow, YakumanRecordRow } from '@/types/database';
import { RoundRecord, RuleConfig } from '@/types/mahjong';

describe('Phase 1 Bugfixes', () => {
  describe('1. agari_yame 判定', () => {
    const players = ['A', 'B', 'C', 'D'];
    const scores = { A: 20000, B: 20000, C: 20000, D: 40000 };
    const nan4DealerWinHistory: RoundRecord[] = [
      {
        kyoku_name: '南4局',
        winner: 'D',
        loser: 'A',
        win_type: 'ron',
        score: 7700,
        riichi: [],
      },
    ];

    it('agari_yame が "none" の場合はアガリやめが発動しないこと', () => {
      const rule: RuleConfig = {
        basic: { game_length: 'hanchan', return_score: 30000 },
        detail: { agari_yame: 'none' },
      };
      expect(checkGameEnd(scores, 7, players, rule, nan4DealerWinHistory)).toBeNull();
    });

    it('agari_yame が false の場合はアガリやめが発動しないこと', () => {
      const rule: RuleConfig = {
        basic: { game_length: 'hanchan', return_score: 30000 },
        detail: { agari_yame: false },
      };
      expect(checkGameEnd(scores, 7, players, rule, nan4DealerWinHistory)).toBeNull();
    });

    it('agari_yame が true または undefined の場合はアガリやめが発動すること', () => {
      const ruleTrue: RuleConfig = {
        basic: { game_length: 'hanchan', return_score: 30000 },
        detail: { agari_yame: true },
      };
      const ruleUndef: RuleConfig = {
        basic: { game_length: 'hanchan', return_score: 30000 },
        detail: {},
      };
      expect(checkGameEnd(scores, 7, players, ruleTrue, nan4DealerWinHistory)).toBe(
        'アガリやめ（親トップ）'
      );
      expect(checkGameEnd(scores, 7, players, ruleUndef, nan4DealerWinHistory)).toBe(
        'アガリやめ（親トップ）'
      );
    });
  });

  describe('2. calculateGameSettlement の chombo_rule: pt_penalty 対応', () => {
    const players = ['A', 'B', 'C', 'D'];
    const scores = { A: 40000, B: 30000, C: 20000, D: 10000 };

    it('winner 記録のチョンボを pt_penalty として対象者のみから減点し、1位に吸収させないこと', () => {
      const rule: RuleConfig = {
        basic: { init_score: 25000, return_score: 30000, uma: [50, 10, -10, -30] },
        detail: { chombo_rule: 'pt_penalty', chombo_pt: 20 },
      };
      const history: RoundRecord[] = [
        {
          kyoku_name: '東1局',
          winner: 'C',
          loser: null,
          win_type: 'chombo',
          score: 0,
          riichi: [],
        },
      ];

      const settled = calculateGameSettlement(players, scores, rule, 0, undefined, history);
      const mapByPlayer = Object.fromEntries(settled.map((r) => [r.player, r]));

      // A: (40000-30000)/1000 + 50 = +60.0 (チョンボ減点分の吸収なし)
      expect(mapByPlayer['A'].point).toBe(60);
      expect(mapByPlayer['A'].chomboPenalty).toBe(0);
      // B: (30000-30000)/1000 + 10 = +10.0
      expect(mapByPlayer['B'].point).toBe(10);
      // C: (20000-30000)/1000 - 10 - 20 = -40.0
      expect(mapByPlayer['C'].point).toBe(-40);
      expect(mapByPlayer['C'].chomboPenalty).toBe(20);
      // D: (10000-30000)/1000 - 30 = -50.0
      expect(mapByPlayer['D'].point).toBe(-50);
    });

    it('loser 記録のチョンボも複数回合算して減点できること', () => {
      const rule: RuleConfig = {
        basic: { init_score: 25000, return_score: 30000, uma: [50, 10, -10, -30] },
        detail: { chombo_rule: 'pt_penalty', chombo_pt: 15 },
      };
      const history: RoundRecord[] = [
        { kyoku_name: '東1局', winner: null, loser: 'B', win_type: 'chombo', score: 0, riichi: [] },
        { kyoku_name: '東2局', winner: null, loser: 'B', win_type: 'chombo', score: 0, riichi: [] },
      ];

      const settled = calculateGameSettlement(players, scores, rule, 0, undefined, history);
      const mapByPlayer = Object.fromEntries(settled.map((r) => [r.player, r]));

      expect(mapByPlayer['A'].point).toBe(60);
      expect(mapByPlayer['B'].chomboPenalty).toBe(30);
      expect(mapByPlayer['B'].point).toBe(-20); // +10 - 30
    });

    it('mangan_pay やチョンボなしの場合は従来通り厳密ゼロサムになること', () => {
      const rule: RuleConfig = {
        basic: { init_score: 25000, return_score: 30000, uma: [50, 10, -10, -30] },
        detail: { chombo_rule: 'mangan_pay', chombo_pt: 20 },
      };
      const history: RoundRecord[] = [
        { kyoku_name: '東1局', winner: 'C', loser: null, win_type: 'chombo', score: 0, riichi: [] },
      ];

      const settled = calculateGameSettlement(players, scores, rule, 0, undefined, history);
      const sumPt = settled.reduce((acc, r) => acc + r.point, 0);
      expect(sumPt).toBe(0);
      expect(settled.every((r) => r.chomboPenalty === 0)).toBe(true);
    });
  });

  describe('3. mapDbRoundsToRecords の欠損フィールド復元', () => {
    const participants: GameParticipantRow[] = [
      {
        game_id: 'g1',
        seat: 1,
        member_id: 'm1',
        player_name_snapshot: 'A',
        final_score: 25000,
        rank: 1,
        point: 0,
        was_group_member: 1,
      },
      {
        game_id: 'g1',
        seat: 2,
        member_id: 'm2',
        player_name_snapshot: 'B',
        final_score: 25000,
        rank: 2,
        point: 0,
        was_group_member: 1,
      },
      {
        game_id: 'g1',
        seat: 3,
        member_id: 'm3',
        player_name_snapshot: 'C',
        final_score: 25000,
        rank: 3,
        point: 0,
        was_group_member: 1,
      },
      {
        game_id: 'g1',
        seat: 4,
        member_id: 'm4',
        player_name_snapshot: 'D',
        final_score: 25000,
        rank: 4,
        point: 0,
        was_group_member: 1,
      },
    ];

    const makeSeat = (
      roundId: string,
      seat: number,
      memberId: string,
      overrides: Partial<RoundWithSeats['round_seats'][number]> = {}
    ): RoundWithSeats['round_seats'][number] => ({
      round_id: roundId,
      seat,
      member_id: memberId,
      base_point: 0,
      honba_point: 0,
      kyotaku_point: 0,
      penalty_point: 0,
      score_delta: 0,
      chip_delta: 0,
      han: null,
      fu: null,
      is_winner: 0,
      is_loser: 0,
      is_riichi: 0,
      is_furo: 0,
      is_tenpai: 0,
      ...overrides,
    });

    it('単独和了の furo / han / fu / yakuman_names と multi_ron の和了者別 yakuman_names を復元すること', () => {
      const rounds: RoundWithSeats[] = [
        {
          round_id: 'r1',
          game_id: 'g1',
          round_index: 0,
          kyoku_name: '東1局',
          honba: 0,
          riichi_sticks: 0,
          result_type: 'ron',
          created_at: '2026-01-01T00:00:00Z',
          round_seats: [
            makeSeat('r1', 1, 'm1', { is_winner: 1, is_furo: 1, base_point: 32000, han: 13, fu: 40 }),
            makeSeat('r1', 2, 'm2', { is_loser: 1, is_riichi: 1 }),
            makeSeat('r1', 3, 'm3', { is_furo: 1 }),
            makeSeat('r1', 4, 'm4'),
          ],
        },
        {
          round_id: 'r2',
          game_id: 'g1',
          round_index: 1,
          kyoku_name: '東2局',
          honba: 0,
          riichi_sticks: 0,
          result_type: 'multi_ron',
          created_at: '2026-01-01T00:05:00Z',
          round_seats: [
            makeSeat('r2', 1, 'm1', { is_winner: 1, base_point: 32000, han: 13, fu: 30 }),
            makeSeat('r2', 2, 'm2', { is_loser: 1 }),
            makeSeat('r2', 3, 'm3', { is_winner: 1, is_furo: 1, base_point: 8000, han: 4, fu: 30 }),
            makeSeat('r2', 4, 'm4'),
          ],
        },
      ];

      const yakumans: YakumanRecordRow[] = [
        {
          id: 'y1',
          game_id: 'g1',
          round_id: 'r1',
          member_id: 'm1',
          yakuman_name: '大三元',
          created_at: '2026-01-01T00:00:00Z',
        },
        {
          id: 'y2',
          game_id: 'g1',
          round_id: 'r2',
          member_id: 'm1',
          yakuman_name: '国士無双',
          created_at: '2026-01-01T00:05:00Z',
        },
      ];

      const mapped = mapDbRoundsToRecords(rounds, participants, yakumans);
      expect(mapped[0].furo).toEqual(['A', 'C']);
      expect(mapped[0].han).toBe(13);
      expect(mapped[0].fu).toBe(40);
      expect(mapped[0].yakuman_names).toEqual(['大三元']);
      expect(mapped[0].riichi).toEqual(['B']);

      expect(mapped[1].furo).toEqual(['C']);
      expect(mapped[1].han).toBeNull();
      expect(mapped[1].fu).toBeNull();
      expect(mapped[1].multi_wins).toEqual([
        {
          winner: 'A',
          points_data: { total: 32000, han: 13, fu: 30, yakuman_names: ['国士無双'] },
        },
        {
          winner: 'C',
          points_data: { total: 8000, han: 4, fu: 30 },
        },
      ]);
    });

    it('multi_ron で DB 上の han / fu が null の場合は 1翻30符へ捏造せず null を維持すること', () => {
      const rounds: RoundWithSeats[] = [
        {
          round_id: 'r3',
          game_id: 'g1',
          round_index: 0,
          kyoku_name: '東1局',
          honba: 0,
          riichi_sticks: 0,
          result_type: 'multi_ron',
          created_at: '2026-01-01T00:10:00Z',
          round_seats: [
            makeSeat('r3', 1, 'm1', { is_winner: 1, base_point: 3900, han: null, fu: null }),
            makeSeat('r3', 2, 'm2', { is_loser: 1 }),
            makeSeat('r3', 3, 'm3', { is_winner: 1, base_point: 2000, han: null, fu: null }),
            makeSeat('r3', 4, 'm4'),
          ],
        },
      ];

      const mapped = mapDbRoundsToRecords(rounds, participants, []);
      expect(mapped[0].multi_wins).toEqual([
        { winner: 'A', points_data: { total: 3900, han: null, fu: null } },
        { winner: 'C', points_data: { total: 2000, han: null, fu: null } },
      ]);
    });
  });

  describe('4. generateUniqueGroupDisplayId の衝突回避', () => {
    it('未重複の英数字グループ名はスラッグを返すこと', () => {
      expect(
        generateUniqueGroupDisplayId('League A', ['other'], '12345678-1234-1234-1234-1234567890ab')
      ).toBe('leaguea');
    });

    it('既存の display_id と重複する英数字名は UUID フォールバックを返すこと', () => {
      expect(
        generateUniqueGroupDisplayId('League A', ['leaguea'], 'abcdef12-3456-7890-abcd-ef1234567890')
      ).toBe('grp_abcdef');
    });

    it('日本語のみのグループ名を複数作成しても grp に衝突せず異なる ID を返すこと', () => {
      const id1 = generateUniqueGroupDisplayId(
        '親族麻雀',
        [],
        '11111111-2222-3333-4444-555555555555'
      );
      const id2 = generateUniqueGroupDisplayId(
        '大学麻雀部',
        [id1],
        'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
      );
      expect(id1).toBe('grp_111111');
      expect(id2).toBe('grp_aaaaaa');
      expect(id1).not.toBe(id2);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { computeInProgressParticipants } from '../src/hooks/useAggregateData';
import { GameParticipantRow, Json } from '../src/types/database';
import { RoundWithSeats } from '../src/lib/mahjong/roundMapper';

const STANDARD_RULE = {
  basic: {
    init_score: 25000,
    return_score: 30000,
    uma: [30, 10, -10, -30],
    oka: true,
    rounding: 'none',
  },
  detail: {
    honba_pt: 300,
    riichi_pt: 1000,
  },
} as unknown as Json;

function makeParticipants(gameId: string, names: [string, string, string, string]): GameParticipantRow[] {
  return names.map((name, idx) => ({
    game_id: gameId,
    seat: idx + 1,
    member_id: `m-${idx + 1}`,
    player_name_snapshot: name,
    final_score: 25000,
    rank: idx + 1,
    point: 0,
    was_group_member: 1,
    chip_count: 0,
  }));
}

function makeSeat(
  roundId: string,
  seat: number,
  memberId: string,
  overrides: Partial<RoundWithSeats['round_seats'][number]> = {}
): RoundWithSeats['round_seats'][number] {
  return {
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
  };
}

describe('computeInProgressParticipants', () => {
  it('参加者が空の場合は空配列を返す', () => {
    const result = computeInProgressParticipants(
      { rule_config_snapshot: STANDARD_RULE },
      [],
      []
    );
    expect(result).toEqual([]);
  });

  it('0局の進行中対局は初期点・起家優先順位・ゼロサムで算出される', () => {
    const parts = makeParticipants('g1', ['田中', '佐藤', '鈴木', '高橋']);
    const result = computeInProgressParticipants(
      { rule_config_snapshot: STANDARD_RULE },
      parts,
      []
    );

    expect(result).toHaveLength(4);
    expect(result.map((p) => p.name)).toEqual(['田中', '佐藤', '鈴木', '高橋']);
    expect(result.map((p) => p.rank)).toEqual([1, 2, 3, 4]);
    expect(result.every((p) => p.score === 25000)).toBe(true);
    const totalPt = result.reduce((sum, p) => sum + p.point, 0);
    expect(Math.abs(totalPt)).toBeLessThan(0.05);
  });

  it('和了と供託あり流局を含む進行中対局の最新持ち点・順位・ポイントを算出する', () => {
    const parts = makeParticipants('g1', ['田中', '佐藤', '鈴木', '高橋']);
    const rounds: RoundWithSeats[] = [
      // 東1局: 佐藤(seat2)が鈴木(seat3)から8000点ロン
      {
        round_id: 'r1',
        game_id: 'g1',
        round_index: 0,
        kyoku_name: '東1局',
        honba: 0,
        riichi_sticks: 0,
        result_type: 'ron',
        created_at: '2026-12-04T00:00:00Z',
        round_seats: [
          makeSeat('r1', 1, 'm-1'),
          makeSeat('r1', 2, 'm-2', { is_winner: 1, base_point: 8000, han: 4, fu: 30 }),
          makeSeat('r1', 3, 'm-3', { is_loser: 1 }),
          makeSeat('r1', 4, 'm-4'),
        ],
      },
      // 東2局: 田中(seat1)が立直して全員ノーテン流局（供託1本=1000点が場に残る）
      {
        round_id: 'r2',
        game_id: 'g1',
        round_index: 1,
        kyoku_name: '東2局',
        honba: 0,
        riichi_sticks: 0,
        result_type: 'ryukyoku',
        created_at: '2026-12-04T00:05:00Z',
        round_seats: [
          makeSeat('r2', 1, 'm-1', { is_riichi: 1, is_tenpai: 1 }),
          makeSeat('r2', 2, 'm-2'),
          makeSeat('r2', 3, 'm-3'),
          makeSeat('r2', 4, 'm-4'),
        ],
      },
    ];

    const result = computeInProgressParticipants(
      { rule_config_snapshot: STANDARD_RULE },
      parts,
      rounds
    );

    // 東1後: 田中25000, 佐藤33000, 鈴木17000, 高橋25000
    // 東2後(田中1人聴牌+3000/-1000, 田中立直-1000, 供託1本): 田中27000, 佐藤32000, 鈴木16000, 高橋24000
    // 仮精算時、供託1000点は1位の佐藤に加算 → 佐藤33000
    expect(result.map((p) => p.name)).toEqual(['佐藤', '田中', '高橋', '鈴木']);
    expect(result.map((p) => p.score)).toEqual([33000, 27000, 24000, 16000]);
    expect(result.map((p) => p.rank)).toEqual([1, 2, 3, 4]);

    // ウマオカ(+30/+10/-10/-30, 30000返し, オカ+20):
    // 佐藤: +3 + 30 + 20 = +53.0
    // 田中: -3 + 10 = +7.0
    // 高橋: -6 - 10 = -16.0
    // 鈴木: -14 - 30 = -44.0
    expect(result.map((p) => p.point)).toEqual([53, 7, -16, -44]);
    const totalPt = result.reduce((sum, p) => sum + p.point, 0);
    expect(Math.abs(totalPt)).toBeLessThan(0.05);
  });

  it('進行中対局が2個あっても独立して計算され、合算もゼロサムになる', () => {
    const partsA = makeParticipants('gA', ['田中', '佐藤', '鈴木', '高橋']);
    const partsB = makeParticipants('gB', ['田中', '佐藤', '鈴木', '高橋']);

    const roundsA: RoundWithSeats[] = [
      {
        round_id: 'rA1',
        game_id: 'gA',
        round_index: 0,
        kyoku_name: '東1局',
        honba: 0,
        riichi_sticks: 0,
        result_type: 'ron',
        created_at: '2026-12-04T00:00:00Z',
        round_seats: [
          makeSeat('rA1', 1, 'm-1', { is_winner: 1, base_point: 12000, han: 4, fu: 30 }),
          makeSeat('rA1', 2, 'm-2', { is_loser: 1 }),
          makeSeat('rA1', 3, 'm-3'),
          makeSeat('rA1', 4, 'm-4'),
        ],
      },
    ];

    const roundsB: RoundWithSeats[] = [
      {
        round_id: 'rB1',
        game_id: 'gB',
        round_index: 0,
        kyoku_name: '東1局',
        honba: 0,
        riichi_sticks: 0,
        result_type: 'ron',
        created_at: '2026-12-04T00:00:00Z',
        round_seats: [
          makeSeat('rB1', 1, 'm-1', { is_loser: 1 }),
          makeSeat('rB1', 2, 'm-2'),
          makeSeat('rB1', 3, 'm-3'),
          makeSeat('rB1', 4, 'm-4', { is_winner: 1, base_point: 8000, han: 4, fu: 30 }),
        ],
      },
    ];

    const resA = computeInProgressParticipants({ rule_config_snapshot: STANDARD_RULE }, partsA, roundsA);
    const resB = computeInProgressParticipants({ rule_config_snapshot: STANDARD_RULE }, partsB, roundsB);

    expect(resA[0].name).toBe('田中');
    expect(resB[0].name).toBe('高橋');

    const combinedSum = [...resA, ...resB].reduce((sum, p) => sum + p.point, 0);
    expect(Math.abs(combinedSum)).toBeLessThan(0.05);
  });
});

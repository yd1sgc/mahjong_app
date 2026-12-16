import { describe, expect, it } from 'vitest';
import {
  buildRoundSeatPayloads,
  buildYakumanPayloads,
  parseRoundsWithSeats,
  parseRuleConfig,
  resolveIsRecorder,
} from '../src/lib/mahjong/gamePayloads';
import { mapDbRoundsToRoundData, RoundWithSeats } from '../src/lib/mahjong/roundMapper';
import type { GameParticipantRow } from '../src/types/database';
import type { ComputedRoundSeatDetail } from '../src/lib/mahjong/rules';
import type { RoundRecord } from '../src/types/mahjong';

const sampleParticipants: GameParticipantRow[] = [
  {
    game_id: 'g1',
    seat: 1,
    member_id: 'm1',
    player_name_snapshot: 'Aさん',
    final_score: 25000,
    rank: 1,
    point: 0,
    was_group_member: 1,
  },
  {
    game_id: 'g1',
    seat: 2,
    member_id: 'm2',
    player_name_snapshot: 'Bさん',
    final_score: 25000,
    rank: 2,
    point: 0,
    was_group_member: 1,
  },
  {
    game_id: 'g1',
    seat: 3,
    member_id: 'm3',
    player_name_snapshot: 'Cさん',
    final_score: 25000,
    rank: 3,
    point: 0,
    was_group_member: 1,
  },
  {
    game_id: 'g1',
    seat: 4,
    member_id: 'm4',
    player_name_snapshot: 'Dさん',
    final_score: 25000,
    rank: 4,
    point: 0,
    was_group_member: 1,
  },
];

describe('resolveIsRecorder', () => {
  it('recorder_id が一致する場合は true を返す', () => {
    expect(
      resolveIsRecorder({ recorder_id: 'user-1', passcode: '1234' }, 'user-1', null)
    ).toBe(true);
  });

  it('passcode が一致する場合は true を返す', () => {
    expect(
      resolveIsRecorder({ recorder_id: 'user-1', passcode: '1234' }, null, '1234')
    ).toBe(true);
  });

  it('recorder_id も passcode も一致しない場合は false を返す', () => {
    expect(
      resolveIsRecorder({ recorder_id: 'user-1', passcode: '1234' }, 'user-2', '9999')
    ).toBe(false);
  });

  it('空文字や null 同士で誤って true にならない', () => {
    expect(
      resolveIsRecorder({ recorder_id: null, passcode: '' }, null, '')
    ).toBe(false);
    expect(
      resolveIsRecorder({ recorder_id: '', passcode: '0000' }, '', null)
    ).toBe(false);
  });

  it('game が null または undefined の場合は false を返す', () => {
    expect(resolveIsRecorder(null, 'user-1', '1234')).toBe(false);
    expect(resolveIsRecorder(undefined, 'user-1', '1234')).toBe(false);
  });
});

describe('parseRuleConfig', () => {
  it('正常な RuleConfig オブジェクトをそのまま返す', () => {
    const raw = {
      basic: { init_score: 25000, return_score: 30000, uma: [50, 10, -10, -30] },
      detail: { kiriage_mangan: true, honba_pt: 300 },
    };
    const parsed = parseRuleConfig(raw);
    expect(parsed.basic?.init_score).toBe(25000);
    expect(parsed.detail?.kiriage_mangan).toBe(true);
  });

  it('ルート直下互換フィールドを保持しつつ、不正な basic/detail のみ除外する', () => {
    const raw = {
      init_score: 30000,
      uma: [30, 10, -10, -30],
      basic: null,
      detail: ['invalid'],
    };
    const parsed = parseRuleConfig(raw);
    expect(parsed.init_score).toBe(30000);
    expect(parsed.uma).toEqual([30, 10, -10, -30]);
    expect(parsed.basic).toBeUndefined();
    expect(parsed.detail).toBeUndefined();
  });

  it('オブジェクト以外の入力に対して空オブジェクトを返す', () => {
    expect(parseRuleConfig(null)).toEqual({});
    expect(parseRuleConfig(undefined)).toEqual({});
    expect(parseRuleConfig('invalid')).toEqual({});
    expect(parseRuleConfig([1, 2, 3])).toEqual({});
  });
});

describe('parseRoundsWithSeats', () => {
  it('正常な局・座席データを安全に正規化して返す', () => {
    const raw = [
      {
        round_id: 'r1',
        game_id: 'g1',
        round_index: 0,
        kyoku_name: '東1局',
        honba: 1,
        riichi_sticks: 2,
        result_type: 'ron',
        created_at: '2026-01-01T00:00:00Z',
        round_seats: [
          {
            round_id: 'r1',
            seat: 1,
            member_id: 'm1',
            base_point: 8000,
            honba_point: 300,
            kyotaku_point: 2000,
            penalty_point: 0,
            score_delta: 10300,
            chip_delta: 0,
            han: 4,
            fu: 30,
            is_winner: 1,
            is_loser: 0,
            is_riichi: 1,
            is_furo: 0,
            is_tenpai: 1,
          },
        ],
      },
    ];

    const parsed = parseRoundsWithSeats(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].round_id).toBe('r1');
    expect(parsed[0].honba).toBe(1);
    expect(parsed[0].round_seats).toHaveLength(1);
    expect(parsed[0].round_seats[0].han).toBe(4);
    expect(parsed[0].round_seats[0].is_winner).toBe(1);
  });

  it('非配列や必須フィールド欠損データを安全に除外・フォールバックする', () => {
    expect(parseRoundsWithSeats(null)).toEqual([]);
    expect(parseRoundsWithSeats({ round_id: 'r1' })).toEqual([]);

    const raw = [
      { round_id: 'missing-fields' },
      {
        round_id: 'r2',
        game_id: 'g1',
        round_index: 1,
        kyoku_name: '東2局',
        honba: 'invalid',
        riichi_sticks: null,
        result_type: 'ryukyoku',
        round_seats: [
          { round_id: 'r2', seat: 'bad', member_id: 'm1' },
          { round_id: 'r2', seat: 2, member_id: 'm2', han: 'bad' },
        ],
      },
    ];

    const parsed = parseRoundsWithSeats(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].honba).toBe(0);
    expect(parsed[0].riichi_sticks).toBe(0);
    expect(parsed[0].round_seats).toHaveLength(1);
    expect(parsed[0].round_seats[0].seat).toBe(2);
    expect(parsed[0].round_seats[0].han).toBeNull();
    expect(parsed[0].round_seats[0].score_delta).toBe(0);
  });
});

describe('buildYakumanPayloads', () => {
  it('ロン・ツモの単一・複合役満ペイロードを生成する', () => {
    const round: RoundRecord = {
      kyoku_name: '東1局',
      winner: 'Bさん',
      loser: 'Cさん',
      win_type: 'ron',
      score: 64000,
      riichi: [],
      yakuman_names: ['四暗刻単騎', '字一色'],
    };

    const result = buildYakumanPayloads('g1', 'r1', round, sampleParticipants);
    expect(result).toEqual([
      { game_id: 'g1', round_id: 'r1', member_id: 'm2', yakuman_name: '四暗刻単騎' },
      { game_id: 'g1', round_id: 'r1', member_id: 'm2', yakuman_name: '字一色' },
    ]);
  });

  it('ダブロン（multi_ron）で複数和了者の役満ペイロードを生成する', () => {
    const round: RoundRecord = {
      kyoku_name: '南2局',
      winner: null,
      loser: 'Dさん',
      win_type: 'multi_ron',
      score: 0,
      riichi: [],
      multi_wins: [
        {
          winner: 'Aさん',
          points_data: { total: 32000, yakuman_names: ['国士無双'] },
        },
        {
          winner: 'Cさん',
          points_data: { total: 8000 },
        },
      ],
    };

    const result = buildYakumanPayloads('g1', 'r2', round, sampleParticipants);
    expect(result).toEqual([
      { game_id: 'g1', round_id: 'r2', member_id: 'm1', yakuman_name: '国士無双' },
    ]);
  });

  it('役満なしや参加者不一致時は安全にスキップする', () => {
    const round: RoundRecord = {
      kyoku_name: '東1局',
      winner: '存在しない人',
      loser: 'Bさん',
      win_type: 'tsumo',
      score: 32000,
      riichi: [],
      yakuman_names: ['大三元'],
    };
    expect(buildYakumanPayloads('g1', 'r1', round, sampleParticipants)).toEqual([]);
  });
});

describe('buildRoundSeatPayloads', () => {
  it('座席詳細をDB挿入形式へ変換し、参加者未一致時はplayer名へフォールバックする', () => {
    const details: ComputedRoundSeatDetail[] = [
      {
        seat: 1,
        player: 'Aさん',
        basePoint: 8000,
        honbaPoint: 300,
        kyotakuPoint: 1000,
        penaltyPoint: 0,
        scoreDelta: 9300,
        isWinner: true,
        isLoser: false,
        isRiichi: true,
        isFuro: false,
        isTenpai: true,
        han: 4,
        fu: 30,
      },
      {
        seat: 5,
        player: '助っ人',
        basePoint: -8000,
        honbaPoint: -300,
        kyotakuPoint: 0,
        penaltyPoint: 0,
        scoreDelta: -8300,
        isWinner: false,
        isLoser: true,
        isRiichi: false,
        isFuro: true,
        isTenpai: false,
      },
    ];

    const payloads = buildRoundSeatPayloads('r1', details, sampleParticipants);
    expect(payloads).toEqual([
      {
        round_id: 'r1',
        seat: 1,
        member_id: 'm1',
        base_point: 8000,
        honba_point: 300,
        kyotaku_point: 1000,
        penalty_point: 0,
        score_delta: 9300,
        chip_delta: 0,
        han: 4,
        fu: 30,
        is_winner: 1,
        is_loser: 0,
        is_riichi: 1,
        is_furo: 0,
        is_tenpai: 1,
      },
      {
        round_id: 'r1',
        seat: 5,
        member_id: '助っ人',
        base_point: -8000,
        honba_point: -300,
        kyotaku_point: 0,
        penalty_point: 0,
        score_delta: -8300,
        chip_delta: 0,
        han: null,
        fu: null,
        is_winner: 0,
        is_loser: 1,
        is_riichi: 0,
        is_furo: 1,
        is_tenpai: 0,
      },
    ]);
  });
});

describe('mapDbRoundsToRoundData', () => {
  it('通常局と座席データを詳細モーダル用の RoundData[] へ変換する', () => {
    const typedRounds: RoundWithSeats[] = [
      {
        round_id: 'r1',
        game_id: 'g1',
        round_index: 0,
        kyoku_name: '東1局',
        honba: 1,
        riichi_sticks: 0,
        result_type: 'ron',
        created_at: '2026-12-16T00:00:00Z',
        round_seats: [
          {
            round_id: 'r1',
            seat: 1,
            member_id: 'm1',
            base_point: 8000,
            honba_point: 300,
            kyotaku_point: 1000,
            penalty_point: 0,
            score_delta: 9300,
            chip_delta: 0,
            han: 4,
            fu: 30,
            is_winner: 1,
            is_loser: 0,
            is_riichi: 1,
            is_furo: 0,
            is_tenpai: 1,
          },
          {
            round_id: 'r1',
            seat: 2,
            member_id: 'm2',
            base_point: -8000,
            honba_point: -300,
            kyotaku_point: 0,
            penalty_point: 0,
            score_delta: -8300,
            chip_delta: 0,
            han: null,
            fu: null,
            is_winner: 0,
            is_loser: 1,
            is_riichi: 0,
            is_furo: 1,
            is_tenpai: 0,
          },
        ],
      },
    ];

    expect(mapDbRoundsToRoundData(typedRounds)).toEqual([
      {
        round_id: 'r1',
        game_id: 'g1',
        round_index: 0,
        kyoku_name: '東1局',
        honba: 1,
        result_type: 'ron',
        seats: [
          {
            seat: 1,
            member_id: 'm1',
            base_point: 8000,
            honba_point: 300,
            kyotaku_point: 1000,
            penalty_point: 0,
            score_delta: 9300,
            is_winner: 1,
            is_loser: 0,
            is_riichi: 1,
            is_furo: 0,
            is_tenpai: 1,
          },
          {
            seat: 2,
            member_id: 'm2',
            base_point: -8000,
            honba_point: -300,
            kyotaku_point: 0,
            penalty_point: 0,
            score_delta: -8300,
            is_winner: 0,
            is_loser: 1,
            is_riichi: 0,
            is_furo: 1,
            is_tenpai: 0,
          },
        ],
      },
    ]);
  });

  it('座席データが空配列や数値欠損でも安全に変換する', () => {
    const typedRounds: RoundWithSeats[] = [
      {
        round_id: 'r2',
        game_id: 'g1',
        round_index: 1,
        kyoku_name: '東2局',
        honba: 0,
        riichi_sticks: 0,
        result_type: 'ryukyoku',
        created_at: '2026-12-16T00:05:00Z',
        round_seats: [],
      },
      {
        round_id: 'r3',
        game_id: 'g1',
        round_index: 2,
        kyoku_name: '東3局',
        honba: 0,
        riichi_sticks: 0,
        result_type: 'tsumo',
        created_at: '2026-12-16T00:10:00Z',
        round_seats: [
          {
            round_id: 'r3',
            seat: Number.NaN,
            member_id: 'm3',
            base_point: Number.NaN,
            honba_point: 0,
            kyotaku_point: 0,
            penalty_point: 0,
            score_delta: Number.NaN,
            chip_delta: 0,
            han: null,
            fu: null,
            is_winner: Number.NaN,
            is_loser: 0,
            is_riichi: 0,
            is_furo: 0,
            is_tenpai: 0,
          },
        ],
      },
    ];

    expect(mapDbRoundsToRoundData(typedRounds)).toEqual([
      {
        round_id: 'r2',
        game_id: 'g1',
        round_index: 1,
        kyoku_name: '東2局',
        honba: 0,
        result_type: 'ryukyoku',
        seats: [],
      },
      {
        round_id: 'r3',
        game_id: 'g1',
        round_index: 2,
        kyoku_name: '東3局',
        honba: 0,
        result_type: 'tsumo',
        seats: [
          {
            seat: 0,
            member_id: 'm3',
            base_point: 0,
            honba_point: 0,
            kyotaku_point: 0,
            penalty_point: 0,
            score_delta: 0,
            is_winner: 0,
            is_loser: 0,
            is_riichi: 0,
            is_furo: 0,
            is_tenpai: 0,
          },
        ],
      },
    ]);
  });
});

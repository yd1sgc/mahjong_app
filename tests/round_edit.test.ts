import { describe, expect, it } from 'vitest';
import {
  buildEditedRoundRecord,
  checkPreviewZeroSum,
  createInitialRoundEditForm,
  validateEditedRound,
} from '@/lib/mahjong/roundEdit';
import { RoundRecord, RuleConfig } from '@/types/mahjong';

describe('roundEdit (局修正状態構築・バリデーション・ゼロサム検算)', () => {
  const baseSingleYakumanRound: RoundRecord = {
    round_id: 'r1',
    round_index: 0,
    kyoku_name: '東1局',
    honba: 1,
    starting_riichi_sticks: 1,
    win_type: 'ron',
    winner: 'P1',
    loser: 'P2',
    score: 32000,
    han: 13,
    fu: 30,
    riichi: ['P1'],
    furo: [],
    tenpai: [],
    yakuman_names: ['国士無双'],
  };

  it('単一和了の不変編集では han / fu / yakuman_names が維持されること', () => {
    const form = createInitialRoundEditForm(baseSingleYakumanRound);
    // 放銃者のみ P2 -> P3 へ変更し、種別・和了者・点数は変更しない
    const edited = buildEditedRoundRecord(baseSingleYakumanRound, {
      ...form,
      loser: 'P3',
    });

    expect(edited.han).toBe(13);
    expect(edited.fu).toBe(30);
    expect(edited.yakuman_names).toEqual(['国士無双']);
    expect(edited.loser).toBe('P3');
  });

  it('単一和了の点数変更・和了者変更・種別変更時に han / fu / yakuman_names が自動クリアされること', () => {
    const form = createInitialRoundEditForm(baseSingleYakumanRound);

    // 1. 点数変更 (32000 -> 8000)
    const scoreChanged = buildEditedRoundRecord(baseSingleYakumanRound, {
      ...form,
      score: 8000,
    });
    expect(scoreChanged.han).toBeNull();
    expect(scoreChanged.fu).toBeNull();
    expect(scoreChanged.yakuman_names).toBeUndefined();

    // 2. 和了者変更 (P1 -> P4)
    const winnerChanged = buildEditedRoundRecord(baseSingleYakumanRound, {
      ...form,
      winner: 'P4',
    });
    expect(winnerChanged.han).toBeNull();
    expect(winnerChanged.fu).toBeNull();
    expect(winnerChanged.yakuman_names).toBeUndefined();

    // 3. 種別変更 (ron -> tsumo)
    const typeChanged = buildEditedRoundRecord(baseSingleYakumanRound, {
      ...form,
      winType: 'tsumo',
    });
    expect(typeChanged.han).toBeNull();
    expect(typeChanged.fu).toBeNull();
    expect(typeChanged.yakuman_names).toBeUndefined();
    expect(typeChanged.loser).toBeNull();
  });

  it('multi_ron で点数不変の和了者のみ han / fu / yakuman_names が維持され、点数変更者はクリアされること', () => {
    const multiRound: RoundRecord = {
      round_id: 'r2',
      round_index: 1,
      kyoku_name: '東2局',
      honba: 0,
      win_type: 'multi_ron',
      winner: null,
      loser: 'P4',
      score: 0,
      riichi: [],
      multi_wins: [
        {
          winner: 'P1',
          points_data: { total: 32000, han: 13, fu: 30, yakuman_names: ['大三元'] },
        },
        {
          winner: 'P2',
          points_data: { total: 8000, han: 4, fu: 30 },
        },
      ],
    };

    const form = createInitialRoundEditForm(multiRound);
    const updatedForm = {
      ...form,
      multiWinners: form.multiWinners.map((w) =>
        w.winner === 'P2' ? { ...w, total: 3900 } : w
      ),
    };
    const edited = buildEditedRoundRecord(multiRound, updatedForm);
    expect(edited.multi_wins).toEqual([
      {
        winner: 'P1',
        points_data: { total: 32000, han: 13, fu: 30, yakuman_names: ['大三元'] },
      },
      {
        winner: 'P2',
        points_data: { total: 3900, han: null, fu: null },
      },
    ]);
  });

  it('chombo 正規化で score=0 / han=null / fu=null / riichi=[] / furo=[] / tenpai=[] になること', () => {
    const form = createInitialRoundEditForm(baseSingleYakumanRound);
    const edited = buildEditedRoundRecord(baseSingleYakumanRound, {
      ...form,
      winType: 'chombo',
      winner: 'P2',
    });
    expect(edited).toMatchObject({
      win_type: 'chombo',
      winner: 'P2',
      loser: null,
      score: 0,
      han: null,
      fu: null,
      riichi: [],
      furo: [],
      tenpai: [],
    });
    expect(edited.yakuman_names).toBeUndefined();
  });

  it('validateEditedRound が 0点・負数・NaN・端数・同一人物・ダブロン人数不足を拒否し正常データを通過させること', () => {
    expect(
      validateEditedRound({
        kyoku_name: '東1局',
        win_type: 'ron',
        winner: 'P1',
        loser: 'P2',
        score: 8000,
        riichi: [],
      }).valid
    ).toBe(true);

    expect(
      validateEditedRound({
        kyoku_name: '東1局',
        win_type: 'ron',
        winner: 'P1',
        loser: 'P1',
        score: 8000,
        riichi: [],
      }).valid
    ).toBe(false);

    for (const badScore of [0, -1000, Number.NaN, 150, 8000.5]) {
      expect(
        validateEditedRound({
          kyoku_name: '東1局',
          win_type: 'tsumo',
          winner: 'P1',
          loser: null,
          score: badScore,
          riichi: [],
        }).valid
      ).toBe(false);
    }

    expect(
      validateEditedRound({
        kyoku_name: '東1局',
        win_type: 'multi_ron',
        winner: null,
        loser: 'P4',
        score: 0,
        riichi: [],
        multi_wins: [{ winner: 'P1', points_data: { total: 8000 } }],
      }).valid
    ).toBe(false);

    expect(
      validateEditedRound({
        kyoku_name: '東1局',
        win_type: 'multi_ron',
        winner: null,
        loser: 'P4',
        score: 0,
        riichi: [],
        multi_wins: [
          { winner: 'P1', points_data: { total: 8000 } },
          { winner: 'P2', points_data: { total: 0 } },
        ],
      }).valid
    ).toBe(false);
  });

  it('checkPreviewZeroSum が残供託込みで初期総点一致を正確に判定すること', () => {
    const rule: RuleConfig = { basic: { init_score: 25000 }, detail: { riichi_pt: 1000 } };
    const okRes = checkPreviewZeroSum(
      { P1: 30000, P2: 24000, P3: 25000, P4: 20000 },
      1,
      4,
      rule
    );
    expect(okRes).toEqual({ ok: true, totalScore: 100000, expectedTotalScore: 100000 });

    const ngRes = checkPreviewZeroSum(
      { P1: 25000, P2: 25000, P3: 17000, P4: 25000 },
      0,
      4,
      rule
    );
    expect(ngRes).toEqual({ ok: false, totalScore: 92000, expectedTotalScore: 100000 });
  });
});

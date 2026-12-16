/**
 * 過去局修正の純粋状態構築・バリデーション・ゼロサム検算モジュール
 * （React / Supabase 非依存）
 */

import { RoundRecord, RuleConfig, WinType } from '@/types/mahjong';
import { getInitScore } from './rules';

export interface EditableMultiWinner {
  winner: string;
  total: number;
  han: number | null;
  fu: number | null;
  yakuman_names?: string[];
}

export interface RoundEditFormState {
  winType: WinType;
  winner: string | null;
  loser: string | null;
  score: number;
  han: number | null;
  fu: number | null;
  riichi: string[];
  furo: string[];
  tenpai: string[];
  multiWinners: EditableMultiWinner[];
}

function isValidWinScore(n: number): boolean {
  return (
    typeof n === 'number' &&
    Number.isFinite(n) &&
    Number.isInteger(n) &&
    n > 0 &&
    n % 100 === 0
  );
}

/**
 * 既存の局レコードから局修正フォームの初期状態を生成する
 */
export function createInitialRoundEditForm(
  target?: RoundRecord | null
): RoundEditFormState {
  if (!target) {
    return {
      winType: 'ron',
      winner: null,
      loser: null,
      score: 0,
      han: null,
      fu: null,
      riichi: [],
      furo: [],
      tenpai: [],
      multiWinners: [],
    };
  }

  if (target.win_type === 'chombo') {
    return {
      winType: 'chombo',
      winner: target.winner ?? target.loser ?? null,
      loser: null,
      score: 0,
      han: null,
      fu: null,
      riichi: [],
      furo: [],
      tenpai: [],
      multiWinners: [],
    };
  }

  if (target.win_type === 'multi_ron') {
    const initialRiichi = [...(target.riichi || [])];
    return {
      winType: 'multi_ron',
      winner: null,
      loser: target.loser ?? null,
      score: 0,
      han: null,
      fu: null,
      riichi: initialRiichi,
      furo: [...(target.furo || [])],
      tenpai: [],
      multiWinners: (target.multi_wins || []).map((w) => ({
        winner: w.winner,
        total: w.points_data?.total ?? 0,
        han: w.points_data?.han ?? null,
        fu: w.points_data?.fu ?? null,
        ...(w.points_data?.yakuman_names && w.points_data.yakuman_names.length > 0
          ? { yakuman_names: [...w.points_data.yakuman_names] }
          : {}),
      })),
    };
  }

  const initialRiichi = [...(target.riichi || [])];
  const initialTenpai =
    target.win_type === 'ryukyoku'
      ? Array.from(new Set([...(target.tenpai || []), ...initialRiichi]))
      : [...(target.tenpai || [])];

  return {
    winType: target.win_type,
    winner: target.winner ?? null,
    loser: target.loser ?? null,
    score: target.score || 0,
    han: target.han ?? null,
    fu: target.fu ?? null,
    riichi: initialRiichi,
    furo: [...(target.furo || [])],
    tenpai: initialTenpai,
    multiWinners: [],
  };
}

/**
 * 元レコードのメタデータと編集フォーム状態から、保存・再計算用の RoundRecord を構築する
 * 点数・和了者・結果種別が変更された場合は旧 han/fu/yakuman_names を自動クリアし整合性を保つ
 */
export function buildEditedRoundRecord(
  orig: RoundRecord | undefined,
  form: RoundEditFormState
): RoundRecord {
  const baseMeta = {
    ...(orig?.round_id !== undefined ? { round_id: orig.round_id } : {}),
    ...(orig?.round_index !== undefined ? { round_index: orig.round_index } : {}),
    kyoku_name: orig?.kyoku_name ?? '',
    ...(orig?.honba !== undefined ? { honba: orig.honba } : {}),
    ...(orig?.starting_riichi_sticks !== undefined
      ? { starting_riichi_sticks: orig.starting_riichi_sticks }
      : {}),
  };

  if (form.winType === 'ron' || form.winType === 'tsumo') {
    const isUnchangedSingle = Boolean(
      orig &&
        orig.win_type === form.winType &&
        orig.winner === form.winner &&
        orig.score === form.score
    );
    const preservedYakumans =
      isUnchangedSingle && orig?.yakuman_names && orig.yakuman_names.length > 0
        ? [...orig.yakuman_names]
        : undefined;

    return {
      ...baseMeta,
      win_type: form.winType,
      winner: form.winner,
      loser: form.winType === 'ron' ? form.loser : null,
      score: form.score,
      han: isUnchangedSingle ? form.han : null,
      fu: isUnchangedSingle ? form.fu : null,
      riichi: [...form.riichi],
      furo: [...form.furo],
      tenpai: [],
      ...(preservedYakumans ? { yakuman_names: preservedYakumans } : {}),
    };
  }

  if (form.winType === 'multi_ron') {
    return {
      ...baseMeta,
      win_type: 'multi_ron',
      winner: null,
      loser: form.loser,
      score: 0,
      han: null,
      fu: null,
      riichi: [...form.riichi],
      furo: [...form.furo],
      tenpai: [],
      multi_wins: form.multiWinners.map((mw) => {
        const origWin =
          orig?.win_type === 'multi_ron'
            ? orig.multi_wins?.find((w) => w.winner === mw.winner)
            : undefined;
        const isUnchangedWin = Boolean(origWin && origWin.points_data.total === mw.total);
        const preservedYakumans =
          isUnchangedWin && mw.yakuman_names && mw.yakuman_names.length > 0
            ? [...mw.yakuman_names]
            : undefined;
        return {
          winner: mw.winner,
          points_data: {
            total: mw.total,
            han: isUnchangedWin ? mw.han : null,
            fu: isUnchangedWin ? mw.fu : null,
            ...(preservedYakumans ? { yakuman_names: preservedYakumans } : {}),
          },
        };
      }),
    };
  }

  if (form.winType === 'ryukyoku') {
    return {
      ...baseMeta,
      win_type: 'ryukyoku',
      winner: null,
      loser: null,
      score: 0,
      han: null,
      fu: null,
      riichi: [...form.riichi],
      furo: [...form.furo],
      tenpai: Array.from(new Set([...form.tenpai, ...form.riichi])),
    };
  }

  if (form.winType === 'mid_ryukyoku') {
    return {
      ...baseMeta,
      win_type: 'mid_ryukyoku',
      winner: null,
      loser: null,
      score: 0,
      han: null,
      fu: null,
      riichi: [...form.riichi],
      furo: [...form.furo],
      tenpai: [],
      ...(orig?.ryukyoku_type ? { ryukyoku_type: orig.ryukyoku_type } : {}),
    };
  }

  // chombo
  return {
    ...baseMeta,
    win_type: 'chombo',
    winner: form.winner,
    loser: null,
    score: 0,
    han: null,
    fu: null,
    riichi: [],
    furo: [],
    tenpai: [],
  };
}

/**
 * 修正後局データの入力バリデーション
 */
export function validateEditedRound(round: RoundRecord): { valid: boolean; error?: string } {
  if (round.win_type === 'ron') {
    if (!round.winner) {
      return { valid: false, error: '和了者を選択してください' };
    }
    if (!round.loser) {
      return { valid: false, error: '放銃者を選択してください' };
    }
    if (round.winner === round.loser) {
      return { valid: false, error: '和了者と放銃者を同一人物にすることはできません' };
    }
    if (!isValidWinScore(round.score)) {
      return { valid: false, error: '手役素点は100点単位の正の整数で入力してください' };
    }
    return { valid: true };
  }

  if (round.win_type === 'tsumo') {
    if (!round.winner) {
      return { valid: false, error: '和了者を選択してください' };
    }
    if (!isValidWinScore(round.score)) {
      return { valid: false, error: '手役素点は100点単位の正の整数で入力してください' };
    }
    return { valid: true };
  }

  if (round.win_type === 'multi_ron') {
    if (!round.loser) {
      return { valid: false, error: '放銃者を選択してください' };
    }
    const wins = round.multi_wins || [];
    if (wins.length < 2) {
      return { valid: false, error: 'ダブロンの和了者を2名以上選択してください' };
    }
    const winnerNames = wins.map((w) => w.winner);
    if (new Set(winnerNames).size !== winnerNames.length) {
      return { valid: false, error: 'ダブロンの和了者が重複しています' };
    }
    if (wins.some((w) => w.winner === round.loser)) {
      return { valid: false, error: '和了者に放銃者が含まれています' };
    }
    if (wins.some((w) => !isValidWinScore(w.points_data.total))) {
      return { valid: false, error: '各和了者の素点は100点単位の正の整数で入力してください' };
    }
    return { valid: true };
  }

  if (round.win_type === 'chombo') {
    if (!round.winner && !round.loser) {
      return { valid: false, error: 'チョンボ対象者を選択してください' };
    }
    return { valid: true };
  }

  return { valid: true };
}

/**
 * 修正プレビュー終了時の持ち点＋残供託が初期総点と一致するか検証する
 */
export function checkPreviewZeroSum(
  scores: Record<string, number>,
  remainingRiichiSticks: number,
  playerCount: number,
  ruleConfig: RuleConfig
): { ok: boolean; totalScore: number; expectedTotalScore: number } {
  const riichiPt = ruleConfig.detail?.riichi_pt ?? 1000;
  const scoreSum = Object.values(scores).reduce((acc, s) => acc + s, 0);
  const totalScore = scoreSum + remainingRiichiSticks * riichiPt;
  const expectedTotalScore = getInitScore(ruleConfig) * playerCount;
  return {
    ok: totalScore === expectedTotalScore,
    totalScore,
    expectedTotalScore,
  };
}

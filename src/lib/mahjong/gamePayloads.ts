/**
 * 対局データ境界パース・記録係判定・RPCペイロード生成モジュール
 * （React/Supabase非依存の純粋関数群）
 */

import {
  GameParticipantRow,
  GameRow,
  Json,
  RoundSeatInsert,
  RoundSeatRow,
} from '@/types/database';
import { RoundRecord, RuleConfig } from '@/types/mahjong';
import { ComputedRoundSeatDetail } from './rules';
import { RoundWithSeats } from './roundMapper';

export interface YakumanPayload {
  game_id: string;
  round_id: string;
  member_id: string;
  yakuman_name: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, fallback: number = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function toNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * 現在の端末・ユーザーが対局の記録係であるかを判定する純粋関数
 * 初回フェッチおよび Realtime 更新受信時の双方で共通利用する
 */
export function resolveIsRecorder(
  game: Pick<GameRow, 'recorder_id' | 'passcode'> | null | undefined,
  currentUserId: string | null | undefined,
  localToken: string | null | undefined
): boolean {
  if (!game) return false;
  const matchesUserId = Boolean(
    currentUserId && game.recorder_id && currentUserId === game.recorder_id
  );
  const matchesPasscode = Boolean(
    localToken && game.passcode && localToken === game.passcode
  );
  return matchesUserId || matchesPasscode;
}

/**
 * DBの rule_config_snapshot (Json) を安全な RuleConfig へ変換する
 * 過去対局データのルート直下互換フィールドを維持しつつ、不正な basic/detail のみ安全に除外する
 */
export function parseRuleConfig(raw: Json | null | undefined): RuleConfig {
  if (!isPlainObject(raw)) {
    return {};
  }

  const result: RuleConfig = { ...raw };

  if ('basic' in raw && !isPlainObject(raw.basic)) {
    delete result.basic;
  }
  if ('detail' in raw && !isPlainObject(raw.detail)) {
    delete result.detail;
  }

  return result;
}

function normalizeRoundSeat(raw: unknown): RoundSeatRow | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.round_id !== 'string' ||
    typeof raw.seat !== 'number' ||
    !Number.isFinite(raw.seat) ||
    typeof raw.member_id !== 'string'
  ) {
    return null;
  }

  return {
    round_id: raw.round_id,
    seat: raw.seat,
    member_id: raw.member_id,
    base_point: toFiniteNumber(raw.base_point, 0),
    honba_point: toFiniteNumber(raw.honba_point, 0),
    kyotaku_point: toFiniteNumber(raw.kyotaku_point, 0),
    penalty_point: toFiniteNumber(raw.penalty_point, 0),
    score_delta: toFiniteNumber(raw.score_delta, 0),
    chip_delta: toFiniteNumber(raw.chip_delta, 0),
    han: toNullableNumber(raw.han),
    fu: toNullableNumber(raw.fu),
    is_winner: toFiniteNumber(raw.is_winner, 0),
    is_loser: toFiniteNumber(raw.is_loser, 0),
    is_riichi: toFiniteNumber(raw.is_riichi, 0),
    is_furo: toFiniteNumber(raw.is_furo, 0),
    is_tenpai: toFiniteNumber(raw.is_tenpai, 0),
  };
}

/**
 * DBから取得した rounds + round_seats 結合結果を安全な RoundWithSeats[] へ正規化する
 */
export function parseRoundsWithSeats(raw: unknown): RoundWithSeats[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const parsed: RoundWithSeats[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.round_id !== 'string' ||
      typeof item.game_id !== 'string' ||
      typeof item.round_index !== 'number' ||
      !Number.isFinite(item.round_index) ||
      typeof item.kyoku_name !== 'string' ||
      typeof item.result_type !== 'string'
    ) {
      continue;
    }

    const seats: RoundSeatRow[] = [];
    if (Array.isArray(item.round_seats)) {
      for (const seatItem of item.round_seats) {
        const normalizedSeat = normalizeRoundSeat(seatItem);
        if (normalizedSeat) {
          seats.push(normalizedSeat);
        }
      }
    }

    parsed.push({
      round_id: item.round_id,
      game_id: item.game_id,
      round_index: item.round_index,
      kyoku_name: item.kyoku_name,
      honba: toFiniteNumber(item.honba, 0),
      riichi_sticks: toFiniteNumber(item.riichi_sticks, 0),
      result_type: item.result_type,
      created_at: typeof item.created_at === 'string' ? item.created_at : '',
      round_seats: seats,
    });
  }

  return parsed;
}

/**
 * 1局分の役満記録ペイロードを生成する（局確定・局修正で共通利用）
 */
export function buildYakumanPayloads(
  gameId: string,
  roundId: string,
  round: RoundRecord,
  participants: GameParticipantRow[]
): YakumanPayload[] {
  const payloads: YakumanPayload[] = [];

  if (round.win_type === 'ron' || round.win_type === 'tsumo') {
    if (round.winner && round.yakuman_names && round.yakuman_names.length > 0) {
      const winnerPart = participants.find(
        (p) => p.player_name_snapshot === round.winner
      );
      if (winnerPart) {
        round.yakuman_names.forEach((yName) => {
          payloads.push({
            game_id: gameId,
            round_id: roundId,
            member_id: winnerPart.member_id,
            yakuman_name: yName,
          });
        });
      }
    }
  } else if (round.win_type === 'multi_ron' && round.multi_wins) {
    round.multi_wins.forEach((mw) => {
      const yNames = mw.points_data.yakuman_names;
      if (yNames && yNames.length > 0) {
        const winnerPart = participants.find(
          (p) => p.player_name_snapshot === mw.winner
        );
        if (winnerPart) {
          yNames.forEach((yName) => {
            payloads.push({
              game_id: gameId,
              round_id: roundId,
              member_id: winnerPart.member_id,
              yakuman_name: yName,
            });
          });
        }
      }
    });
  }

  return payloads;
}

/**
 * 1局分の座席詳細計算結果から DB 挿入・更新用の RoundSeatInsert[] を生成する
 */
export function buildRoundSeatPayloads(
  roundId: string,
  computedSeats: ComputedRoundSeatDetail[],
  participants: GameParticipantRow[]
): RoundSeatInsert[] {
  return computedSeats.map((s) => {
    const part = participants.find((pt) => pt.seat === s.seat);
    const memberId = part?.member_id || s.player;

    return {
      round_id: roundId,
      seat: s.seat,
      member_id: memberId,
      base_point: s.basePoint,
      honba_point: s.honbaPoint,
      kyotaku_point: s.kyotakuPoint,
      penalty_point: s.penaltyPoint,
      score_delta: s.scoreDelta,
      chip_delta: 0,
      han: s.han ?? null,
      fu: s.fu ?? null,
      is_winner: s.isWinner ? 1 : 0,
      is_loser: s.isLoser ? 1 : 0,
      is_riichi: s.isRiichi ? 1 : 0,
      is_furo: s.isFuro ? 1 : 0,
      is_tenpai: s.isTenpai ? 1 : 0,
    };
  });
}

/**
 * RPC 引数の Json 型へ安全に変換するヘルパ
 */
export function toRpcJson<T>(value: T): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

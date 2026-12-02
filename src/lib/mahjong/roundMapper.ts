import {
  GameParticipantRow,
  RoundRow,
  RoundSeatRow,
  YakumanRecordRow,
} from '@/types/database';
import { MultiWinDetail, RoundRecord, WinType } from '@/types/mahjong';

export type RoundWithSeats = RoundRow & { round_seats: RoundSeatRow[] };

/**
 * DBから取得した局データ・座席データ・役満記録をドメイン層の RoundRecord[] へ復元する純粋関数
 */
export function mapDbRoundsToRecords(
  typedRounds: RoundWithSeats[],
  partList: GameParticipantRow[],
  yakumanRows: YakumanRecordRow[] = []
): RoundRecord[] {
  const memberNameById = new Map<string, string>();
  for (const p of partList) {
    memberNameById.set(p.member_id, p.player_name_snapshot);
  }

  return typedRounds.map((r) => {
    const seats = r.round_seats || [];
    const winnerSeats = seats.filter((s) => s.is_winner === 1);
    const winnerSeat = winnerSeats[0] || null;
    const loserSeat = seats.find((s) => s.is_loser === 1);
    const riichiSeats = seats.filter((s) => s.is_riichi === 1);
    const furoSeats = seats.filter((s) => s.is_furo === 1);
    const tenpaiSeats = seats.filter((s) => s.is_tenpai === 1);

    const winType = r.result_type as WinType;
    const isSingleWin = winType === 'ron' || winType === 'tsumo';

    const winnerName = winnerSeat ? memberNameById.get(winnerSeat.member_id) ?? null : null;
    const loserName = loserSeat ? memberNameById.get(loserSeat.member_id) ?? null : null;

    const getYakumanNames = (memberId: string | undefined): string[] | undefined => {
      if (!memberId) return undefined;
      const names = yakumanRows
        .filter((y) => y.round_id === r.round_id && y.member_id === memberId)
        .map((y) => y.yakuman_name);
      return names.length > 0 ? names : undefined;
    };

    const multiWins: MultiWinDetail[] | undefined =
      winType === 'multi_ron'
        ? winnerSeats.map((ws) => {
            const yakumanNames = getYakumanNames(ws.member_id);
            return {
              winner: memberNameById.get(ws.member_id) || '',
              points_data: {
                total: ws.base_point,
                han: ws.han || 1,
                fu: ws.fu || 30,
                ...(yakumanNames ? { yakuman_names: yakumanNames } : {}),
              },
            };
          })
        : undefined;

    const singleYakumanNames = isSingleWin ? getYakumanNames(winnerSeat?.member_id) : undefined;

    return {
      round_id: r.round_id,
      round_index: r.round_index,
      kyoku_name: r.kyoku_name,
      honba: r.honba,
      win_type: winType,
      winner: winnerName,
      loser: loserName,
      score: winnerSeat?.base_point || 0,
      han: isSingleWin ? (winnerSeat?.han ?? null) : null,
      fu: isSingleWin ? (winnerSeat?.fu ?? null) : null,
      riichi: riichiSeats
        .map((s) => memberNameById.get(s.member_id))
        .filter((name): name is string => Boolean(name)),
      furo: furoSeats
        .map((s) => memberNameById.get(s.member_id))
        .filter((name): name is string => Boolean(name)),
      tenpai: tenpaiSeats
        .map((s) => memberNameById.get(s.member_id))
        .filter((name): name is string => Boolean(name)),
      multi_wins: multiWins,
      ...(singleYakumanNames ? { yakuman_names: singleYakumanNames } : {}),
    };
  });
}

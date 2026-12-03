/**
 * 合計集計画面用データ取得カスタムフック (useAggregateData.ts)
 * 3層クリーンアーキテクチャの中間層（Hook層）
 *
 * Supabaseから全対局および参加者データをページネーション付きで取得し、
 * 集計画面向けの GameItem[] 配列へマッピングして提供する。
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { GameRow, GameParticipantRow } from '@/types/database';
import { RuleConfig } from '@/types/mahjong';
import { fetchAllRows } from '@/lib/supabasePagination';
import { mapDbRoundsToRecords, RoundWithSeats } from '@/lib/mahjong/roundMapper';
import { recalculateState, calculateGameSettlement } from '@/lib/mahjong/rules';

export interface AggregateParticipant {
  name: string;
  rank: number;
  point: number;
  score: number;
}

export interface GameItem {
  game_id: string;
  played_at: string;
  rule_name: string;
  isInProgress: boolean;
  participants: AggregateParticipant[];
}

/**
 * 進行中対局（status === 'in_progress'）の確定済み局データから、
 * 現時点の持ち点・順位・ポイント（ウマオカ込み）をオンメモリで算出する純粋関数
 */
export function computeInProgressParticipants(
  game: Pick<GameRow, 'rule_config_snapshot'>,
  rawParticipants: GameParticipantRow[],
  rounds: RoundWithSeats[]
): AggregateParticipant[] {
  if (rawParticipants.length === 0) return [];

  const seatSorted = [...rawParticipants].sort((a, b) => a.seat - b.seat);
  const playerNames = seatSorted.map((p) => p.player_name_snapshot);
  const ruleConfig = (game.rule_config_snapshot as unknown as RuleConfig) || {};
  const initScore = ruleConfig.basic?.init_score ?? 25000;

  const sortedRounds = [...rounds].sort((a, b) => a.round_index - b.round_index);
  const history = mapDbRoundsToRecords(sortedRounds, seatSorted);
  const computed = recalculateState(playerNames, initScore, ruleConfig, history);
  const lastRound =
    computed.roundHistory.length > 0
      ? computed.roundHistory[computed.roundHistory.length - 1]
      : undefined;

  const settlements = calculateGameSettlement(
    playerNames,
    computed.scores,
    ruleConfig,
    computed.riichiStick,
    lastRound,
    computed.roundHistory
  );

  return [...settlements]
    .sort((a, b) => a.rank - b.rank)
    .map((s) => ({
      name: s.player,
      rank: s.rank,
      point: s.point,
      score: s.finalScore,
    }));
}

export interface UseAggregateDataReturn {
  games: GameItem[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useAggregateData(): UseAggregateDataReturn {
  const [games, setGames] = useState<GameItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [gList, pList] = await Promise.all([
        fetchAllRows<GameRow>((from, to) =>
          supabase
            .from('games')
            .select('*')
            .order('played_at', { ascending: false })
            .order('game_id', { ascending: true })
            .range(from, to)
        ),
        fetchAllRows<GameParticipantRow>((from, to) =>
          supabase
            .from('game_participants')
            .select('*')
            .order('game_id', { ascending: true })
            .order('seat', { ascending: true })
            .range(from, to)
        ),
      ]);

      const partsByGameId = new Map<string, GameParticipantRow[]>();
      for (const p of pList) {
        const list = partsByGameId.get(p.game_id);
        if (list) {
          list.push(p);
        } else {
          partsByGameId.set(p.game_id, [p]);
        }
      }

      const inProgressIds = gList
        .filter((g) => g.status === 'in_progress')
        .map((g) => g.game_id);

      const roundsByGameId = new Map<string, RoundWithSeats[]>();
      if (inProgressIds.length > 0) {
        const roundRows = await fetchAllRows<RoundWithSeats>(async (from, to) => {
          const { data, error: rErr } = await supabase
            .from('rounds')
            .select('*, round_seats(*)')
            .in('game_id', inProgressIds)
            .order('game_id', { ascending: true })
            .order('round_index', { ascending: true })
            .range(from, to);
          return {
            data: (data as unknown as RoundWithSeats[] | null) ?? null,
            error: rErr,
          };
        });

        for (const r of roundRows) {
          const list = roundsByGameId.get(r.game_id);
          if (list) {
            list.push(r);
          } else {
            roundsByGameId.set(r.game_id, [r]);
          }
        }
      }

      const mapped: GameItem[] = gList.map((g) => {
        const rawParts = partsByGameId.get(g.game_id) ?? [];
        const isInProgress = g.status === 'in_progress';

        const parts: AggregateParticipant[] = isInProgress
          ? computeInProgressParticipants(
              g,
              rawParts,
              roundsByGameId.get(g.game_id) ?? []
            )
          : [...rawParts]
              .sort((a, b) => a.rank - b.rank)
              .map((p) => ({
                name: p.player_name_snapshot,
                rank: p.rank,
                point: Number(p.point),
                score: p.final_score,
              }));

        return {
          game_id: g.game_id,
          played_at: g.played_at || '',
          rule_name: g.rule_name_snapshot || '標準ルール',
          isInProgress,
          participants: parts,
        };
      });

      setGames(mapped);
    } catch (err: unknown) {
      console.error('Failed to load aggregate data:', err);
      setError(err instanceof Error ? err.message : 'データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return {
    games,
    loading,
    error,
    refetch: loadData,
  };
}

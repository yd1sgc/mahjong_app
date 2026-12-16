/**
 * 成績データ取得・マッピングカスタムフック (useStatsData.ts)
 * 3層クリーンアーキテクチャの中間層（Hook層）
 * 
 * Supabaseから全試合・参加者・局・局座席および関連マスタを取得し、
 * ドメイン層（statsCalc.ts）で集計可能な GameData[] / RoundData[] へ整形・提供する。
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  MemberRow,
  RuleTemplateRow,
  GroupRow,
  GameRow,
  GameParticipantRow,
  RoundRow,
  RoundSeatRow,
  YakumanRecordRow,
} from '@/types/database';
import { GameData, RoundData } from '@/lib/mahjong/statsCalc';
import { RuleConfig } from '@/types/mahjong';
import { fetchAllRows } from '@/lib/supabasePagination';
import { formatJstDateSlash } from '@/lib/mahjong/dateFormat';

export interface YakumanDisplayItem {
  id: string;
  game_id: string;
  round_id: string | null;
  member_id: string;
  member_name: string;
  played_at: string;
  yakuman_name: string;
  win_type_label: string; // 'ツモ' | 'ロン' | '-'
}

export interface UseStatsDataReturn {
  games: GameData[];
  rounds: RoundData[];
  groups: GroupRow[];
  rules: RuleTemplateRow[];
  members: MemberRow[];
  yakumanRecords: YakumanDisplayItem[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}


export function useStatsData(): UseStatsDataReturn {
  const [games, setGames] = useState<GameData[]>([]);
  const [rounds, setRounds] = useState<RoundData[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [rules, setRules] = useState<RuleTemplateRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [yakumanRecords, setYakumanRecords] = useState<YakumanDisplayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // 全8テーブルのデータをPromise.allで一括並列取得
      const [
        gamesList,
        partList,
        roundsList,
        seatsList,
        { data: grpData, error: grpErr },
        { data: ruleData, error: ruleErr },
        memList,
        yakumanList,
      ] = await Promise.all([
        fetchAllRows<GameRow>((from, to) =>
          supabase
            .from('games')
            .select('*')
            .neq('status', 'in_progress')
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
        fetchAllRows<RoundRow>((from, to) =>
          supabase
            .from('rounds')
            .select('*')
            .order('game_id', { ascending: true })
            .order('round_index', { ascending: true })
            .order('round_id', { ascending: true })
            .range(from, to)
        ),
        fetchAllRows<RoundSeatRow>((from, to) =>
          supabase
            .from('round_seats')
            .select('*')
            .order('round_id', { ascending: true })
            .order('seat', { ascending: true })
            .range(from, to)
        ),
        supabase.from('groups').select('*').eq('is_archived', 0),
        supabase.from('rule_templates').select('*').eq('is_archived', 0),
        fetchAllRows<MemberRow>((from, to) =>
          supabase
            .from('members')
            .select('*')
            .order('member_id', { ascending: true })
            .range(from, to)
        ),
        fetchAllRows<YakumanRecordRow>((from, to) =>
          supabase
            .from('yakuman_records')
            .select('*')
            .order('created_at', { ascending: false })
            .order('id', { ascending: true })
            .range(from, to)
        ),
      ]);

      if (grpErr) throw new Error(`groups取得失敗: ${grpErr.message}`);
      if (ruleErr) throw new Error(`rule_templates取得失敗: ${ruleErr.message}`);

      if (grpData) setGroups(grpData);
      if (ruleData) setRules(ruleData);
      setMembers(memList);

      // ルールID -> ルール名の正規化マップ作成
      const ruleMap = new Map<string, string>();
      if (ruleData) {
        ruleData.forEach((r) => {
          ruleMap.set(r.rule_id, r.name);
          ruleMap.set(r.name, r.name);
        });
      }

      // 参加者・座席をID単位で事前グルーピング（O(N+M)化）
      const partsByGameId = new Map<string, GameParticipantRow[]>();
      for (const p of partList) {
        const list = partsByGameId.get(p.game_id);
        if (list) {
          list.push(p);
        } else {
          partsByGameId.set(p.game_id, [p]);
        }
      }

      const seatsByRoundId = new Map<string, RoundSeatRow[]>();
      for (const s of seatsList) {
        const list = seatsByRoundId.get(s.round_id);
        if (list) {
          list.push(s);
        } else {
          seatsByRoundId.set(s.round_id, [s]);
        }
      }

      // GameData へマッピング
      const mappedGames: GameData[] = gamesList.map((g) => {
        const parts = [...(partsByGameId.get(g.game_id) ?? [])]
          .sort((a, b) => a.seat - b.seat)
          .map((p) => ({
            seat: p.seat,
            member_id: p.member_id,
            name: p.player_name_snapshot || '不明',
            final_score: p.final_score,
            rank: p.rank,
            point: Number(p.point),
          }));

        const rawRule = g.rule_name_snapshot || '標準ルール';
        const normalizedRule = ruleMap.get(rawRule) || rawRule;

        return {
          game_id: g.game_id,
          played_at: g.played_at || '',
          group_id: g.group_id,
          rule_name: normalizedRule,
          rule_config: (g.rule_config_snapshot as unknown as RuleConfig) || ({} as RuleConfig),
          participants: parts,
        };
      });

      const completedGameIds = new Set(gamesList.map((g) => g.game_id));

      // RoundData へマッピング（完了済み対局に属する局のみ）
      const mappedRounds: RoundData[] = roundsList
        .filter((r) => completedGameIds.has(r.game_id))
        .map((r) => {
          const seats = [...(seatsByRoundId.get(r.round_id) ?? [])]
            .sort((a, b) => a.seat - b.seat)
            .map((s) => ({
              seat: s.seat,
              member_id: s.member_id,
              score_delta: s.score_delta,
              base_point: s.base_point,
              honba_point: s.honba_point,
              kyotaku_point: s.kyotaku_point || 0,
              penalty_point: s.penalty_point || 0,
              is_winner: s.is_winner,
              is_loser: s.is_loser,
              is_riichi: s.is_riichi,
              is_furo: s.is_furo,
              is_tenpai: s.is_tenpai,
            }));

          return {
            round_id: r.round_id,
            game_id: r.game_id,
            round_index: r.round_index,
            kyoku_name: r.kyoku_name,
            honba: r.honba,
            result_type: r.result_type,
            seats,
          };
        });

      // 役満レコードを対局・局・メンバーごとにグループ化して集約
      const memberMap = new Map<string, string>();
      memList.forEach((m) => memberMap.set(m.member_id, m.member_name));

      const gameMap = new Map<string, GameRow>();
      gamesList.forEach((g) => gameMap.set(g.game_id, g));

      const roundMap = new Map<string, RoundRow>();
      roundsList.forEach((r) => roundMap.set(r.round_id, r));

      const groupedMap = new Map<
        string,
        {
          id: string;
          game_id: string;
          round_id: string | null;
          member_id: string;
          member_name: string;
          played_at: string;
          yakumans: string[];
          win_type_label: string;
          created_at: string;
        }
      >();

      yakumanList.forEach((y) => {
        if (!completedGameIds.has(y.game_id)) return;
        const groupKey = y.round_id
          ? `${y.round_id}_${y.member_id}`
          : `${y.game_id}_${y.member_id}_${y.created_at ? y.created_at.slice(0, 16) : ''}`;

        const existing = groupedMap.get(groupKey);
        if (existing) {
          if (!existing.yakumans.includes(y.yakuman_name)) {
            existing.yakumans.push(y.yakuman_name);
          }
        } else {
          const game = gameMap.get(y.game_id);
          const rawDate = game?.played_at || y.created_at || '';
          const dateStr = formatJstDateSlash(rawDate, '-');
          const participantName = partsByGameId
            .get(y.game_id)
            ?.find((p) => p.member_id === y.member_id)?.player_name_snapshot;
          const memberName = memberMap.get(y.member_id) || participantName || '不明';

          let winLabel = '-';
          if (y.round_id) {
            const rd = roundMap.get(y.round_id);
            if (rd) {
              if (rd.result_type === 'tsumo') winLabel = 'ツモ';
              else if (rd.result_type === 'ron' || rd.result_type === 'multi_ron') winLabel = 'ロン';
            }
          }

          groupedMap.set(groupKey, {
            id: y.id,
            game_id: y.game_id,
            round_id: y.round_id,
            member_id: y.member_id,
            member_name: memberName,
            played_at: dateStr,
            yakumans: [y.yakuman_name],
            win_type_label: winLabel,
            created_at: y.created_at,
          });
        }
      });

      const displayItems: YakumanDisplayItem[] = Array.from(groupedMap.values()).map((g) => ({
        id: g.id,
        game_id: g.game_id,
        round_id: g.round_id,
        member_id: g.member_id,
        member_name: g.member_name,
        played_at: g.played_at,
        yakuman_name: g.yakumans.join(' / '),
        win_type_label: g.win_type_label,
      }));

      setGames(mappedGames);
      setRounds(mappedRounds);
      setYakumanRecords(displayItems);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '成績データの取得に失敗しました';
      console.error(msg, err);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    games,
    rounds,
    groups,
    rules,
    members,
    yakumanRecords,
    loading,
    error,
    refetch: fetchData,
  };
}

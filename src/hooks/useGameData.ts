/**
 * 対局データ取得・Realtime購読・ドメイン状態再計算フック
 * Supabase通信および画面復帰（visibilitychange）時の自動再同期を担当
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getInitScore, recalculateState } from '@/lib/mahjong/rules';
import { mapDbRoundsToRecords, mapDbRoundsToRoundData } from '@/lib/mahjong/roundMapper';
import type { RoundData } from '@/lib/mahjong/statsCalc';
import {
  parseRoundsWithSeats,
  parseRuleConfig,
  resolveIsRecorder,
} from '@/lib/mahjong/gamePayloads';
import {
  GameStateSnapshot,
  RuleConfig,
} from '@/types/mahjong';
import {
  GameRow,
  GameParticipantRow,
  YakumanRecordRow,
} from '@/types/database';

export interface UseGameDataReturn {
  loading: boolean;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  error: string | null;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
  game: GameRow | null;
  setGame: React.Dispatch<React.SetStateAction<GameRow | null>>;
  players: string[];
  participants: GameParticipantRow[];
  ruleConfig: RuleConfig;
  baseState: GameStateSnapshot | null;
  detailRounds: RoundData[];
  setBaseState: React.Dispatch<React.SetStateAction<GameStateSnapshot | null>>;
  isRecorder: boolean;
  setIsRecorder: React.Dispatch<React.SetStateAction<boolean>>;
  fetchGameData: () => Promise<void>;
}

export function useGameData(
  gameId: string,
  recorderTokenKey: string
): UseGameDataReturn {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<GameRow | null>(null);
  const [players, setPlayers] = useState<string[]>([]);
  const [participants, setParticipants] = useState<GameParticipantRow[]>([]);
  const [ruleConfig, setRuleConfig] = useState<RuleConfig>({});
  const [baseState, setBaseState] = useState<GameStateSnapshot | null>(null);
  const [detailRounds, setDetailRounds] = useState<RoundData[]>([]);
  const [isRecorder, setIsRecorder] = useState(false);

  // 非同期競合制御（実行中Promiseおよび次回予約Promise）
  const activeFetchPromiseRef = useRef<Promise<void> | null>(null);
  const nextFetchPromiseRef = useRef<Promise<void> | null>(null);
  const isMountedRef = useRef(true);
  const currentUserIdRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // マウント状態ライフサイクル管理（アンマウント後の非同期コールバック防止）
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 1. 対局データの読み込み（Promise合流・直列化保証）
  const fetchGameData = useCallback((): Promise<void> => {
    const runFetch = (): Promise<void> => {
      if (!gameId || !isMountedRef.current) {
        return Promise.resolve();
      }

      // A. 現在フェッチが走っていない場合: 直ちにフェッチを開始
      if (!activeFetchPromiseRef.current) {
        const execute = async () => {
          try {
            if (isMountedRef.current) {
              setLoading(true);
              setError(null);
            }

            // (1)〜(5) games, game_participants, rounds, yakuman_records, auth をPromise.allで一括並列取得
            const [
              { data: gameData, error: gameErr },
              { data: partData, error: partErr },
              { data: roundRows, error: roundErr },
              { data: yakumanRows, error: yakumanErr },
              { data: authData },
            ] = await Promise.all([
              supabase
                .from('games')
                .select('*')
                .eq('game_id', gameId)
                .single(),
              supabase
                .from('game_participants')
                .select('*')
                .eq('game_id', gameId)
                .order('seat', { ascending: true }),
              supabase
                .from('rounds')
                .select('*, round_seats(*)')
                .eq('game_id', gameId)
                .order('round_index', { ascending: true }),
              supabase
                .from('yakuman_records')
                .select('*')
                .eq('game_id', gameId),
              supabase.auth.getUser(),
            ]);

            if (!isMountedRef.current) return;

            if (gameErr || !gameData) {
              throw new Error(gameErr?.message || '対局が見つかりません');
            }

            if (partErr) {
              throw new Error(partErr.message);
            }

            if (roundErr) {
              throw new Error(roundErr.message);
            }

            if (yakumanErr) {
              throw new Error(yakumanErr.message);
            }

            const gRow = gameData as GameRow;
            setGame(gRow);
            const parsedRule = parseRuleConfig(gRow.rule_config_snapshot);
            setRuleConfig(parsedRule);

            const partList = (partData || []) as GameParticipantRow[];
            setParticipants(partList);
            const playerList = partList.map((p) => p.player_name_snapshot);
            setPlayers(playerList);

            const typedRounds = parseRoundsWithSeats(roundRows);
            setDetailRounds(mapDbRoundsToRoundData(typedRounds));
            const history = mapDbRoundsToRecords(
              typedRounds,
              partList,
              (yakumanRows || []) as YakumanRecordRow[]
            );

            // ドメイン層による現在状態の再計算
            const computed = recalculateState(
              playerList,
              getInitScore(parsedRule),
              parsedRule,
              history
            );

            // (4) 記録係判定（authDataはPromise.allで取得済み）
            currentUserIdRef.current = authData?.user?.id ?? null;
            const localToken =
              typeof window !== 'undefined'
                ? localStorage.getItem(recorderTokenKey)
                : null;

            setIsRecorder(
              resolveIsRecorder(gRow, currentUserIdRef.current, localToken)
            );

            setBaseState(computed);
          } catch (e: unknown) {
            if (isMountedRef.current) {
              const msg = e instanceof Error ? e.message : 'データ読み込みに失敗しました';
              setError(msg);
            }
          } finally {
            activeFetchPromiseRef.current = null;
            if (isMountedRef.current) {
              setLoading(false);
            }
          }
        };

        const promise = execute();
        activeFetchPromiseRef.current = promise;
        return promise;
      }

      // B. 現在フェッチが実行中の場合:
      // すでに「次回予約Promise」が存在すれば、その予約Promiseを返却して合流（3回以上の重複通信を防止）
      if (nextFetchPromiseRef.current) {
        return nextFetchPromiseRef.current;
      }

      // 「現在のフェッチが完了した直後に、必ず最新データをもう1度取得する」Promiseを予約
      const nextPromise = activeFetchPromiseRef.current
        .then(() => {
          nextFetchPromiseRef.current = null;
          if (!isMountedRef.current) return;
          return runFetch();
        })
        .catch(() => {
          nextFetchPromiseRef.current = null;
          if (!isMountedRef.current) return;
          return runFetch();
        });

      nextFetchPromiseRef.current = nextPromise;
      return nextPromise;
    };

    return runFetch();
  }, [gameId, recorderTokenKey]);

  // 初回マウント時フェッチ
  useEffect(() => {
    fetchGameData();
  }, [fetchGameData]);

  // 2. Supabase Realtime 購読（他端末での確定を即時受信・切断検知）
  useEffect(() => {
    if (!gameId) return;

    let isChannelActive = true;

    const debouncedFetch = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        fetchGameData();
      }, 250);
    };

    const channel = supabase
      .channel(`game:${gameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rounds',
          filter: `game_id=eq.${gameId}`,
        },
        () => {
          debouncedFetch();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `game_id=eq.${gameId}`,
        },
        (payload) => {
          const updatedGame = payload.new as GameRow;
          setGame(updatedGame);
          const localToken =
            typeof window !== 'undefined'
              ? localStorage.getItem(recorderTokenKey)
              : null;
          setIsRecorder(
            resolveIsRecorder(updatedGame, currentUserIdRef.current, localToken)
          );
          debouncedFetch();
        }
      )
      .subscribe((status) => {
        if (
          isChannelActive &&
          (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED')
        ) {
          debouncedFetch();
        }
      });

    return () => {
      isChannelActive = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [gameId, fetchGameData, recorderTokenKey]);

  // 3. モバイル画面復帰（visibilitychange）およびオンライン復帰時の自動再同期
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchGameData();
      }
    };

    const handleOnline = () => {
      fetchGameData();
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
      }
    };
  }, [fetchGameData]);

  return {
    loading,
    setLoading,
    error,
    setError,
    game,
    setGame,
    players,
    participants,
    ruleConfig,
    baseState,
    detailRounds,
    setBaseState,
    isRecorder,
    setIsRecorder,
    fetchGameData,
  };
}

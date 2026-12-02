/**
 * 麻雀のルール判定・局進行モジュール
 * 連荘・輪荘判定、ノーテン罰符配分、チョンボ処理、ダブロン供託分配、
 * 飛び判定、西入サドンデス、アガリやめ・テンパイやめ判定
 * （React/Supabase完全非依存の純粋関数）
 */

import {
  GameStateSnapshot,
  RoundRecord,
  RuleConfig,
} from '@/types/mahjong';
import { roundUp100, calcPoint, roundTo1Decimal } from './calc';

/**
 * 局インデックスから現在の親プレイヤーを取得
 * @param players プレイヤー名の配列（起家から順に座順4名）
 * @param roundIdx 局インデックス（0: 東1局, 1: 東2局 ...）
 */
export function getDealer(players: string[], roundIdx: number): string {
  if (!players || players.length === 0) return '';
  return players[roundIdx % players.length];
}

/**
 * 局インデックスから局名文字列を生成
 * @param roundIdx 局インデックス（0〜）
 * @returns 局名（例: "東1局", "南4局", "西1局"）
 */
export function getRoundName(roundIdx: number): string {
  const winds = ['東', '南', '西'];
  const windIndex = Math.min(Math.floor(roundIdx / 4), 2);
  const wind = winds[windIndex];
  const kyokuNumber = (roundIdx % 4) + 1;
  return `${wind}${kyokuNumber}局`;
}

/**
 * 放銃者から見てツモ巡が最も近い和了者（上家取り）を取得する純粋関数
 * @param players 座順プレイヤー配列（東・南・西・北）
 * @param loser 放銃者名
 * @param winners 和了者名配列
 */
export function getClosestWinner(players: string[], loser: string, winners: string[]): string {
  if (!loser || winners.length === 0) return winners[0] || '';
  const loserIdx = players.indexOf(loser);
  if (loserIdx === -1) return winners[0] || '';

  const distance = (p: string) => {
    const idx = players.indexOf(p);
    return (idx - loserIdx + players.length) % players.length;
  };

  return [...winners].sort((a, b) => distance(a) - distance(b))[0];
}

/**
 * 局履歴から現在の対局状態（スコア、本場、供託、局数）を完全に再計算する純粋関数
 *
 * @param players プレイヤー配列（東・南・西・北）
 * @param initScore 配給原点（通常25000点）
 * @param ruleConfig ルール設定
 * @param roundHistory これまでに確定した局結果の配列
 * @param currentRiichiDeclared 現在進行中の局でリーチをかけているプレイヤー配列
 * @returns GameStateSnapshot 再計算された対局状態
 */
export function recalculateState(
  players: string[],
  initScore: number,
  ruleConfig: RuleConfig,
  roundHistory: RoundRecord[],
  currentRiichiDeclared: string[] = []
): GameStateSnapshot {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p] = initScore;
  }

  let riichiStick = 0;
  let honba = 0;
  let roundIdx = 0;

  const detailCfg = ruleConfig.detail || {};
  const honbaPt = detailCfg.honba_pt ?? 300;
  const riichiPt = detailCfg.riichi_pt ?? 1000;

  const updatedRoundHistory: RoundRecord[] = [];

  for (const r of roundHistory) {
    const dealer = players[roundIdx % 4];
    const kyokuName = getRoundName(roundIdx);
    const startingRiichiSticks = riichiStick;
    const currentHonba = honba;

    updatedRoundHistory.push({
      ...r,
      kyoku_name: kyokuName,
      starting_riichi_sticks: startingRiichiSticks,
      honba: currentHonba,
    });

    // 当該局のリーチ宣言棒の供託処理
    const roundRiichi = r.riichi || [];
    for (const p of roundRiichi) {
      if (p in scores) {
        scores[p] -= riichiPt;
        riichiStick += 1;
      }
    }

    let dealerContinues = false;
    const winType = r.win_type;
    const winner = r.winner || '';
    const loser = r.loser || '';
    const score = r.score || 0;

    switch (winType) {
      case 'ron': {
        const total = score + honba * honbaPt;
        if (loser in scores) {
          scores[loser] -= total;
        }
        if (winner in scores) {
          scores[winner] += total + riichiStick * riichiPt;
        }
        riichiStick = 0;
        if (winner === dealer) {
          dealerContinues = true;
        }
        break;
      }

      case 'tsumo': {
        const honbaEach = honba * Math.floor(honbaPt / 3);
        if (winner === dealer) {
          // 親ツモ: 子3名が均等に支払い
          const each = Math.floor(score / 3) + honbaEach;
          for (const p of players) {
            if (p !== winner) {
              scores[p] -= each;
              scores[winner] += each;
            }
          }
          scores[winner] += riichiStick * riichiPt;
          dealerContinues = true;
        } else {
          // 子ツモ: 親と子で支払い比率が異なる
          const baseKoPay = roundUp100(score / 4);
          const baseOyaPay = score - baseKoPay * 2;
          const oyaPay = baseOyaPay + honbaEach;
          const koPay = baseKoPay + honbaEach;

          for (const p of players) {
            if (p === winner) continue;
            const pay = p === dealer ? oyaPay : koPay;
            scores[p] -= pay;
            scores[winner] += pay;
          }
          scores[winner] += riichiStick * riichiPt;
        }
        riichiStick = 0;
        break;
      }

      case 'ryukyoku': {
        const tenpai = r.tenpai || [];
        const noten = players.filter((p) => !tenpai.includes(p));
        const nT = tenpai.length;
        const nN = noten.length;

        // テンパイ料の移動（全員テンパイまたは全員ノーテン時は移動なし）
        if (nT > 0 && nT < 4) {
          const bappu = detailCfg.noten_bappu_pt ?? 3000;
          const eachNoten = Math.floor(bappu / nN);
          const eachTenpai = Math.floor(bappu / nT);
          for (const p of noten) {
            scores[p] -= eachNoten;
          }
          for (const p of tenpai) {
            scores[p] += eachTenpai;
          }
        }

        const renchanRule = detailCfg.renchan_rule ?? 'tenpai';
        if (renchanRule === 'tenpai') {
          dealerContinues = tenpai.includes(dealer);
        } else if (renchanRule === 'agari') {
          dealerContinues = false;
        } else if (renchanRule === 'noten') {
          dealerContinues = true;
        }
        break;
      }

      case 'chombo': {
        const chomboPlayer = winner || loser || '';
        if (!chomboPlayer || !players.includes(chomboPlayer)) {
          dealerContinues = true;
          break;
        }
        const chomboRule = detailCfg.chombo_rule ?? 'mangan_pay';
        if (chomboRule === 'mangan_pay') {
          const mBase = detailCfg.mangan_base_pt ?? 8000;
          const oyaPay = Math.floor(mBase / 2);
          const koPay = Math.floor(mBase / 4);

          if (chomboPlayer === dealer) {
            // 親のチョンボ: 子全員に 4000点ずつ支払い
            for (const p of players) {
              if (p !== chomboPlayer) {
                scores[chomboPlayer] -= oyaPay;
                scores[p] += oyaPay;
              }
            }
          } else {
            // 子のチョンボ: 親に 4000点、他2名の子に 2000点ずつ支払い
            for (const p of players) {
              if (p === chomboPlayer) continue;
              const pay = p === dealer ? oyaPay : koPay;
              scores[chomboPlayer] -= pay;
              scores[p] += pay;
            }
          }
        }
        dealerContinues = true;
        break;
      }

      case 'multi_ron': {
        const winsData = r.multi_wins || [];
        const winNames = winsData.map((w) => w.winner);
        const closestWinner = getClosestWinner(players, loser, winNames);

        let isDealerWon = false;

        for (const wd of winsData) {
          const w = wd.winner;
          const pts = (wd.points_data?.total ?? 0) + honba * honbaPt;
          if (loser in scores) {
            scores[loser] -= pts;
          }
          if (w in scores) {
            scores[w] += pts;
          }
          if (w === dealer) {
            isDealerWon = true;
          }
        }

        // 供託リーチ棒は上家取り（最も近い和了者）が総取り
        if (closestWinner && closestWinner in scores) {
          scores[closestWinner] += riichiStick * riichiPt;
        }
        riichiStick = 0;

        if (isDealerWon) {
          dealerContinues = true;
        }
        break;
      }

      case 'mid_ryukyoku': {
        const ryukyokuType = r.ryukyoku_type || 'other';
        dealerContinues = true;
        if (
          ryukyokuType !== 'other' &&
          (detailCfg as Record<string, unknown>)[ryukyokuType] === 'ryukyoku'
        ) {
          dealerContinues = false;
        }
        break;
      }
    }

    // 連荘・輪荘および本場数の更新
    if (winType === 'chombo') {
      // チョンボ時は本場・局数を据え置き（ノーカウント）
    } else if (winType === 'ryukyoku' || winType === 'mid_ryukyoku') {
      honba += 1;
      if (!dealerContinues) {
        roundIdx += 1;
      }
    } else {
      if (dealerContinues) {
        honba += 1;
      } else {
        roundIdx += 1;
        honba = 0;
      }
    }
  }

  // 現在進行中の局のリーチ宣言を反映
  for (const p of currentRiichiDeclared) {
    if (p in scores) {
      scores[p] -= riichiPt;
      riichiStick += 1;
    }
  }

  return {
    players: [...players],
    scores: { ...scores },
    roundIdx,
    honba,
    riichiStick,
    roundHistory: updatedRoundHistory,
    riichiDeclared: [...currentRiichiDeclared],
    furoDeclared: [],
  };
}

/**
 * 対局の終了条件を判定する純粋関数
 *
 * @param scores 現在のプレイヤー持ち点
 * @param roundIdx 現在の局インデックス（0: 東1局, 3: 東4局, 7: 南4局, 8: 西1局 ...）
 * @param players プレイヤー配列
 * @param ruleConfig ルール設定
 * @param roundHistory 直前までの局履歴
 * @returns 終了理由文字列（対局続行時は null）
 */
export function checkGameEnd(
  scores: Record<string, number>,
  roundIdx: number,
  players: string[],
  ruleConfig: RuleConfig,
  roundHistory: RoundRecord[] = []
): string | null {
  const basic = ruleConfig.basic || ruleConfig;
  const detail = ruleConfig.detail || {};

  // 1. 飛び終了判定
  const tobiEnd = detail.tobi_end ?? 'under_zero';
  if (tobiEnd === 'under_zero') {
    for (const [p, s] of Object.entries(scores)) {
      if (s < 0) {
        return `飛び終了（${p} が0点未満）`;
      }
    }
  } else if (tobiEnd === 'zero_or_less') {
    for (const [p, s] of Object.entries(scores)) {
      if (s <= 0) {
        return `飛び終了（${p} が0点以下）`;
      }
    }
  }

  const scoreValues = Object.values(scores);
  const topScore = Math.max(...scoreValues);
  const topPlayers = Object.entries(scores)
    .filter(([, s]) => s === topScore)
    .map(([p]) => p);

  const gameLength = basic.game_length ?? 'hanchan';
  const retScore = basic.return_score ?? 30000;
  const westExt = detail.west_extension ?? 'under_30000';

  // 最終局の基準インデックス（東風戦: 3 (東4局), 半荘戦: 7 (南4局)）
  const finalIdx = gameLength === 'tonpu' ? 3 : 7;
  const nextWindName = gameLength === 'tonpu' ? '南' : '西';
  const finalWindName = gameLength === 'tonpu' ? '東' : '南';

  // 2. アガリやめ・テンパイやめ判定
  if (roundIdx >= finalIdx) {
    const dealer = players[roundIdx % players.length];
    if (topScore >= retScore || westExt === 'none' || westExt === 'fixed_nan4') {
      if (topPlayers.includes(dealer)) {
        if (roundHistory.length > 0) {
          const lastRound = roundHistory[roundHistory.length - 1];
          if (lastRound.kyoku_name === getRoundName(roundIdx)) {
            if (detail.agari_yame !== false && detail.agari_yame !== 'none') {
              const winT = lastRound.win_type;
              if (
                (winT === 'ron' || winT === 'tsumo') &&
                lastRound.winner === dealer
              ) {
                return 'アガリやめ（親トップ）';
              } else if (
                winT === 'multi_ron' &&
                (lastRound.multi_wins || []).some((wd) => wd.winner === dealer)
              ) {
                return 'アガリやめ（親トップ）';
              }
            }
            if (detail.tenpai_yame ?? true) {
              if (
                lastRound.win_type === 'ryukyoku' &&
                (lastRound.tenpai || []).includes(dealer)
              ) {
                return 'テンパイやめ（親トップ）';
              }
            }
          }
        }
      }
    }
  }

  const limitIdx = finalIdx + 1;

  // 3. 延長なしの場合の終了判定
  if (westExt === 'none' || westExt === 'fixed_nan4') {
    if (roundIdx >= limitIdx) {
      return `${finalWindName}4局終了`;
    }
  } else {
    // 4. 西入 / サドンデス判定
    if (topScore >= retScore) {
      // 南4局終了時点でトップが返り点以上なら終了
      const hasNextWindRound = roundHistory.some((r) =>
        r.kyoku_name.startsWith(nextWindName)
      );
      if (roundIdx === limitIdx && !hasNextWindRound) {
        return `${finalWindName}4局終了（トップ ${topScore.toLocaleString()}点）`;
      } else if (roundIdx >= limitIdx) {
        return `サドンデス終了（トップ ${topScore.toLocaleString()}点）`;
      }
    } else if (roundIdx >= limitIdx + 4) {
      // 延長しても決着がつかなかった場合（西4局終了）
      return `${nextWindName}4局終了（延長終了）`;
    }
  }

  return null;
}

export interface SettlementPlayerResult {
  player: string;
  seat: number; // 1:東, 2:南, 3:西, 4:北
  finalScore: number; // 供託加算後の最終素点
  rawScore: number; // 供託加算前の素点
  rank: number; // 1〜4
  point: number; // ウマオカ・飛び賞計算後の確定pt (例: 58.0)
  tobiPoint?: number; // 飛び賞による移動pt (例: +10.0, -10.0, 0.0)
  chomboPenalty?: number; // チョンボ（最終pt減点方式）による減点pt (例: 20.0, 0)
}

/**
 * 基準プレイヤーから見てツモ順（下流）が近い順にプレイヤー配列をソートする純粋関数
 */
export function sortByTurnDistance(
  players: string[],
  basePlayer: string,
  targetPlayers: string[]
): string[] {
  if (!basePlayer || targetPlayers.length === 0) return [...targetPlayers];
  const baseIdx = players.indexOf(basePlayer);
  if (baseIdx === -1) return [...targetPlayers];

  const distance = (p: string) => {
    const idx = players.indexOf(p);
    if (idx === -1) return 999;
    return (idx - baseIdx + players.length) % players.length;
  };

  return [...targetPlayers].sort((a, b) => distance(a) - distance(b));
}

/**
 * 端数を上家優先で 0.1pt ずつ配分する純粋ヘルパー関数
 */
function distributeSplitPoints(
  totalPt: number,
  orderedRecipients: string[]
): Record<string, number> {
  const result: Record<string, number> = {};
  if (orderedRecipients.length === 0 || totalPt <= 0) return result;

  const count = orderedRecipients.length;
  const baseShare = Math.floor((totalPt / count) * 10) / 10;
  let remainingTenths = Math.round((totalPt - baseShare * count) * 10);

  for (const p of orderedRecipients) {
    let share = baseShare;
    if (remainingTenths > 0) {
      share = Math.round((share + 0.1) * 10) / 10;
      remainingTenths -= 1;
    }
    result[p] = (result[p] ?? 0) + share;
  }
  return result;
}

/**
 * 終局時の飛び賞移動ポイントを算出する純粋関数
 *
 * @param players 座順プレイヤー配列（東・南・西・北）
 * @param scores 最終素点マップ
 * @param ruleConfig ルール設定
 * @param lastRound 直前局の確定データ
 * @param topPlayer 暫定1位（トップ）のプレイヤー名
 * @returns 各プレイヤーの飛び賞増減ptマップ（ゼロサム保証）
 */
export function calculateTobiBonus(
  players: string[],
  scores: Record<string, number>,
  ruleConfig: RuleConfig = {},
  lastRound?: RoundRecord,
  topPlayer?: string
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const p of players) {
    result[p] = 0;
  }

  const detailCfg = ruleConfig.detail || {};
  const tobiPt = detailCfg.tobi_pt ?? 0;
  if (tobiPt <= 0 || !lastRound) {
    return result;
  }

  // トビ判定基準: zero_or_less の場合は <= 0, それ以外（under_zero / none）は < 0
  const tobiEnd = detailCfg.tobi_end ?? 'under_zero';
  const isTobi = (score: number) =>
    tobiEnd === 'zero_or_less' ? score <= 0 : score < 0;

  // 箱下のプレイヤーを特定
  const tobiPlayers = players.filter((p) => isTobi(scores[p] ?? 25000));
  if (tobiPlayers.length === 0) {
    return result;
  }

  const multiWinnerRule = detailCfg.tobi_multi_winner ?? 'atama_hane';
  const notenRule = detailCfg.tobi_noten_rule ?? 'none';
  const winType = lastRound.win_type;

  for (const loser of tobiPlayers) {
    let recipients: string[] = [];
    let distributionMode: 'single' | 'split' = 'single';

    if (winType === 'ron') {
      const winner = lastRound.winner || '';
      if (winner && players.includes(winner)) {
        recipients = [winner];
      }
    } else if (winType === 'tsumo') {
      const winner = lastRound.winner || '';
      if (winner && players.includes(winner)) {
        recipients = [winner];
      }
    } else if (winType === 'multi_ron') {
      const winners = (lastRound.multi_wins || [])
        .map((w) => w.winner)
        .filter((w) => w && players.includes(w));
      if (winners.length === 0 && lastRound.winner && players.includes(lastRound.winner)) {
        winners.push(lastRound.winner);
      }

      if (winners.length > 0) {
        if (multiWinnerRule === 'split') {
          recipients = sortByTurnDistance(players, loser, winners);
          distributionMode = 'split';
        } else {
          const closest = getClosestWinner(players, loser, winners);
          if (closest) recipients = [closest];
        }
      }
    } else if (winType === 'ryukyoku' || winType === 'mid_ryukyoku') {
      if (notenRule === 'none') {
        continue;
      } else if (notenRule === 'top') {
        const top = topPlayer || players[0];
        if (top && players.includes(top)) {
          recipients = [top];
        }
      } else if (notenRule === 'atama_hane') {
        const tenpaiList = (lastRound.tenpai || []).filter((p) => players.includes(p));
        if (tenpaiList.length > 0) {
          const sorted = sortByTurnDistance(players, loser, tenpaiList);
          recipients = [sorted[0]];
        }
      } else if (notenRule === 'split') {
        const tenpaiList = (lastRound.tenpai || []).filter((p) => players.includes(p));
        if (tenpaiList.length > 0) {
          recipients = sortByTurnDistance(players, loser, tenpaiList);
          distributionMode = 'split';
        }
      }
    }

    if (recipients.length === 0) {
      continue;
    }

    // 飛んだプレイヤーから徴収
    result[loser] = Math.round((result[loser] - tobiPt) * 10) / 10;

    if (distributionMode === 'single') {
      const recipient = recipients[0];
      result[recipient] = Math.round((result[recipient] + tobiPt) * 10) / 10;
    } else {
      const shares = distributeSplitPoints(tobiPt, recipients);
      for (const [p, share] of Object.entries(shares)) {
        result[p] = Math.round((result[p] + share) * 10) / 10;
      }
    }
  }

  return result;
}

/**
 * 終局時の精算計算を行う純粋関数
 * 1. 供託リーチ棒のトップ加算
 * 2. 素点降順・同点起家優先による順位決定 (1〜4位)
 * 3. calcPoint によるウマオカポイント算出
 * 4. 飛び賞の計算・合算
 * 5. 合計0.0ptにするための端数（0.1pt）ゼロサム調整（トップで吸収）
 */
export function calculateGameSettlement(
  players: string[],
  scores: Record<string, number>,
  ruleConfig: RuleConfig = {},
  remainingRiichiSticks: number = 0,
  lastRound?: RoundRecord,
  roundHistory?: RoundRecord[]
): SettlementPlayerResult[] {
  const riichiPt = ruleConfig.detail?.riichi_pt ?? 1000;
  const stickBonus = remainingRiichiSticks * riichiPt;

  // 1. 各プレイヤーの生スコアを整理
  const rawList = players.map((p, idx) => ({
    player: p,
    seat: idx + 1,
    rawScore: scores[p] ?? 25000,
    finalScore: scores[p] ?? 25000,
  }));

  // 2. 暫定順位決定（素点降順、同点は起家・座順優先）
  rawList.sort((a, b) => {
    if (b.rawScore !== a.rawScore) {
      return b.rawScore - a.rawScore;
    }
    return a.seat - b.seat;
  });

  // 3. トップ（1位）に供託リーチ棒を加算
  if (stickBonus > 0 && rawList.length > 0) {
    rawList[0].finalScore += stickBonus;
  }

  // 供託加算後に再ソート
  rawList.sort((a, b) => {
    if (b.finalScore !== a.finalScore) {
      return b.finalScore - a.finalScore;
    }
    return a.seat - b.seat;
  });

  const topPlayer = rawList[0]?.player;

  // 4. 飛び賞の計算
  const tobiBonusMap = calculateTobiBonus(
    players,
    scores,
    ruleConfig,
    lastRound,
    topPlayer
  );

  // 5. チョンボ回数集計（pt_penalty 設定時のみ適用）およびポイント計算（ウマオカ + 飛び賞）
  const chomboCounts: Record<string, number> = {};
  const isPtPenalty = ruleConfig.detail?.chombo_rule === 'pt_penalty';
  if (isPtPenalty && roundHistory && roundHistory.length > 0) {
    for (const r of roundHistory) {
      if (r.win_type === 'chombo') {
        const chomboPlayer = r.winner || r.loser || '';
        if (chomboPlayer) {
          chomboCounts[chomboPlayer] = (chomboCounts[chomboPlayer] ?? 0) + 1;
        }
      }
    }
  }
  const chomboPtPerCount = ruleConfig.detail?.chombo_pt ?? 20;

  const results: SettlementPlayerResult[] = rawList.map((item, idx) => {
    const rank = idx + 1;
    const chomboCount = isPtPenalty ? (chomboCounts[item.player] ?? 0) : 0;
    const chomboPenalty = chomboCount * chomboPtPerCount;
    const basePt = calcPoint(item.finalScore, rank, ruleConfig, chomboCount);
    const tobiPt = tobiBonusMap[item.player] ?? 0;
    const totalPt = roundTo1Decimal(basePt + tobiPt);
    return {
      ...item,
      rank,
      point: totalPt,
      tobiPoint: tobiPt,
      chomboPenalty,
    };
  });

  // 6. ゼロ和検算（端数調整：チョンボpt減点分はトップに吸収させない）
  const totalPt = results.reduce((sum, r) => sum + r.point, 0);
  const expectedTotalPt = -results.reduce((sum, r) => sum + (r.chomboPenalty ?? 0), 0);
  const roundedDiff = Math.round((totalPt - expectedTotalPt) * 10) / 10;
  if (Math.abs(roundedDiff) > 0.0001 && results.length > 0) {
    results[0].point = Math.round((results[0].point - roundedDiff) * 10) / 10;
  }

  return results;
}

/**
 * 局修正・連鎖再計算用: 各局および各座席の詳細計算データ型
 */
export interface ComputedRoundSeatDetail {
  seat: number; // 1..4
  player: string;
  basePoint: number;
  honbaPoint: number;
  kyotakuPoint: number;
  penaltyPoint: number;
  scoreDelta: number;
  isWinner: boolean;
  isLoser: boolean;
  isRiichi: boolean;
  isFuro: boolean;
  isTenpai: boolean;
  han?: number | null;
  fu?: number | null;
}

export interface ComputeRoundSeatDetailsParams {
  players: string[];
  round: RoundRecord;
  startRiichiSticks: number;
  startHonba: number;
  scoresBefore: Record<string, number>;
  scoresAfter: Record<string, number>;
  ruleConfig: RuleConfig;
  furoPlayers?: string[];
  defaultHan?: number;
  defaultFu?: number;
}

/**
 * 1局のスコア変動前後の差分から、各座席の詳細内訳（素点・本場・供託・罰符）を純粋計算する関数
 * basePoint + honbaPoint + kyotakuPoint + penaltyPoint === scoreDelta を恒等式として100%保証
 */
export function computeRoundSeatDetails({
  players,
  round,
  startRiichiSticks,
  startHonba,
  scoresBefore,
  scoresAfter,
  ruleConfig,
  furoPlayers,
  defaultHan,
  defaultFu,
}: ComputeRoundSeatDetailsParams): ComputedRoundSeatDetail[] {
  const detailCfg = ruleConfig.detail || {};
  const honbaPt = detailCfg.honba_pt ?? 300;
  const riichiPt = detailCfg.riichi_pt ?? 1000;
  const bappu = detailCfg.noten_bappu_pt ?? 3000;

  const winType = round.win_type;
  const winner = round.winner || '';
  const loser = round.loser || '';
  const score = round.score || 0;
  const roundRiichi = round.riichi || [];
  const multiWins = round.multi_wins || [];
  const winNames = multiWins.map((w) => w.winner);
  const closestWinner =
    winType === 'multi_ron' ? getClosestWinner(players, loser, winNames) : '';

  // 当該局で新たにリーチ棒を出した人数と、場に集まった総供託点
  const roundRiichiCount = roundRiichi.length;
  const totalKyotaku = (startRiichiSticks + roundRiichiCount) * riichiPt;

  return players.map((p, idx) => {
    const seat = idx + 1;
    const isWin =
      winType === 'multi_ron'
        ? multiWins.some((w) => w.winner === p)
        : winner === p;
    const isLose = loser === p;
    const isRiichi = roundRiichi.includes(p);
    const isTenpai = (round.tenpai || []).includes(p);
    const effectiveFuro = furoPlayers ?? (round.furo || []);
    const isFuro = effectiveFuro.includes(p);

    const scoreDelta = (scoresAfter[p] ?? 0) - (scoresBefore[p] ?? 0);

    let basePoint = 0;
    let honbaPoint = 0;
    let kyotakuPoint = 0;
    let penaltyPoint = 0;

    if (winType === 'ron') {
      if (isWin) {
        basePoint = score;
        honbaPoint = startHonba * honbaPt;
        // 和了者は場の総供託点を全回収。自身が立直していた場合は供託-1000点と相殺された純収支
        kyotakuPoint = totalKyotaku - (isRiichi ? riichiPt : 0);
      } else if (isLose) {
        basePoint = -score;
        honbaPoint = -startHonba * honbaPt;
        kyotakuPoint = isRiichi ? -riichiPt : 0;
      } else {
        kyotakuPoint = isRiichi ? -riichiPt : 0;
      }
    } else if (winType === 'tsumo') {
      if (isWin) {
        basePoint = score;
        honbaPoint = startHonba * honbaPt;
        kyotakuPoint = totalKyotaku - (isRiichi ? riichiPt : 0);
      } else {
        kyotakuPoint = isRiichi ? -riichiPt : 0;
        const honbaEach = -startHonba * Math.floor(honbaPt / 3);
        honbaPoint = honbaEach;
        basePoint = scoreDelta - honbaPoint - kyotakuPoint;
      }
    } else if (winType === 'multi_ron') {
      if (isWin) {
        const myWin = multiWins.find((w) => w.winner === p);
        basePoint = myWin?.points_data?.total ?? 0;
        honbaPoint = startHonba * honbaPt;
        if (p === closestWinner) {
          kyotakuPoint = totalKyotaku - (isRiichi ? riichiPt : 0);
        } else {
          kyotakuPoint = isRiichi ? -riichiPt : 0;
        }
      } else if (isLose) {
        const totalBase = multiWins.reduce((sum, w) => sum + (w.points_data?.total ?? 0), 0);
        basePoint = -totalBase;
        honbaPoint = -multiWins.length * (startHonba * honbaPt);
        kyotakuPoint = isRiichi ? -riichiPt : 0;
      } else {
        kyotakuPoint = isRiichi ? -riichiPt : 0;
      }
    } else if (winType === 'ryukyoku') {
      kyotakuPoint = isRiichi ? -riichiPt : 0;
      const tenpaiList = round.tenpai || [];
      const nT = tenpaiList.length;
      const nN = 4 - nT;
      if (nT > 0 && nT < 4) {
        if (isTenpai) {
          penaltyPoint = Math.floor(bappu / nT);
        } else {
          penaltyPoint = -Math.floor(bappu / nN);
        }
      }
    } else if (winType === 'mid_ryukyoku') {
      kyotakuPoint = isRiichi ? -riichiPt : 0;
    } else if (winType === 'chombo') {
      penaltyPoint = scoreDelta;
    }

    let hanVal: number | null = null;
    let fuVal: number | null = null;
    if (isWin) {
      if (winType === 'multi_ron') {
        const myWin = multiWins.find((w) => w.winner === p);
        hanVal = myWin?.points_data?.han ?? null;
        fuVal = myWin?.points_data?.fu ?? null;
      } else {
        hanVal = round.han ?? defaultHan ?? null;
        fuVal = round.fu ?? defaultFu ?? null;
      }
    }

    return {
      seat,
      player: p,
      basePoint,
      honbaPoint,
      kyotakuPoint,
      penaltyPoint,
      scoreDelta,
      isWinner: isWin,
      isLoser: isLose,
      isRiichi,
      isFuro,
      isTenpai,
      han: hanVal,
      fu: fuVal,
    };
  });
}

export interface ComputedRoundDetail {
  roundId?: string;
  roundIndex: number;
  kyokuName: string;
  honba: number;
  riichiSticks: number;
  resultType: string;
  scoresBefore: Record<string, number>;
  scoresAfter: Record<string, number>;
  seatDetails: ComputedRoundSeatDetail[];
}

/**
 * 局履歴全体から各局の開始時状態・終了時状態および各座席の詳細収支を純粋再計算する関数
 * 副作用ゼロで第0局から決定論的に算出
 */
export function computeAllRoundsDetails(
  players: string[],
  initScore: number,
  ruleConfig: RuleConfig,
  roundHistory: RoundRecord[]
): ComputedRoundDetail[] {
  const scores: Record<string, number> = {};
  for (const p of players) {
    scores[p] = initScore;
  }

  let riichiStick = 0;
  let honba = 0;
  let roundIdx = 0;

  const detailCfg = ruleConfig.detail || {};
  const honbaPt = detailCfg.honba_pt ?? 300;
  const riichiPt = detailCfg.riichi_pt ?? 1000;

  const results: ComputedRoundDetail[] = [];

  for (let rIdx = 0; rIdx < roundHistory.length; rIdx++) {
    const r = roundHistory[rIdx];
    const dealer = players[roundIdx % 4];
    const kyokuName = getRoundName(roundIdx);
    const startRiichi = riichiStick;
    const startHonba = honba;

    const scoresBefore = { ...scores };

    // 当該局のリーチ宣言棒の供託処理
    const roundRiichi = r.riichi || [];
    for (const p of roundRiichi) {
      if (p in scores) {
        scores[p] -= riichiPt;
        riichiStick += 1;
      }
    }

    let dealerContinues = false;
    const winType = r.win_type;
    const winner = r.winner || '';
    const loser = r.loser || '';
    const score = r.score || 0;

    switch (winType) {
      case 'ron': {
        const total = score + honba * honbaPt;
        if (loser in scores) {
          scores[loser] -= total;
        }
        if (winner in scores) {
          scores[winner] += total + riichiStick * riichiPt;
        }
        riichiStick = 0;
        if (winner === dealer) {
          dealerContinues = true;
        }
        break;
      }

      case 'tsumo': {
        const honbaEach = honba * Math.floor(honbaPt / 3);
        if (winner === dealer) {
          const each = Math.floor(score / 3) + honbaEach;
          for (const p of players) {
            if (p !== winner) {
              scores[p] -= each;
              scores[winner] += each;
            }
          }
          scores[winner] += riichiStick * riichiPt;
          dealerContinues = true;
        } else {
          const baseKoPay = roundUp100(score / 4);
          const baseOyaPay = score - baseKoPay * 2;
          const oyaPay = baseOyaPay + honbaEach;
          const koPay = baseKoPay + honbaEach;

          for (const p of players) {
            if (p === winner) continue;
            const pay = p === dealer ? oyaPay : koPay;
            scores[p] -= pay;
            scores[winner] += pay;
          }
          scores[winner] += riichiStick * riichiPt;
        }
        riichiStick = 0;
        break;
      }

      case 'ryukyoku': {
        const tenpai = r.tenpai || [];
        const noten = players.filter((p) => !tenpai.includes(p));
        const nT = tenpai.length;
        const nN = noten.length;

        if (nT > 0 && nT < 4) {
          const bappu = detailCfg.noten_bappu_pt ?? 3000;
          const eachNoten = Math.floor(bappu / nN);
          const eachTenpai = Math.floor(bappu / nT);
          for (const p of noten) {
            scores[p] -= eachNoten;
          }
          for (const p of tenpai) {
            scores[p] += eachTenpai;
          }
        }

        const renchanRule = detailCfg.renchan_rule ?? 'tenpai';
        if (renchanRule === 'tenpai') {
          dealerContinues = tenpai.includes(dealer);
        } else if (renchanRule === 'agari') {
          dealerContinues = false;
        } else if (renchanRule === 'noten') {
          dealerContinues = true;
        }
        break;
      }

      case 'chombo': {
        const chomboPlayer = winner || loser || '';
        if (!chomboPlayer || !players.includes(chomboPlayer)) {
          dealerContinues = true;
          break;
        }
        const chomboRule = detailCfg.chombo_rule ?? 'mangan_pay';
        if (chomboRule === 'mangan_pay') {
          const mBase = detailCfg.mangan_base_pt ?? 8000;
          const oyaPay = Math.floor(mBase / 2);
          const koPay = Math.floor(mBase / 4);

          if (chomboPlayer === dealer) {
            for (const p of players) {
              if (p !== chomboPlayer) {
                scores[chomboPlayer] -= oyaPay;
                scores[p] += oyaPay;
              }
            }
          } else {
            for (const p of players) {
              if (p === chomboPlayer) continue;
              const pay = p === dealer ? oyaPay : koPay;
              scores[chomboPlayer] -= pay;
              scores[p] += pay;
            }
          }
        }
        dealerContinues = true;
        break;
      }

      case 'multi_ron': {
        const winsData = r.multi_wins || [];
        const winNames = winsData.map((w) => w.winner);
        const closestWinner = getClosestWinner(players, loser, winNames);

        let isDealerWon = false;
        for (const wd of winsData) {
          const w = wd.winner;
          const pts = (wd.points_data?.total ?? 0) + honba * honbaPt;
          if (loser in scores) {
            scores[loser] -= pts;
          }
          if (w in scores) {
            scores[w] += pts;
          }
          if (w === dealer) {
            isDealerWon = true;
          }
        }

        if (closestWinner && closestWinner in scores) {
          scores[closestWinner] += riichiStick * riichiPt;
        }
        riichiStick = 0;

        if (isDealerWon) {
          dealerContinues = true;
        }
        break;
      }

      case 'mid_ryukyoku': {
        const ryukyokuType = r.ryukyoku_type || 'other';
        dealerContinues = true;
        if (
          ryukyokuType !== 'other' &&
          (detailCfg as Record<string, unknown>)[ryukyokuType] === 'ryukyoku'
        ) {
          dealerContinues = false;
        }
        break;
      }
    }

    const scoresAfter = { ...scores };

    // 座席ごとの詳細収支を純粋共通関数で決定論的に算出
    const seatDetails = computeRoundSeatDetails({
      players,
      round: r,
      startRiichiSticks: startRiichi,
      startHonba,
      scoresBefore,
      scoresAfter,
      ruleConfig,
    });

    results.push({
      roundId: r.round_id,
      roundIndex: rIdx,
      kyokuName,
      honba: startHonba,
      riichiSticks: startRiichi,
      resultType: winType,
      scoresBefore,
      scoresAfter,
      seatDetails,
    });

    // 次局の本場・親番進行
    if (winType === 'chombo') {
      // チョンボ時は本場・局数を据え置き（ノーカウント）
    } else if (winType === 'ryukyoku' || winType === 'mid_ryukyoku') {
      honba += 1;
      if (!dealerContinues) {
        roundIdx += 1;
      }
    } else {
      if (dealerContinues) {
        honba += 1;
      } else {
        roundIdx += 1;
        honba = 0;
      }
    }
  }

  return results;
}

/**
 * プレイヤーが立直宣言可能かどうかを判定する純粋関数
 *
 * @param score 現在の持ち点
 * @param ruleConfig ルール設定
 * @param isFuro 副露中かどうか
 * @returns boolean 立直可能なら true
 */
export function canDeclareRiichi(
  score: number,
  ruleConfig: RuleConfig,
  isFuro: boolean = false
): boolean {
  if (isFuro) return false;

  const detail = ruleConfig.detail || {};
  const riichiPt = detail.riichi_pt ?? 1000;
  const tobiEnd = detail.tobi_end ?? 'under_zero';

  // トビなし（none）の場合は、箱下（マイナス）や1000点未満であっても点棒を借りて立直可能
  if (tobiEnd === 'none') {
    return true;
  }

  // 0点以下で飛び終了の場合、供託後に0点になると即トビになるため、1000点超が必要
  if (tobiEnd === 'zero_or_less') {
    return score > riichiPt;
  }

  // 0点未満で飛び終了（under_zero: デフォルト）の場合、供託後に0点になってもセーフ
  return score >= riichiPt;
}


import { describe, it, expect } from 'vitest';
import {
  calculateStyleRadar,
  RADAR_BASELINE,
  RADAR_MAX_SCORE,
  RADAR_MIN_SCORE,
} from '@/lib/mahjong/styleRadar';
import { RoundStatsRow } from '@/lib/mahjong/statsCalc';

function makeRow(overrides: Partial<RoundStatsRow> & { name: string }): RoundStatsRow {
  return {
    kyokuCount: 100,
    agariRate: 22.0,
    tsumoRate: 40.0,
    houjuRate: 12.0,
    agariHoujuDiff: 10.0,
    tenpaiRate: 45.0,
    notenBappu: 0,
    kyotakuPoint: 0,
    avgAgari: 6500,
    riichiAvgAgari: 7500,
    furoAvgAgari: 5000,
    damaAvgAgari: 6000,
    efficiency: 1.2,
    kyokuShuuchi: 100,
    riichiHoujuRate: 30,
    furoHoujuRate: 20,
    damaHoujuRate: 10,
    avgHouju: 5500,
    riichiRate: 18.0,
    riichiAgariRate: 50.0,
    riichiHoujuRate2: 12.0,
    furoRate: 28.0,
    furoAgariRate: 40.0,
    furoHoujuRate2: 18.0,
    damaAgariRate: 20.0,
    oyaKyoku: 25,
    koKyoku: 75,
    oyaRenchanRate: 30.0,
    oyaKyokuShuuchi: 150,
    koKyokuShuuchi: 50,
    oyaAgariRate: 25.0,
    koAgariRate: 20.0,
    oyaHoujuRate: 10.0,
    koHoujuRate: 12.0,
    oyaAvgAgariPt: 8000,
    koAvgAgariPt: 6000,
    tsumorareRate: 0,
    tsumorareLossPerKyoku: 0,
    oyaKaburiRate: 0,
    oyaKaburiLossPerOyaKyoku: 0,
    manganTsumorareRate: 0,
    orasuTopCount: 0,
    orasuTopLost: 0,
    orasuTopLostRate: 0,
    orasuChaseCount: 0,
    orasuComebackTop: 0,
    orasuComebackTopRate: 0,
    orasuRankUp: 0,
    orasuRankUpRate: 0,
    orasuDropEligibleCount: 0,
    orasuRankDown: 0,
    orasuRankDownRate: 0,
    ...overrides,
  };
}

describe('styleRadar - 6軸レーダー算出ロジック', () => {
  it('空配列の場合は null を返すこと', () => {
    expect(calculateStyleRadar([])).toBeNull();
  });

  it('1名または全員同値の場合は全軸が基準値(55)になること', () => {
    const single = calculateStyleRadar([makeRow({ name: 'A' })]);
    expect(single).not.toBeNull();
    expect(single!.players[0].scores).toEqual([
      RADAR_BASELINE,
      RADAR_BASELINE,
      RADAR_BASELINE,
      RADAR_BASELINE,
      RADAR_BASELINE,
      RADAR_BASELINE,
    ]);

    const same = calculateStyleRadar([
      makeRow({ name: 'A' }),
      makeRow({ name: 'B' }),
      makeRow({ name: 'C' }),
    ]);
    expect(same).not.toBeNull();
    same!.players.forEach((p) => {
      expect(p.scores).toEqual([55, 55, 55, 55, 55, 55]);
    });
  });

  it('6軸の順序と平均値計算（%は小数1桁・点は整数）が正しいこと', () => {
    const res = calculateStyleRadar([
      makeRow({ name: 'A', agariRate: 25.0, houjuRate: 9.0, avgAgari: 7200, riichiRate: 20.0, furoRate: 24.0, tenpaiRate: 50.0 }),
      makeRow({ name: 'B', agariRate: 20.0, houjuRate: 14.0, avgAgari: 6401, riichiRate: 16.0, furoRate: 32.0, tenpaiRate: 40.0 }),
    ]);
    expect(res).not.toBeNull();
    expect(res!.axes.map((a) => a.key)).toEqual(['agari', 'defense', 'datan', 'riichi', 'furo', 'tenpai']);
    expect(res!.axes.map((a) => a.mean)).toEqual([22.5, 11.5, 6801, 18.0, 28.0, 45.0]);
  });

  it('守備軸(defense)は放銃率が低いほど高スコアになること', () => {
    const res = calculateStyleRadar([
      makeRow({ name: '堅実', houjuRate: 8.0 }),
      makeRow({ name: '放銃多め', houjuRate: 16.0 }),
    ]);
    expect(res).not.toBeNull();
    const safePlayer = res!.players.find((p) => p.name === '堅実')!;
    const riskyPlayer = res!.players.find((p) => p.name === '放銃多め')!;
    expect(safePlayer.scores[1]).toBeGreaterThan(RADAR_BASELINE);
    expect(riskyPlayer.scores[1]).toBeLessThan(RADAR_BASELINE);
    expect(safePlayer.scores[1]).toBeGreaterThan(riskyPlayer.scores[1]);
  });

  it('極端な外れ値があってもスコアが 18..95 にクリップされること', () => {
    const rows: RoundStatsRow[] = [
      makeRow({ name: '極端高', agariRate: 90.0 }),
      ...Array.from({ length: 15 }, (_, i) => makeRow({ name: `標準${i}`, agariRate: 22.0 })),
    ];
    const res = calculateStyleRadar(rows);
    expect(res).not.toBeNull();
    const outlier = res!.players.find((p) => p.name === '極端高')!;
    expect(outlier.scores[0]).toBe(RADAR_MAX_SCORE);

    const rowsLow: RoundStatsRow[] = [
      makeRow({ name: '極端低', agariRate: 0.0 }),
      ...Array.from({ length: 15 }, (_, i) => makeRow({ name: `標準${i}`, agariRate: 22.0 })),
    ];
    const resLow = calculateStyleRadar(rowsLow);
    const outlierLow = resLow!.players.find((p) => p.name === '極端低')!;
    expect(outlierLow.scores[0]).toBe(RADAR_MIN_SCORE);
  });
});

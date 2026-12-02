/**
 * 6軸レーダーチャートによる雀風プロファイル計算モジュール (styleRadar.ts)
 * 少人数母集団でも軸の意味が変動しない固定6指標を、母集団平均=55・標準偏差ベースで正規化する純粋関数群
 */

import { RoundStatsRow } from './statsCalc';

export type RadarAxisKey = 'agari' | 'defense' | 'datan' | 'riichi' | 'furo' | 'tenpai';

export interface RadarAxisMeta {
  key: RadarAxisKey;
  label: string;
  unit: '%' | '点';
  mean: number;
  inverted: boolean;
}

export interface RadarPlayerProfile {
  name: string;
  kyokuCount: number;
  scores: number[];
  rawValues: number[];
  stats: RoundStatsRow;
}

export interface StyleRadarResult {
  axes: RadarAxisMeta[];
  players: RadarPlayerProfile[];
  baseline: number;
}

export const RADAR_BASELINE = 55;
export const RADAR_MIN_SCORE = 18;
export const RADAR_MAX_SCORE = 95;

interface AxisDef {
  key: RadarAxisKey;
  label: string;
  unit: '%' | '点';
  inverted: boolean;
  extract: (row: RoundStatsRow) => number;
}

const AXIS_DEFS: readonly AxisDef[] = [
  { key: 'agari', label: '和了', unit: '%', inverted: false, extract: (r) => r.agariRate },
  { key: 'defense', label: '守備', unit: '%', inverted: true, extract: (r) => r.houjuRate },
  { key: 'datan', label: '打点', unit: '点', inverted: false, extract: (r) => r.avgAgari },
  { key: 'riichi', label: '立直', unit: '%', inverted: false, extract: (r) => r.riichiRate },
  { key: 'furo', label: '副露', unit: '%', inverted: false, extract: (r) => r.furoRate },
  { key: 'tenpai', label: '聴牌', unit: '%', inverted: false, extract: (r) => r.tenpaiRate },
];

/**
 * 局詳細成績配列から固定6軸レーダーチャート用スコアを算出する
 */
export function calculateStyleRadar(players: RoundStatsRow[]): StyleRadarResult | null {
  const m = players.length;
  if (m === 0) {
    return null;
  }

  const rawByAxis = AXIS_DEFS.map((def) => players.map((p) => def.extract(p)));

  const axisStats = AXIS_DEFS.map((def, idx) => {
    const vals = rawByAxis[idx];
    const mean = vals.reduce((acc, v) => acc + v, 0) / m;
    const variance = vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / m;
    const std = Math.sqrt(variance);

    const roundedMean =
      def.unit === '%' ? Math.round(mean * 10) / 10 : Math.round(mean);

    return {
      meta: {
        key: def.key,
        label: def.label,
        unit: def.unit,
        mean: roundedMean,
        inverted: def.inverted,
      } satisfies RadarAxisMeta,
      rawMean: mean,
      std,
      inverted: def.inverted,
    };
  });

  const playerProfiles: RadarPlayerProfile[] = players.map((row, pIdx) => {
    const rawValues: number[] = [];
    const scores: number[] = [];

    axisStats.forEach((ax, aIdx) => {
      const raw = rawByAxis[aIdx][pIdx];
      rawValues.push(raw);

      if (ax.std < 1e-8) {
        scores.push(RADAR_BASELINE);
        return;
      }

      const z = (raw - ax.rawMean) / ax.std;
      const orientedZ = ax.inverted ? -z : z;
      const scaled = Math.round(RADAR_BASELINE + orientedZ * 18);
      scores.push(Math.max(RADAR_MIN_SCORE, Math.min(RADAR_MAX_SCORE, scaled)));
    });

    return {
      name: row.name,
      kyokuCount: row.kyokuCount,
      scores,
      rawValues,
      stats: row,
    };
  });

  return {
    axes: axisStats.map((s) => s.meta),
    players: playerProfiles,
    baseline: RADAR_BASELINE,
  };
}

import { describe, expect, it } from 'vitest';
import {
  formatJstDate,
  formatJstDateSlash,
  formatJstDateTime,
  formatJstMonthDaySlash,
  formatJstMonthDayTime,
  formatJstShortDateSlash,
  getJstYear,
  parsePlayedAtToJstParts,
} from '@/lib/mahjong/dateFormat';

describe('dateFormat (日本時間 JST / UTC+9 統一)', () => {
  it('年越し境界（UTC 12/31 14:59:59 vs 15:00:00）で JST の年・月・日・時分が正確に切り替わること', () => {
    const beforeNewYearUtc = '2026-12-31T14:59:59+00:00';
    expect(getJstYear(beforeNewYearUtc)).toBe('2026');
    expect(formatJstDate(beforeNewYearUtc)).toBe('2026-12-31');
    expect(formatJstDateTime(beforeNewYearUtc)).toBe('2026-12-31 23:59');

    const afterNewYearUtc = '2026-12-31T15:00:00+00:00';
    expect(getJstYear(afterNewYearUtc)).toBe('2027');
    expect(formatJstDate(afterNewYearUtc)).toBe('2027-01-01');
    expect(formatJstDateTime(afterNewYearUtc)).toBe('2027-01-01 00:00');
    expect(formatJstDateSlash(afterNewYearUtc)).toBe('2027/01/01');
    expect(formatJstShortDateSlash(afterNewYearUtc)).toBe('27/01/01');
    expect(formatJstMonthDaySlash(afterNewYearUtc)).toBe('01/01');
    expect(formatJstMonthDayTime(afterNewYearUtc)).toBe('01-01 00:00');
  });

  it('深夜帯（JST 0:00〜8:59）の UTC 文字列が日付繰り上がりして正しく表示されること', () => {
    const lateNightUtc = '2026-12-16T16:00:00Z';
    expect(formatJstDateTime(lateNightUtc)).toBe('2026-12-17 01:00');
    expect(formatJstMonthDayTime(lateNightUtc)).toBe('12-17 01:00');
    expect(formatJstMonthDaySlash(lateNightUtc)).toBe('12/17');
    expect(formatJstShortDateSlash(lateNightUtc)).toBe('26/12/17');
    expect(formatJstDateSlash(lateNightUtc)).toBe('2026/12/17');
  });

  it('PostgreSQL のスペース区切り＋マイクロ秒＋2桁オフセット形式を JST 変換できること', () => {
    const pgUtc = '2026-12-16 15:30:00.123456+00';
    expect(formatJstDateTime(pgUtc)).toBe('2026-12-17 00:30');
    expect(getJstYear(pgUtc)).toBe('2026');
  });

  it('すでに +09:00 が付与された文字列を二重に +9時間しないこと', () => {
    const jstIso = '2027-01-01T00:30:00+09:00';
    expect(getJstYear(jstIso)).toBe('2027');
    expect(formatJstDateTime(jstIso)).toBe('2027-01-01 00:30');
  });

  it('タイムゾーン表記なしのレガシー形式（日時・日付のみ）をそのまま JST として扱うこと', () => {
    expect(getJstYear('2025-12-31 23:30:00')).toBe('2025');
    expect(formatJstDateTime('2025-12-31 23:30:00')).toBe('2025-12-31 23:30');
    expect(formatJstDate('2025-12-31')).toBe('2025-12-31');
    expect(formatJstDateTime('2025-12-31')).toBe('2025-12-31');
    expect(formatJstMonthDayTime('2025-12-31')).toBe('12-31');
  });

  it('空文字・null・undefined・不正な日付はフォールバックを返すこと', () => {
    expect(parsePlayedAtToJstParts('')).toBeNull();
    expect(parsePlayedAtToJstParts(null)).toBeNull();
    expect(parsePlayedAtToJstParts(undefined)).toBeNull();
    expect(parsePlayedAtToJstParts('invalid-date')).toBeNull();
    expect(parsePlayedAtToJstParts('2026-02-31')).toBeNull();
    expect(parsePlayedAtToJstParts('2026-12-16 25:00:00')).toBeNull();

    expect(getJstYear('invalid-date')).toBe('');
    expect(formatJstDate('invalid-date', '日付不明')).toBe('日付不明');
    expect(formatJstDateSlash(null, '-')).toBe('-');
    expect(formatJstDateTime('')).toBe('');
  });
});

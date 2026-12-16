/**
 * 対局日時の日本時間（JST / UTC+9）変換・フォーマットモジュール
 * OSタイムゾーンや Intl 実装差に依存せず、一貫して JST を返す純粋関数群
 */

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

export interface JstDateParts {
  year: string;
  month: string;
  day: string;
  hour: string | null;
  minute: string | null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * 日時文字列を日本時間（JST）の各要素へパースする。
 * - タイムゾーン表記（Z, +00:00, +00, +09:00 等）がある場合: UTC時刻として解釈し UTC+9 へ変換
 * - タイムゾーン表記がない場合: 既に JST 表記のレガシー形式とみなして要素抽出し妥当性検証
 */
export function parsePlayedAtToJstParts(raw?: string | null): JstDateParts | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(trimmed)) {
    const normalized = trimmed
      .replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T')
      .replace(/([+-]\d{2})$/, '$1:00');
    const ms = Date.parse(normalized);
    if (!Number.isFinite(ms)) return null;

    const jst = new Date(ms + JST_OFFSET_MS);
    return {
      year: String(jst.getUTCFullYear()),
      month: pad2(jst.getUTCMonth() + 1),
      day: pad2(jst.getUTCDate()),
      hour: pad2(jst.getUTCHours()),
      minute: pad2(jst.getUTCMinutes()),
    };
  }

  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/
  );
  if (!match) return null;

  const yearNum = Number(match[1]);
  const monthNum = Number(match[2]);
  const dayNum = Number(match[3]);
  if (!isValidCalendarDate(yearNum, monthNum, dayNum)) return null;

  if (match[4] !== undefined && match[5] !== undefined) {
    const hourNum = Number(match[4]);
    const minNum = Number(match[5]);
    const secNum = match[6] !== undefined ? Number(match[6]) : 0;
    if (hourNum > 23 || minNum > 59 || secNum > 59) return null;
  }

  return {
    year: match[1],
    month: match[2],
    day: match[3],
    hour: match[4] ?? null,
    minute: match[5] ?? null,
  };
}

/** JST の年（YYYY）を返す。不正値時は空文字 */
export function getJstYear(raw?: string | null): string {
  const parts = parsePlayedAtToJstParts(raw);
  return parts ? parts.year : '';
}

/** JST の日付（YYYY-MM-DD）を返す */
export function formatJstDate(raw?: string | null, fallback = ''): string {
  const parts = parsePlayedAtToJstParts(raw);
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : fallback;
}

/** JST の日付（YYYY/MM/DD）を返す */
export function formatJstDateSlash(raw?: string | null, fallback = ''): string {
  const parts = parsePlayedAtToJstParts(raw);
  return parts ? `${parts.year}/${parts.month}/${parts.day}` : fallback;
}

/** JST の短縮日付（YY/MM/DD）を返す */
export function formatJstShortDateSlash(raw?: string | null, fallback = ''): string {
  const parts = parsePlayedAtToJstParts(raw);
  return parts ? `${parts.year.slice(2)}/${parts.month}/${parts.day}` : fallback;
}

/** JST の月日（MM/DD）を返す */
export function formatJstMonthDaySlash(raw?: string | null, fallback = ''): string {
  const parts = parsePlayedAtToJstParts(raw);
  return parts ? `${parts.month}/${parts.day}` : fallback;
}

/** JST の日時（YYYY-MM-DD HH:mm、時刻なし時は YYYY-MM-DD）を返す */
export function formatJstDateTime(raw?: string | null, fallback = ''): string {
  const parts = parsePlayedAtToJstParts(raw);
  if (!parts) return fallback;
  if (parts.hour !== null && parts.minute !== null) {
    return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** JST の月日時（MM-DD HH:mm、時刻なし時は MM-DD）を返す */
export function formatJstMonthDayTime(raw?: string | null, fallback = ''): string {
  const parts = parsePlayedAtToJstParts(raw);
  if (!parts) return fallback;
  if (parts.hour !== null && parts.minute !== null) {
    return `${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
  }
  return `${parts.month}-${parts.day}`;
}

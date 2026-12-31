/**
 * ルール設定およびメンバー・グループ管理の純粋バリデーションモジュール (validation.ts)
 * ReactやDOM非依存の純粋関数群
 */

export const MAX_MEMBER_NAME_LENGTH = 6;
export const MAX_GROUP_NAME_LENGTH = 10;
export const MAX_RULE_NAME_LENGTH = 15;

// 絵文字チェック（Unicode Extended Pictographic）
const EMOJI_REGEX = /\p{Extended_Pictographic}/u;
// 改行・タブ等の制御文字チェック
const CONTROL_CHAR_REGEX = /[\r\n\t\x00-\x1f\x7f]/;

/**
 * 禁止文字（改行・制御文字・絵文字）が含まれているかを検査する純粋関数
 */
export function containsForbiddenChars(text: string): { forbidden: boolean; reason?: string } {
  if (CONTROL_CHAR_REGEX.test(text)) {
    return { forbidden: true, reason: '改行や特殊な制御文字は使用できません' };
  }
  if (EMOJI_REGEX.test(text)) {
    return { forbidden: true, reason: '絵文字は使用できません' };
  }
  return { forbidden: false };
}

export interface RuleInputData {
  name: string;
  initScore: number;
  returnScore: number;
  uma: number[];
  shibariHonba?: number;
  shibariHan?: number;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export interface MemberValidationResult extends ValidationResult {
  trimmedName: string;
}

/**
 * 配給原点・返し点から期待されるオカ込みウマの合計値を算出する純粋関数
 */
export function calcExpectedUmaSum(initScore: number, returnScore: number): number {
  return Math.round((((returnScore - initScore) * 4) / 1000) * 10) / 10;
}

/**
 * 対局ルール設定の入力バリデーション
 */
export function validateRuleInput(data: RuleInputData): ValidationResult {
  const trimmedName = data.name ? data.name.trim() : '';
  if (!trimmedName) {
    return { valid: false, error: 'ルール名を入力してください' };
  }

  const charCheck = containsForbiddenChars(trimmedName);
  if (charCheck.forbidden) {
    return { valid: false, error: charCheck.reason };
  }

  if (trimmedName.length > MAX_RULE_NAME_LENGTH) {
    return { valid: false, error: `ルール名は${MAX_RULE_NAME_LENGTH}文字以内で入力してください` };
  }

  if (
    typeof data.initScore !== 'number' ||
    !Number.isFinite(data.initScore) ||
    typeof data.returnScore !== 'number' ||
    !Number.isFinite(data.returnScore)
  ) {
    return { valid: false, error: '配給原点および返し点は有効な数値である必要があります' };
  }

  if (
    !Number.isInteger(data.initScore) ||
    data.initScore <= 0 ||
    data.initScore % 100 !== 0 ||
    !Number.isInteger(data.returnScore) ||
    data.returnScore <= 0 ||
    data.returnScore % 100 !== 0
  ) {
    return { valid: false, error: '配給原点および返し点は100点単位の正の整数である必要があります' };
  }

  if (data.initScore > data.returnScore) {
    return { valid: false, error: '返し点は配給原点以上である必要があります' };
  }

  if (!Array.isArray(data.uma) || data.uma.length !== 4) {
    return { valid: false, error: 'ウマは4名分の数値を指定してください' };
  }

  if (data.uma.some((val) => typeof val !== 'number' || !Number.isFinite(val))) {
    return { valid: false, error: 'ウマは4名分すべて有効な数値である必要があります' };
  }

  const umaSum = Math.round(data.uma.reduce((sum, val) => sum + val, 0) * 10) / 10;
  const expectedUmaSum = calcExpectedUmaSum(data.initScore, data.returnScore);
  if (Math.abs(umaSum - expectedUmaSum) > 0.0001) {
    const currentStr = `${umaSum > 0 ? '+' : ''}${umaSum}`;
    if (expectedUmaSum === 0) {
      return { valid: false, error: `ウマの合計は0である必要があります（現在: ${currentStr}）` };
    }
    const expectedStr = `${expectedUmaSum > 0 ? '+' : ''}${expectedUmaSum}`;
    return {
      valid: false,
      error: `ウマの合計はオカ分（${expectedStr}）と一致する必要があります（現在: ${currentStr}）`,
    };
  }

  if (data.shibariHonba !== undefined) {
    if (
      typeof data.shibariHonba !== 'number' ||
      !Number.isFinite(data.shibariHonba) ||
      !Number.isInteger(data.shibariHonba) ||
      data.shibariHonba < 0
    ) {
      return { valid: false, error: '縛り発動本場数は0以上の整数で入力してください' };
    }
    if (data.shibariHonba > 0 && data.shibariHan !== undefined) {
      if (
        typeof data.shibariHan !== 'number' ||
        !Number.isFinite(data.shibariHan) ||
        !Number.isInteger(data.shibariHan) ||
        data.shibariHan < 2 ||
        data.shibariHan > 13
      ) {
        return { valid: false, error: '縛り翻数は2〜13の整数で入力してください' };
      }
    }
  }

  return { valid: true };
}

export interface ExistingMemberItem {
  member_id: string;
  member_name: string;
}

/**
 * メンバー新規登録・編集時の入力バリデーション
 */
export function validateMemberInput(
  name: string,
  existingMembers: ExistingMemberItem[] = [],
  currentMemberId?: string
): MemberValidationResult {
  const trimmed = name ? name.trim() : '';
  if (!trimmed) {
    return { valid: false, error: 'メンバー名を入力してください', trimmedName: '' };
  }

  const charCheck = containsForbiddenChars(trimmed);
  if (charCheck.forbidden) {
    return { valid: false, error: charCheck.reason, trimmedName: trimmed };
  }

  if (trimmed.length > MAX_MEMBER_NAME_LENGTH) {
    return {
      valid: false,
      error: `メンバー名は${MAX_MEMBER_NAME_LENGTH}文字以内で入力してください`,
      trimmedName: trimmed,
    };
  }

  const lower = trimmed.toLowerCase();
  const isDuplicate = existingMembers.some(
    (m) => (!currentMemberId || m.member_id !== currentMemberId) && m.member_name.toLowerCase() === lower
  );

  if (isDuplicate) {
    return { valid: false, error: '同名のメンバーが既に登録されています', trimmedName: trimmed };
  }

  return { valid: true, trimmedName: trimmed };
}

export interface ExistingGroupItem {
  group_id: string;
  group_name: string;
}

/**
 * グループ新規登録・編集時の入力バリデーション
 */
export function validateGroupInput(
  name: string,
  existingGroups: ExistingGroupItem[] = [],
  currentGroupId?: string
): MemberValidationResult {
  const trimmed = name ? name.trim() : '';
  if (!trimmed) {
    return { valid: false, error: 'グループ名を入力してください', trimmedName: '' };
  }

  const charCheck = containsForbiddenChars(trimmed);
  if (charCheck.forbidden) {
    return { valid: false, error: charCheck.reason, trimmedName: trimmed };
  }

  if (trimmed.length > MAX_GROUP_NAME_LENGTH) {
    return {
      valid: false,
      error: `グループ名は${MAX_GROUP_NAME_LENGTH}文字以内で入力してください`,
      trimmedName: trimmed,
    };
  }

  const lower = trimmed.toLowerCase();
  const isDuplicate = existingGroups.some(
    (g) => (!currentGroupId || g.group_id !== currentGroupId) && g.group_name.toLowerCase() === lower
  );

  if (isDuplicate) {
    return { valid: false, error: '同名のグループが既に登録されています', trimmedName: trimmed };
  }

  return { valid: true, trimmedName: trimmed };
}

/**
 * グループ作成時の一意な display_id を生成する純粋関数
 * 日本語のみのグループ名や既存スラッグ重複時は UUID 先頭を用いて一意化する
 */
export function generateUniqueGroupDisplayId(
  groupName: string,
  existingDisplayIds: string[],
  uuid: string
): string {
  const base = groupName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  const existing = new Set(existingDisplayIds);

  if (base.length > 0 && !existing.has(base)) {
    return base;
  }

  const compactUuid = uuid.replace(/-/g, '').toLowerCase();
  const shortFallback = `grp_${compactUuid.slice(0, 6)}`;
  if (!existing.has(shortFallback)) {
    return shortFallback;
  }

  return `grp_${compactUuid.slice(0, 12)}`;
}

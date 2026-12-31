/**
 * 麻雀ドメインの基本型定義
 * UIおよびデータベース（Supabase）から完全に独立した純粋な型
 */

/** 対局の基本ルール設定 */
export interface BasicRuleConfig {
  /** 配給原点（初期持ち点、例: 25000） */
  init_score?: number;
  /** 返し点（基準点、例: 30000） */
  return_score?: number;
  /** 順位ウマ（例: [50, 10, -10, -30]） */
  uma?: number[];
  /** 試合長 ('hanchan' | 'tonpu') */
  game_length?: 'hanchan' | 'tonpu';
  /** レート・換算メモ */
  rate_note?: string;
  /** 端数処理 */
  rounding_type?: string;
  [key: string]: unknown;
}

/** 対局の詳細ルール設定 */
export interface DetailRuleConfig {
  /** 本場ごとの加算点（例: 300） */
  honba_pt?: number;
  /** リーチ棒の点数（例: 1000） */
  riichi_pt?: number;
  /** ノーテン罰符の場全体の合計点（例: 3000） */
  noten_bappu_pt?: number;
  /** 満貫の基本点（チョンボ支払計算用、例: 8000） */
  mangan_base_pt?: number;
  /** チョンボ時の精算方式 ('mangan_pay': 満貫払い, 'pt_penalty': 最終ポイント減点, 'agari_hoki': アガリ放棄) */
  chombo_rule?: 'mangan_pay' | 'pt_penalty' | 'agari_hoki';
  /** チョンボ減点時のペナルティpt（例: 20） */
  chombo_pt?: number;
  /** 連荘条件 ('tenpai': テンパイ連荘, 'agari': 和了連荘, 'noten': 常に連荘, 'south_noten': 南場ノーテン連荘（東場は聴牌連荘）) */
  renchan_rule?: 'tenpai' | 'agari' | 'noten' | 'south_noten';
  /** 翻数縛りが発動する本場数（0または未指定でなし、例: 4 = 4本場以上） */
  shibari_honba?: number;
  /** 翻数縛り発動時の最低必要翻数（デフォルト: 2、例: 2 = 2翻縛り, 3 = 3翻縛り） */
  shibari_han?: number;
  /** 飛び終了条件 ('under_zero': 0点未満, 'zero_or_less': 0点以下, 'none': トビなし) */
  tobi_end?: 'under_zero' | 'zero_or_less' | 'none';
  /** 飛び賞ポイント (0: なし, 10, 20, 30 等) デフォルト: 0 */
  tobi_pt?: number;
  /** 複数和了（ダブロン等）時の飛び賞配分 ('atama_hane': 頭ハネ, 'split': 均等配分) デフォルト: 'atama_hane' */
  tobi_multi_winner?: 'atama_hane' | 'split';
  /** ノーテン罰符でトビが発生した場合の扱い ('none': なし, 'split': 聴牌者均等配分, 'atama_hane': 最も近い聴牌者総取り, 'top': トップ総取り) デフォルト: 'none' */
  tobi_noten_rule?: 'none' | 'split' | 'atama_hane' | 'top';
  /** 西入・延長条件 ('under_30000': 30000点未満で延長, 'none' | 'fixed_nan4': 南4局で打ち切り) */
  west_extension?: 'under_30000' | 'none' | 'fixed_nan4';
  /** サドンデス設定（互換用エイリアス） */
  sudden_death?: 'west' | 'none';
  /** 親トップ時のアガリやめ (true / false) */
  agari_yame?: boolean | string;
  /** 親トップ時のテンパイやめ (true / false) */
  tenpai_yame?: boolean | string;
  /** 途中流局時の連荘設定 ('renchan' | 'ryukyoku' | 'none') */
  kyushu?: 'renchan' | 'ryukyoku' | 'none';
  /** ダブロン・トリプルロンの可否 (true: あり, false: なし/頭ハネ) デフォルト: true */
  allow_multi_ron?: boolean;
  /** ダブロンの供託・頭ハネ方式 ('atama_hane' | 'atama_hane_kyotaku' | 'split') */
  dubron?: 'atama_hane' | 'atama_hane_kyotaku' | 'split';
  /** 途中流局（九種九牌、四風連打等）の可否 (true: あり, false: なし/荒廃流局まで続行) デフォルト: true */
  allow_mid_ryukyoku?: boolean;
  /** 喰いタン (true: あり, false: なし) デフォルト: true */
  kuitan?: boolean;
  /** 赤牌・赤ドラ ('なし' | '3枚' | '4枚 (赤5筒2枚)' | 'その他') */
  aka_dora?: string;
  /** 後付け (true: あり, false: なし) デフォルト: true */
  atozuke?: boolean;
  /** 喰い替え ('prohibited': 不可, 'allowed': 可) */
  kuikae?: 'prohibited' | 'allowed';
  /** 切り上げ満貫 (true: あり, false: なし) */
  kiriage_mangan?: boolean;
  /** 一発・裏ドラ・カンドラ (true: あり, false: なし) */
  ippatsu_dora?: boolean;
  /** 流し満貫 (true: あり, false: なし) */
  nagashi_mangan?: boolean;
  /** パオ（役満責任払い） (true: あり, false: なし) */
  pao?: boolean;
  /** 役満複合・数え役満 (true: あり, false: なし) */
  yakuman_multiple?: boolean;
  /** 国士無双暗カンアガリ (true: あり, false: なし) */
  kokushi_ankan_win?: boolean;
  /** フリテンリーチ・同巡見逃しツモ (true: あり, false: なし) */
  furiten_tsumo?: boolean;
  /** ツモ番なしリーチ (true: 可能, false: 不可) */
  tsumoban_none_riichi?: boolean;
  /** 割れ目 (true: 点数2倍, false: なし) */
  wareme?: boolean;
  /** ハウスルール補足メモ（複数行） */
  house_notes?: string;
  [key: string]: unknown;
}

/** ダブロン入力用の和了者情報下書き */
export interface MultiWinnerDraft {
  winner: string;
  han: number;
  fu: number;
  score: number;
  yakuman_names?: string[];
}

/** ルール設定全体 */
export interface RuleConfig {
  rule_name?: string;
  basic?: BasicRuleConfig;
  detail?: DetailRuleConfig;
  // basic設定がルートにフラットに配置されている場合の互換性対応
  init_score?: number;
  return_score?: number;
  uma?: number[];
  game_length?: 'hanchan' | 'tonpu';
  [key: string]: unknown;
}

/** 点数計算結果 */
export interface ScoreResult {
  /** 和了者が受け取る合計点（供託・本場を除く純粋なアガリ点） */
  total: number;
  /** 子ツモ時に親が支払う点数（親ツモ時またはロン時は0） */
  dealerPay: number;
  /** ツモ時に子が支払う点数（親ツモ時は子全員が同額支払い、ロン時は0） */
  nonDealerPay: number;
}

/** 局の結果種別 */
export type WinType =
  | 'ron'
  | 'tsumo'
  | 'ryukyoku'
  | 'chombo'
  | 'multi_ron'
  | 'mid_ryukyoku';

/** ダブロン・トリプルロンの各和了者情報 */
export interface MultiWinDetail {
  winner: string;
  points_data: {
    total: number;
    han?: number | null;
    fu?: number | null;
    yakuman_names?: string[];
  };
}

/** 局の結果レコード */
export interface RoundRecord {
  round_id?: string;
  round_index?: number;
  kyoku_name: string;
  winner: string | null;
  loser: string | null;
  win_type: WinType;
  score: number;
  han?: number | null;
  fu?: number | null;
  riichi: string[];
  furo?: string[];
  tenpai?: string[];
  starting_riichi_sticks?: number;
  honba?: number;
  multi_wins?: MultiWinDetail[];
  ryukyoku_type?: string;
  yakuman_names?: string[];
}

/** 役満候補定義 */
export interface YakumanCandidate {
  name: string;
  mult: number; // 1: 通常役満, 2: ダブル役満
  category?: 'single' | 'double' | 'special';
}

/** 役満マスタ一覧 */
export const YAKUMAN_CANDIDATES: YakumanCandidate[] = [
  { name: '四暗刻', mult: 1, category: 'single' },
  { name: '国士無双', mult: 1, category: 'single' },
  { name: '大三元', mult: 1, category: 'single' },
  { name: '字一色', mult: 1, category: 'single' },
  { name: '緑一色', mult: 1, category: 'single' },
  { name: '清老頭', mult: 1, category: 'single' },
  { name: '九蓮宝燈', mult: 1, category: 'single' },
  { name: '小四喜', mult: 1, category: 'single' },
  { name: '四槓子', mult: 1, category: 'single' },
  { name: '天和', mult: 1, category: 'single' },
  { name: '地和', mult: 1, category: 'single' },
  { name: '四暗刻単騎', mult: 2, category: 'double' },
  { name: '国士無双十三面待ち', mult: 2, category: 'double' },
  { name: '純正九蓮宝燈', mult: 2, category: 'double' },
  { name: '大四喜', mult: 2, category: 'double' },
  { name: '数え役満', mult: 1, category: 'special' },
];

/** 対局状態スナップショット */
export interface GameStateSnapshot {
  players: string[];
  scores: Record<string, number>;
  roundIdx: number;
  honba: number;
  riichiStick: number;
  roundHistory: RoundRecord[];
  riichiDeclared: string[];
  furoDeclared: string[];
}

/** 局内操作の種類（立直宣言・副露宣言） */
export type RoundActionType = 'declare_riichi' | 'declare_furo';

/** 局内の1手操作履歴 */
export interface RoundAction {
  type: RoundActionType;
  player: string;
  timestamp?: number;
}


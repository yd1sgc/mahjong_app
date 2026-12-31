/**
 * ルール詳細説明生成モジュール (ruleDescription.ts)
 * 成績や試合進行には直接影響しないが、どのような取り決めで打っているか
 * （喰いタン、赤牌、途中流局、パオ、チョンボ、ハウスルールメモ等）を
 * カテゴリ別に体系化した日本語説明マップを生成する純粋関数
 */

import { RuleConfig } from '../../types/mahjong';

export interface RuleDescription {
  [category: string]: string[];
}

/**
 * ルール設定オブジェクトからカテゴリ別説明マップを生成
 * @param config 対局またはテンプレートのルール設定
 * @returns カテゴリ名をキーとする説明文リスト
 */
export function generateRuleDescription(config?: RuleConfig | null): RuleDescription {
  const basic = config?.basic || config || {};
  const detail = config?.detail || {};

  const initScore = basic.init_score ?? 25000;
  const returnScore = basic.return_score ?? 30000;
  const uma = Array.isArray(basic.uma) ? basic.uma : [50, 10, -10, -30];
  const umaStr = uma.map((u) => (u > 0 ? `+${u}` : `${u}`)).join(', ');

  // トビ終了条件
  const tobiType = detail.tobi_end ?? 'under_zero';
  const tobiStr =
    tobiType === 'under_zero'
      ? '飛びあり (0点未満)'
      : tobiType === 'zero_or_less'
      ? '飛びあり (0点以下)'
      : 'トビなし';

  // 1. 精算
  const gameLengthStr = basic.game_length === 'tonpu' ? '東風戦' : '半荘戦';
  const seisan: string[] = [
    `形式：${gameLengthStr}`,
    `${initScore.toLocaleString()}点持ち / ${returnScore.toLocaleString()}点返し / ${tobiStr}`,
    `順位点 (ウマ)：[${umaStr}]`,
    `端数処理：${(basic as Record<string, unknown>).rounding_type || '五捨六入'}`,
  ];
  const rateNote = (basic as Record<string, unknown>).rate_note;
  if (typeof rateNote === 'string' && rateNote.trim()) {
    seisan.push(`レート・換算メモ：${rateNote.trim()}`);
  }

  const tobiPt = detail.tobi_pt ?? 0;
  if (tobiPt > 0) {
    const multiStr = detail.tobi_multi_winner === 'split' ? '均等配分' : '頭ハネ';
    const notenMap: Record<string, string> = {
      none: 'なし',
      split: '聴牌者均等配分',
      atama_hane: '最寄り聴牌者総取り',
      top: 'トップ総取り',
    };
    const notenStr = notenMap[detail.tobi_noten_rule || 'none'] || 'なし';
    seisan.push(`飛び賞：${tobiPt}pt (ダブロン時: ${multiStr} / 罰符トビ時: ${notenStr})`);
  } else {
    seisan.push('飛び賞：なし');
  }

  // 2. 基本・アリアリルール
  const kuitanStr = detail.kuitan !== false ? 'あり' : 'なし';
  const atozukeStr = detail.atozuke !== false ? 'あり' : 'なし';
  const akaStr = (detail as Record<string, unknown>).aka_dora || '3枚';
  const kuikaeStr = (detail as Record<string, unknown>).kuikae === 'allowed' ? '可' : '不可';
  const doraStr = detail.ippatsu_dora !== false ? '一発・カンドラ・裏ドラあり' : '一発・カンドラ・裏ドラなし';
  const kiriageStr = detail.kiriage_mangan ? '切り上げ満貫あり' : '切り上げ満貫なし';

  const kihon: string[] = [
    `喰いタン：${kuitanStr} / 後付け：${atozukeStr} / 赤牌：${akaStr}`,
    `喰い替え：${kuikaeStr} / ${doraStr} / ${kiriageStr}`,
    `フリテンリーチ・見逃しツモ：${(detail as Record<string, unknown>).furiten_tsumo !== false ? 'あり' : 'なし'}`,
    `ツモ番なしリーチ：${(detail as Record<string, unknown>).tsumoban_none_riichi ? '可能' : '不可'}`,
  ];

  // 3. 試合の進行・点数設定
  const renchanMap: Record<string, string> = {
    tenpai: '聴牌連荘',
    agari: '和了連荘',
    noten: 'ノーテン連荘',
    south_noten: '南場ノーテン連荘（東場は聴牌連荘）',
  };
  const renchanStr = renchanMap[detail.renchan_rule || 'tenpai'] || '聴牌連荘';

  const westMap: Record<string, string> = {
    under_30000: 'トップ30,000点未満で西入 (サドンデス)',
    none: 'なし (オーラスで必ず終了)',
    fixed_nan4: '南4局固定終了',
  };
  const westStr = westMap[detail.west_extension || 'under_30000'] || '西入あり';

  const agariYameStr = detail.agari_yame !== false && (detail.agari_yame as unknown) !== 'none' ? 'あり' : 'なし';
  const tenpaiYameStr = detail.tenpai_yame !== false ? 'あり' : 'なし';

  const honbaVal = detail.honba_pt ?? 300;
  const notenBappuVal = detail.noten_bappu_pt ?? 3000;
  const riichiVal = detail.riichi_pt ?? 1000;
  const shibariHonba =
    typeof detail.shibari_honba === 'number' && Number.isFinite(detail.shibari_honba)
      ? Math.floor(detail.shibari_honba)
      : 0;
  const shibariHan =
    typeof detail.shibari_han === 'number' && Number.isFinite(detail.shibari_han)
      ? Math.floor(detail.shibari_han)
      : 2;
  const shibariStr =
    shibariHonba > 0 && shibariHan >= 2
      ? `翻数縛り：${shibariHonba}本場以上から${shibariHan}翻縛り`
      : '翻数縛り：なし';

  const shinko: string[] = [
    `親連荘条件：${renchanStr} / 西入延長：${westStr}`,
    `アガリ止め：${agariYameStr} / テンパイ止め：${tenpaiYameStr}`,
    `本場：${honbaVal.toLocaleString()}点 / リーチ棒：${riichiVal.toLocaleString()}点 / ノーテン罰符：場${notenBappuVal.toLocaleString()}点`,
    shibariStr,
  ];

  const midRyuMap: Record<string, string> = {
    renchan: 'あり (連荘)',
    ryukyoku: 'あり (親流れ/流局)',
    none: 'なし (流局とせず続行)',
  };
  const kyushuStr = midRyuMap[detail.kyushu || 'renchan'] || 'あり (連荘)';
  shinko.push(`途中流局 (九種・四風など)：${kyushuStr}`);

  // 4. 特殊ルール・チョンボ
  const dubronMap: Record<string, string> = {
    atama_hane: 'なし (頭ハネ/上家取り)',
    atama_hane_kyotaku: 'あり (供託は頭ハネ)',
    split: 'あり (全分配)',
  };
  const dubronStr = dubronMap[(detail as Record<string, unknown>).dubron as string || 'atama_hane_kyotaku'] || 'あり (供託は頭ハネ)';

  const chomboMap: Record<string, string> = {
    mangan_pay: '満貫払い',
    pt_penalty: `対局後 -${detail.chombo_pt ?? 20}pt 直減算`,
    agari_hoki: 'アガリ放棄のみ',
  };
  const chomboStr = chomboMap[detail.chombo_rule || 'mangan_pay'] || '満貫払い';

  const tokushu: string[] = [
    `ダブロン・トリロン：${dubronStr}`,
    `パオ (責任払い)：${(detail as Record<string, unknown>).pao !== false ? 'あり (ツモ全額/ロン折半)' : 'なし'}`,
    `役満複合・数え役満：${(detail as Record<string, unknown>).yakuman_multiple !== false ? 'あり' : 'なし'}`,
    `国士無双暗カンアガリ：${(detail as Record<string, unknown>).kokushi_ankan_win !== false ? 'あり' : 'なし'}`,
    `チョンボ扱い：${chomboStr}（当該局の立直棒は返還）`,
  ];
  if (detail.nagashi_mangan) {
    tokushu.push('流し満貫：あり');
  }
  if (detail.wareme) {
    tokushu.push('割れ目：あり (得失点2倍)');
  }

  const res: RuleDescription = {
    精算: seisan,
    '基本・アリアリルール': kihon,
    '試合の進行・点数': shinko,
    '特殊ルール・チョンボ': tokushu,
  };

  const houseNotes = (detail as Record<string, unknown>).house_notes;
  if (typeof houseNotes === 'string' && houseNotes.trim()) {
    res['ハウスルール補足メモ'] = houseNotes
      .trim()
      .split('\n')
      .map((l: string) => l.trim())
      .filter((l: string) => l.length > 0);
  }

  return res;
}

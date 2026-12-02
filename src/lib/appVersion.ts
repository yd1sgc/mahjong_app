/**
 * アプリケーションバージョン・更新履歴定義 (appVersion.ts)
 * /manage/system 画面のバージョン・更新履歴表示用静的データ
 */

export const APP_VERSION = 'v1.1.0';

export interface ReleaseNote {
  version: string;
  date: string;
  summary: string;
  changes: string[];
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: 'v1.1.0',
    date: '2026-12-02',
    summary: 'UI刷新・6軸レーダー導入・対局履歴ページ分割',
    changes: [
      '成績・ホーム・集計・管理画面を公式スタッツ調デザインへ統一（対局中画面は維持）',
      '主成分分析を少人数でも軸がぶれない固定6軸レーダーチャートへ置換',
      '対局履歴を20件ごとのページ切替に対応（1ページ目で最新20試合を表示）',
      'データ・システム管理画面にバージョンおよび更新履歴セクションを追加',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-04-01',
    summary: '初回クラウド版リリース',
    changes: [
      'リアルタイム対局スコア管理と4桁PIN記録係引き継ぎを実装',
      '成績集計・実力推定・相性マトリクス・役満記録を実装',
      'ルール・グループ・メンバー管理および合計集計を実装',
    ],
  },
];

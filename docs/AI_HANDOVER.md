# AI Handover & Project Summary (mahjong_app)

本ドキュメントは、新規セッション開始時にAIエージェントがシステムの前提・アーキテクチャ・直近タスクを即座に把握するための集約書です。
※過去の詳細な改修履歴（Phase 1〜5-I）は `docs/CHANGELOG.md` に保管されています（必要時のみ参照）。

---

## 1. 過去アプリ（mahjong_personal）からの引き継ぎ重要原則

本プロジェクトは、先行稼働していたPCローカル環境（Python / Streamlit + SQLite: `local_mahjong_v2_new.db`）の資産を継承し、複数端末リアルタイム共有可能なWebアプリ（Next.js + Supabase on Cloudflare Workers）として構築されたハイブリッドシステムです。以下の正本仕様を厳格に維持してください。

1. **データと計算ロジックの正本準拠:**
   - 過去27対局（300局・参加者108名）のデータはクラウドSupabaseに完全一致移行済み。
   - 成績集計ロジックは元アプリの正本SQL仕様（`database2.py`）に厳密準拠すること。
     - 供託収支: `round_seats.kyotaku_point` を直接集計。
     - 平均打点・放銃点: 本場や供託を含まない手役素点 `base_point` で集計。
     - 流局ノーテン罰符: 場3,000点配分（1人聴牌+3000/-1000、2人聴牌+1500/-1500、3人聴牌+1000/-3000）。
2. **純粋ドメイン層の分離（3層クリーンアーキテクチャ）:**
   - 麻雀の点数計算、ウマオカ、連荘・飛び・サドンデス判定は `src/lib/mahjong/` 配下に副作用のない純粋TypeScript関数として実装すること。
   - 対局進行系UIコンポーネント内に計算コードやAPI通信を直接書かないこと（管理CRUD・一部モーダルはKISS原則に基づき素朴な実装を許容）。
3. **UI/UX原則（mahjong_personal準拠）:**
   - 対局画面（`/game`）は4名縦並びスコアボード、標準画面で1画面収まり・低身長端末ではスクロール到達を保証。
   - 文章・画面内での絵文字は完全排除。
   - 太字・高コントラスト・PC中央配置（`max-w-xl` / 対局画面PCは2カラム）を維持。

---

## 2. Directory Structure Map

- `src/`: アプリケーションソースコード
  - `src/app/`: Next.js App Router 画面ルーティング（`/`, `/game`, `/stats`, `/aggregate`, `/manage/*`, `error.tsx`）
  - `src/components/`: UIプレゼンテーションコンポーネント（対局進行、各種モーダル、成績グラフ・表等）
  - `src/hooks/`: 状態管理・Supabase通信カスタムフック（`useGame`［統合ファサード］, `useGameDraft`, `useGameData`, `useGameActions`, `useHome`, `useStatsData`, `useAggregateData`, `useWakeLock`）
  - `src/lib/`: 共通ユーティリティ
    - `src/lib/mahjong/`: 麻雀計算・純粋ドメイン層（`calc.ts`, `rules.ts`, `roundMapper.ts`, `gamePayloads.ts`, `statsCalc.ts`, `pcaCalc.ts`, `presets.ts`, `simpleGame.ts`, `ruleDescription.ts`, `validation.ts`, `skillEstimation.ts`）
    - `src/lib/adminAuth.ts`: 管理PIN認証
    - `src/lib/supabase.ts`: Supabaseクライアント初期化
    - `src/lib/supabasePagination.ts`: PostgREST 1,000行上限突破共通ヘルパ（`fetchAllRows`）
  - `src/types/`: TypeScript型定義（`mahjong.ts`, `database.ts`）
- `public/`: 静的配信アセット（PWAアプリアイコン `icon.png`, `apple-icon.png`, セキュリティヘッダ `_headers`）
- `tests/`: Vitest 自動単体テスト群（全21ファイル・252件 PASS）
- `scripts/`: 保守・運用・DBセットアップスクリプト（`setup_supabase_v2.sql`［テーブル/インデックス/RLS正本］, `update_transactions_rpc.sql`［全RPC正本］, `backup_supabase_data.mjs`［全11テーブル取得］等）
- `docs/`: システム設計・引継・仕様書
  - `docs/AI_HANDOVER.md`: 本引継書（セッション開始時に参照）
  - `docs/CHANGELOG.md`: 過去の全改修履歴アーカイブ（必要時のみ参照）
  - `docs/DETAILED_DESIGN.md`: システム詳細設計書
  - `docs/SPECIFICATION.md`: システム基本仕様書

---

## 3. Current System Status

- **Webフロントエンド:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4（`@theme inline` に `neutral-750` / `neutral-850` 定義済み）, Lucide React
- **ビルド・配信:** `next.config.ts` で `output: "export"`。Cloudflare Workers Static Assets（`wrangler.jsonc`）仕様。通常の本番反映は `main` への `git push` に連動した Cloudflare Workers Builds 自動デプロイ（`npm run build` → `npx wrangler deploy`）。手動デプロイ時も同様に `./out` を配信する。また、`src/app/layout.tsx` に本番限定で Cloudflare Web Analytics ビーコンを組み込み済み。
  - ローカルビルド注意（Windows + Node v24 + Next.js 16 Turbopack）: 既存 `.next` が残っていると PostCSS 子プロセス接続でパニックし、サンドボックス（ネット遮断）内では `next/font/google` 取得で失敗するため、`Remove-Item -Path ".next" -Recurse -Force` 実行直後にネット接続あり（通常権限）で `npm run build` を行うこと。
- **本番環境URL:** `https://mahjong-app.yd1sgc.workers.dev`
- **DB / BaaS:** Supabase（PostgreSQL, Realtime, ネイティブトランザクションRPC 6種［`create_game_transaction`, `commit_round_transaction`, `settle_game_transaction`, `abort_game_transaction`, `update_round_recalculate_transaction`, `undo_round_transaction`］）
  - スキーマ正本は `scripts/setup_supabase_v2.sql`、RPC正本は `scripts/update_transactions_rpc.sql` に一本化済み。
  - クローズド運用および元アプリ（`mahjong_personal`）REST同期維持のため、ログインなし＋4桁PIN記録係引き継ぎ方式を採用。
- **CI / 運用自動化:** GitHub Actions
  - `.github/workflows/ci.yml`: Node 24 環境で `main` への push / PR 時に `npx next typegen`・`npx tsc --noEmit`・`npm run lint`・`npm test`・`npm run build` を自動検証。
  - `.github/workflows/supabase_keepalive.yml`: スリープ防止 cron 稼働中。
- **品質・堅牢性（直近整備済み事項）:**
  - Vitest 全21ファイル・252件 PASS、ESLint エラー 0件、TypeScript 型エラー 0件、本番コード `as any` 0件。
  - `gamePayloads.ts` 抽出による局確定/局修正ペイロード重複解消、`isRecorder` 判定統一、`parseRuleConfig` / `parseRoundsWithSeats` 安全パーサ置換済み。
  - 対局系書き込みアクションの共通排他ロック（`useGameActions` `isBusyRef`）、Realtime 切断/オンライン復帰再同期、ホーム/集計/システム管理/対局画面のエラー表示・再試行導線・共通 `error.tsx` 配備済み。
  - `fetchAllRows` 全主要テーブル適用＋決定的 `.order()` 指定、成績/合計集計の `Map` グルーピング（O(N+M)）および `useMemo` 最適化済み。
  - 局履歴復元（`roundMapper.ts` による副露・翻・符・役満維持）、`agari_yame === 'none'` 判定、チョンボ `pt_penalty` 精算、日本語グループ `display_id` 重複回避修正済み。
  - バリデーション上限: メンバー名 6文字・グループ名 10文字・ルール名 15文字（絵文字・制御文字禁止）。
  - 管理保護: 既存データ変更時は管理PINによる保護（PIN値は `src/lib/adminAuth.ts` 参照）。
  - 元アプリ（`mahjong_personal`）との HTTPS REST 同期および送信前ゼロサム/座席恒等式検算は稼働維持（履歴詳細は `docs/CHANGELOG.md`）。
- **登録ルール構成（短縮名称・全6件）:**
  - 公式: Mリーグ、最高位戦、連盟公式、一般アリアリ
  - カスタム: 親族麻雀、麻雀部

---

## 4. TODO (Next Actions)

- [ ] **実戦対局テスト**
  - [ ] 端末（スマホ等）による実際の対局記録・流局入力・局修正・精算・成績閲覧の通し確認



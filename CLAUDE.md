# 店舗向けレジ締め支援Webアプリ (regi-close-pwa)
## Claude Code 開発・保守引き継ぎガイド (CLAUDE.md)

本ドキュメントは、本リポジトリで作業を行う AI エージェント（Claude Code 等）および開発者が、設計思想・システム構成・運用ルール・直近の開発履歴を即座に把握し、安全かつ一貫した保守・機能追加を行うためのガイドラインです。

---

## 1. プロジェクト概要

- **目的**: 実店舗のアルバイト・店舗スタッフが、毎日のレジ締め（現金実査、釣銭準備金4万円枠、小口金突合、CAT機クレジット/電子マネーとスマレジ売上の突合、出納帳記録、過不足計算）を迅速・正確に行うための Progressive Web App (PWA) / Single Page Application (SPA)。
- **本番URL**: `https://<prod-worker>.workers.dev/?key=<SECRET_KEY>`（公開版では伏せています）
- **検証URL (DEV)**: `https://<dev-worker>.workers.dev/?key=<SECRET_KEY>`（公開版では伏せています）
- **GitHub リポジトリ**: `https://github.com/youzi517/regi-close-pwa.git`（公開用リポジトリ）
- **最新バージョン**: `v2.9.5` (2026年12月現在)
- **アクセス認証**: URL パラメータ `?key=demo`（実運用時は店舗固有の合言葉を設定） または LocalStorage に保存された合言葉キー

---

## 2. 技術スタックとアーキテクチャ

### 2.1 アーキテクチャ構成
```
[Client (Mobile / Tablet / PC)]
       |  (PWA / Service Worker: sw.js)
       v
[Cloudflare Workers / Static Assets] (worker.js / wrangler.json)
       |
       +---> [Cloudflare KV: MENU_KV] (メニュー同期マスタ)
       +---> [Static Assets: index.html, sortable.min.js, manifest.json, assets]
```

### 2.2 使用技術
- **フロントエンド**: HTML5, CSS3, Vanilla JavaScript (フレームワーク非依存のSPA。`index.html` に集約)
- **ライブラリ**: `SortableJS` (`sortable.min.js` - メニュー項目のドラッグ並び替え)
- **バックエンド / ホスティング**: Cloudflare Workers (`worker.js`), Cloudflare KV (`MENU_KV` バインディング), Cloudflare Static Assets
- **オフライン対応**: Service Worker (`sw.js`), Web App Manifest (`manifest.json`)
- **CI/CD**: Cloudflare Workers GitHub Integration（ブランチプッシュによる自動ビルド＆デプロイ）

---

## 3. ファイル構造と各ファイルの責務

| ファイル / ディレクトリ | 役割・責務 |
| :--- | :--- |
| `index.html` | アプリケーションの本体（UI構造、スタイル、状態管理、計算ロジック、LocalStorage処理、モーダルすべてを内包） |
| `worker.js` | Cloudflare Workers スクリプト。静的アセット配信および `/api/menus`（GET/POST）によるメニューのKVクラウド同期を担当 |
| `wrangler.json` | Cloudflare Workers 設定ファイル。環境に応じたワーカー名（`regi-close-pwa` / `regi-close-pwa-dev`）やKVバインディングを定義 |
| `sw.js` | PWA用 Service Worker。オフラインキャッシュ管理。バージョン更新時はキャッシュ名のインクリメントが必須 |
| `manifest.json` | PWA マニフェスト設定（アプリアイコン、テーマカラー、起動URLなど） |
| `sortable.min.js` | メニュー編集タブでの並び替え用スタンドアロンライブラリ |
| `_headers` | Cloudflare の HTTP キャッシュ制御設定 |

---

## 4. Git ブランチ戦略とリリースフロー

### 4.1 ブランチの定義
- **`develop` ブランチ**:
  - 開発および動作検証用のブランチ。
  - `wrangler.json` の `"name": "regi-close-pwa-dev"` に設定してプッシュすることで、検証環境（`https://<dev-worker>.workers.dev/?key=<SECRET_KEY>`）へ自動デプロイされる。
  - **新機能やバグ修正は必ず `develop` ブランチで行う。**
- **`main` ブランチ**:
  - 本番稼働用ブランチ。
  - `wrangler.json` の `"name": "regi-close-pwa"` に設定してマージ・プッシュすることで、本番環境（`https://<prod-worker>.workers.dev/?key=<SECRET_KEY>`）へ自動デプロイされる。
  - **ユーザーの動作確認とリリース合意を得た後にのみ、`develop` からマージしてプッシュする。**

### 4.2 標準作業フロー
1. 作業開始前にブランチ確認:
   ```bash
   git checkout develop
   git pull origin develop
   ```
2. コードの修正・単体テスト（Node.js / Python 構文・ロジックチェック）
3. バージョン番号の更新（後述のチェックリスト参照）
4. `develop` へのコミットとプッシュ:
   ```bash
   git add index.html sw.js wrangler.json
   git commit -m "feat/fix(dev): 変更内容の説明 (v2.x.x-dev)"
   git push origin develop
   ```
5. 検証環境での動作確認後、ユーザーへ報告。
6. 本番リリースの承認を得たら `main` へマージ:
   ```bash
   git checkout main
   git merge develop
   # 必要に応じて wrangler.json の name を "regi-close-pwa" に確認
   git push origin main
   git checkout develop  # 作業後は必ず develop に戻しておく
   ```

---

## 5. 重要設計・ビジネスロジック仕様

### 5.1 営業日判定ルール（午前5:00区切り）
- 店舗の営業・締め作業は深夜に及ぶことがあるため、**毎朝午前5:00** を日付の境界線としています。
  - 例: 11月10日 25:00 (11月11日 1:00) は「11月10日営業分」として扱われます。
  - 関数: `getBusinessDateInfo()` が `{ key: 'YYYY-MM-DD', display: 'YYYY年M月D日' }` を返します。

### 5.2 日替わり自動引き継ぎ・リセットロジック (`checkDailyReset`)
- 翌朝5:00を過ぎてアプリを開いた際、以下の判定を行います：
  1. **前日に使用痕跡（営業）があった場合**:
     - 【4万円枠】の金種内訳を自動引き継ぎ
     - 【小口金】の実査枚数内訳を自動引き継ぎ
     - 【出納帳】の現在金額を自動引き継ぎ
     - 【売上枠（金種実査）】や【売上・キャッシュレス金額】は当日の入力用にクリア
  2. **前日に使用痕跡がない場合（定休日や数日放置）**:
     - 4万円枠、小口金、出納帳も含めてすべて自動リセット

### 5.3 キャッシュレス・売上入力フロー
- **2つの入力モード**:
  - `receipt`（**🧾 レシート順** / デフォルト）:
    - CAT機の中間計・日計レシート（クレジット $\rightarrow$ 銀聯 $\rightarrow$ QUICPay $\rightarrow$ 交通系IC $\rightarrow$ iD）
    - $\rightarrow$ スマレジ精算レシート（現金売上 $\rightarrow$ クレジット $\rightarrow$ 電子マネー合計 $\rightarrow$ 商品券売上）
    - テンキーの「確定」や「次へ」を押すことで上記順序に沿って自動で次の入力欄へ移動します。
  - `comparison`（**⚖️ 項目別照合順**）:
    - クレジット（CAT vs スマレジ）、電子マネー（CAT内訳 vs スマレジ合計）のように照合しやすい並び。
  - 「⚙️ その他」タブの切り替えボタンからいつでも変更可能。
- **未入力項目の扱い**:
  - 銀聯、QUICPay、交通系、iD、商品券は未入力（空欄）でも 0 円として扱われ、エラーや警告は出ません。スマレジの合計と合致していれば突合OKと判定されます。

### 5.4 ストレージ設計（データ分離と永続化）
LocalStorage（`safeStorage`）を使用しており、データの性質に応じてキーを厳格に分離しています：
- **日次トランザクション（リセット対象）**:
  - `regi_counts`: 金種カウンターの枚数データ
  - `regi_cashless`: キャッシュレス・売上入力金額
  - `regi_koguchi_book`: 出納帳の記載金額
- **プリファレンス / マスタ（リセット対象外・永続保持）**:
  - `regi_cashless_input_mode`: キャッシュレス並び順（`'receipt'` / `'comparison'`）
  - `regi_menu_order_mode`: メニュー表示モード（`'popular'` / `'category'`）
  - `regi_menus`, `regi_menus_popular`, `regi_menus_category`: メニューマスタ
  - `regi_secret_auth`: アクセスキー（デモ版は `demo`）
  - `regi_history`: レジ締め履歴ログ
  - `regi_last_biz_date`: 最終営業日キー

---

## 6. バージョンアップ時の更新チェックリスト

新しいバージョンをリリースする際は、以下の箇所を必ずセットで更新してください：

1. `index.html`:
   - `const appVersion = 'v2.x.x';`（JS内変数）
   - `<span class="badge ...">v2.x.x</span>`（ヘッダー等の表示箇所）
   - `<b id="footerVersionText">v2.x.x</b>`（フッター表示箇所）
2. `sw.js`:
   - `const CACHE_NAME = 'regi-close-pwa-cache-v2xx';`（キャッシュ名）
   - キャッシュ対象ファイルリストに漏れがないか確認
3. `wrangler.json`:
   - `develop` ブランチ: `"name": "regi-close-pwa-dev"`
   - `main` ブランチ: `"name": "regi-close-pwa"`

---

## 7. 開発環境の留意事項 (Windows / PowerShell)

- **Python コマンド実行時のエンコーディング**:
  - Windows の PowerShell 環境では、標準出力が `cp932` (Shift_JIS) になるため、絵文字を含む文字列を `print()` すると `UnicodeEncodeError` が発生します。
  - Python でスクリプトを実行する際は、先頭に必ず以下を記述してください：
    ```python
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    ```
- **インラインコマンドのエスケープ**:
  - PowerShell では `python -c "..."` の引数エスケープが崩れやすいため、複雑な処理や検証は `scratch/*.py` ファイルを作成して実行することを推奨します。

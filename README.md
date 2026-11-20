# レジ締め支援PWA (`regi-close-pwa`)

アルバイト先の実店舗で毎日行われる閉店後のレジ締め作業（現金実査・売上突合・入金額および翌日釣銭の算出・小口金管理）を、スタッフが自身のスマートフォンから迅速かつ正確に完了できるように作成した **Progressive Web App (PWA)** です。

> **公開リポジトリ・デモサイトについて**  
> 本リポジトリは、実運用中のプライベートリポジトリから店舗固有情報（店舗名・ロゴ画像・実メニュー名・アクセス用合言葉・GoogleフォームURL・Cloudflare KV ID等）を除去・匿名化した公開用ポートフォリオ版です。  
> - **ライブデモ（GitHub Pages）**: https://youzi517.github.io/regi-close-pwa/?key=demo  
>   ※ 合言葉入力画面が出た場合は `demo` と入力してください（静的ホスティングのため、Cloudflare KV によるメニュー全体同期のみローカル動作となります）。

---

## 主な機能

- **金種実査カウンター & 過不足の即時算出**
  - 専用テンキーで紙幣・硬貨の枚数を入力すると、合計金額とスマレジ現金売上との過不足をリアルタイムに算出します。
- **キャッシュレス・売上突合（2モード切替）**
  - CAT端末（クレジット・銀聯・QUICPay・交通系IC・iD）とスマレジ精算レシートの金額を突き合わせます。
  - 現場のレシートの並び順どおりに入力できる「レシート順」と、決済手段ごとに比較できる「項目別照合順」を切り替え可能です。
- **翌日釣銭（ドロワー6万円＋予備4万円）と入金額の自動計算**
  - 「100円・50円の棒金（50枚束）を崩さない」「移し替え回数を減らす」など店舗独自の運用ルールをアルゴリズムに組み込み、誰が締めても同じ適正内訳・入金額を算出します。
- **小口金・出納帳の突合と両替ガイド**
  - 出納帳との差額検知や、不足金種に応じた両替手順の案内を表示します。
- **打ち間違い逆算アシスト**
  - 過不足が発生した際、登録メニューの価格表から「どの商品の打ち間違い・押し忘れか」の候補を逆算表示します。
- **営業日判定（朝5:00区切り）と自動引き継ぎ**
  - 深夜帯の締め作業を考慮して午前5:00を日付境界とし、前日営業があれば釣銭・小口金を自動引き継ぎ、未営業時はリセットします。
- **オフライン動作 & メニューのクラウド同期**
  - Service Worker（Network-First戦略）と LocalStorage により電波が弱い環境でも動作します。
  - メニューマスタは Cloudflare KV に保存し、全スタッフの端末へ同期します。

---

## 技術スタック

| 区分 | 使用技術 |
| :--- | :--- |
| フロントエンド | HTML5 / CSS3 / Vanilla JavaScript（フレームワーク非依存 SPA）、SortableJS |
| PWA / オフライン | Service Worker (`sw.js`)、Web App Manifest (`manifest.json`)、LocalStorage |
| サーバー / ホスティング | Cloudflare Workers (`worker.js`)、Cloudflare Static Assets |
| データベース | Cloudflare KV（メニューマスタ同期） |
| 開発・運用 | Git / GitHub（`develop` / `main` の2ブランチ運用・自動デプロイ）、生成AI（Claude Code 等） |

### アーキテクチャ概要

```text
[Client (Smartphone / Tablet / PC)]
        │  PWA / Service Worker (sw.js)
        ▼
[Cloudflare Workers] (worker.js / wrangler.json)
        ├──► [Cloudflare KV: MENU_KV]  (GET / POST /api/menus)
        └──► [Static Assets]           (index.html, manifest.json, sortable.min.js)
```

---

## 工夫した点・技術選定理由

1. **導入ハードルを下げる PWA 設計**  
   スタッフがアプリストアからインストールする手間を省き、スマホブラウザからホーム画面に追加するだけでネイティブアプリに近い操作感（専用テンキー・オフライン動作）を実現しました。
2. **エッジ構成による無料・低保守運用**  
   Cloudflare Workers の無料枠と GitHub 連携自動デプロイを活用し、サーバー管理コストをゼロに抑えました。全員で共有すべきデータはメニューマスタのみであるため、軽量な Cloudflare KV を採用しています。
3. **検証環境と本番環境の分離運用**  
   現場で毎日使われるアプリのため、`develop`（検証環境）と `main`（本番環境）の2ブランチに分け、動作確認後に本番リリースするフローを整備しました。AIエージェントと協働開発するための仕様・運用ルールを [`CLAUDE.md`](./CLAUDE.md) にまとめています。

---

## ローカルでの動作確認

静的HTML単体でもフロントエンドの主要機能（金種計算・突合・履歴・デモ用メニュー）を確認できます。

```bash
# 簡易HTTPサーバーで起動（例: Python）
python -m http.server 8000
```

ブラウザで `http://localhost:8000/?key=demo` を開いてください。

Cloudflare Workers + KV を含めてローカル検証する場合は、`wrangler.json` の `YOUR_KV_NAMESPACE_ID` を自身のKV IDに置き換えたうえで `npx wrangler dev` を実行します。

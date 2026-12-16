# Slide Citation（Chrome 拡張）

論文ページを開いてアイコンを押すと、スライド用の短い引用（タイトルなし）を作ってコピーします。

```
Taisei Naobayashi et al. Nat Methods 2015, 12, 523–526.
```

## インストール

1. Chrome で `chrome://extensions` を開く
2. 右上の「デベロッパー モード」をオン
3. 「パッケージ化されていない拡張機能を読み込む」→ このフォルダ（`slide-citation-extension`）を選択
4. ツールバーのパズルアイコンから Slide Citation をピン留め

## 使い方

- **アイコンをクリック**（または **Alt+Shift+C**）: アイコンの下にポップアップを開く
- **アイコンをダブルクリック**（または **Alt+Shift+X**）: そのままコピー。ページ右上に「コピーしました」と出ます。形式（書式付き / テキスト）は設定の「ダブルクリック・自動コピーの形式」で選べます
  - 仕組み: 1回目のクリックで開いたポップアップが 2 回目のクリックで 0.6 秒以内に閉じられたら、ダブルクリックとみなしてコピーします
- **書式付きでコピー**: 雑誌名の斜体・巻の太字などを保ったまま PowerPoint / Keynote / Google スライドに貼れます
- **プレビューをダブルクリック**しても書式付きでコピーできます
- **テキストでコピー**: プレーンテキスト
- 「内容を修正」で著者・雑誌名・巻・ページを手直しできます。略称を使う設定のとき、雑誌名の修正は雑誌ごとに記憶され、次回から自動で使われます
- ページから読み取れないとき（PDF ビューアなど）は DOI か URL を入れて「取得」

## 情報の取り方

1. ページの `<meta name="citation_*">`（Google Scholar 用タグ）、Dublin Core、PRISM を読む。ACS / Nature / Elsevier / Wiley / Springer / PubMed / bioRxiv / arXiv などはほぼこれで取れます
2. DOI があれば Crossref API で不足を補います（著者名の分割、雑誌略称、ページ）。送信するのは DOI だけです。設定でオフにできます

## スタイル

| スタイル | 例 |
|---|---|
| ACS風 | Smith et al. *J. Am. Chem. Soc.* **2024**, *146*, 1234. |
| Nature風 | Smith et al. *Nature* **600**, 123 (2024). |
| Cell風 | Smith et al. (2024). *Cell* *184*, 123. |
| 短縮 | Smith et al., *Nature* (2024) |
| 短縮+DOI | Smith et al., *Nature* (2024) doi:10.… |
| カスタム | 設定画面でテンプレートを自由に書けます |

カスタムテンプレートの書き方: `{author}` `{journal}` `{year}` `{volume}` `{issue}` `{pages}` `{first_page}` `{doi}` などを差し込み、`*斜体*`、`**太字**`、`[, {volume}]` のように `[ ]` で囲むと値が空のときその部分ごと省略されます。

著者名の形式（Taisei Naobayashi / Naobayashi, Taisei / Naobayashi / Naobayashi, T. / Naobayashi T / T. Naobayashi。ポップアップでも切り替え可）、何名から et al. にするか、et al. の斜体、略称の有無、ページ範囲か最初のページのみか、書式付きコピーのフォント、開いたら自動コピー、は設定画面で変えられます。

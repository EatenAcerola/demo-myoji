# 苗字ガチャ

引くと日本に実在する苗字がカードで出てくるブラウザガチャ。人数が少ない苗字ほどレア。
仕様は [SPEC.md](SPEC.md)。

## 開発

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 抽選シミュレーション・検索・記録のテスト
npm run build    # dist/ に出力
```

## データの作り直し

```bash
npm run data     # = python3 scripts/build_data.py
```

- 元データ（japanese-personal-name-dataset の `last_name_org.csv` と JMnedict）をダウンロードして `scripts/.cache/` に置き、`public/data/common.json` と `public/data/rare.json` を書き出します。件数とサイズはログに出ます。
- 除外したい表記は `data/blocklist.txt` に1行1つ。
- 旧字体・異体字の対応表は `data/variants.json`（検索と重複除外の両方で使用）。
- 人数データを差し替えるときは `COMMON_CSV=path/to/new.csv npm run data`（形式は「漢字,推定人数,ひらがな,ローマ字」）。

確率・フォームURLなどの調整値は `src/config.ts` にまとめています。
`REQUEST_FORM_URL` と `TAKEDOWN_FORM_URL` は仮の値なので、公開前に差し替えてください。

## 初回表示で読み込むデータ量

| ファイル | 件数 | 生 | gzip | 読み込むタイミング |
|---|---|---|---|---|
| JS + CSS + HTML | - | 約71KB | 約25KB | 初回 |
| `data/common.json` | 1,998 | 約135KB | 約32KB | 初回 |
| `data/rare.json`（LR） | 91,821 | 約3.7MB | 約730KB | 初回表示のあと裏で読み込み（LR を引くとき・検索時は読み終わるのを待つ） |

初回表示に必要なのは gzip で約60KB。rare.json は gzip 後 2MB 未満ですが、スマホでの初回表示を軽くするため遅延読み込みにしています。

## 公開（GitHub Pages）

`main` に push すると `.github/workflows/deploy.yml` がテスト → ビルド → `actions/deploy-pages` で公開します。
リポジトリの Settings → Pages → Source を「GitHub Actions」にしてください。
`base`（`/<リポジトリ名>/`）と OGP 画像の絶対URLは、Actions が `actions/configure-pages` の出力から自動で設定します。

## いまの仕様（v1 から絞ったところ）

- トップはガチャだけ（排出率の帯・ガチャの箱・流れるレアカード・1回／10連ボタン）。図鑑はヘッダーの「図鑑」から。
- ポイント・指名・記録ページは削除。引き継ぎとリセットは図鑑の一番下に畳んであります。
- X 共有ボタンはデモ。押すと投稿内容のプレビューが出るだけで、X には飛びません（本番化するときは `src/share.ts` の `xIntentUrl()` を使う）。
- 画像保存ボタンは削除。

## 演出について

- 札の色（ヒント）は本来のレア度か、それより低い色から始まって「昇格」します。実際より高いレア度を示すことはありません。
- 10連の「SSR以上」予告は、SSR以上が入っているときだけ出ます（出ないこともある）。
- 効果音は WebAudio で合成しています（音声ファイルなし）。ヘッダーのスピーカーでオフにできます。

## クレジット

- 苗字の推定人数：[名字由来net](https://myoji-yurai.net/) のデータをもとにした [japanese-personal-name-dataset](https://github.com/shuheilocale/japanese-personal-name-dataset)（MIT License）
- LR の苗字：[JMnedict](https://www.edrdg.org/enamdict/enamdict_doc.html)（Electronic Dictionary Research and Development Group、[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。`public/data/rare.json` はこれを加工したものなので CC BY-SA 4.0 です
- `scripts/make_ogp.py` は仮の OGP 画像を作るスクリプトです（macOS のヒラギノ明朝を使用）。

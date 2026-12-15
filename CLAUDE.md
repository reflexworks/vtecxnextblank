# CLAUDE.md — vtecxnextblank

Claude Code が自動的に読み込むオーケストレーターです。
このプロジェクトで実装を行う前に、以下のドキュメントを参照してください。

---

## プロジェクト概要

vte.cx BaaS を使った Next.js アプリケーションのスタータープロジェクト。
ユーザー認証（サインアップ・ログイン・パスワードリセット）が組み込まれており、アプリ固有の機能実装にすぐ取りかかれます。

| 項目                 | 内容                                     |
| -------------------- | ---------------------------------------- |
| バックエンド         | vte.cx（BaaS）                           |
| フロントエンド       | Next.js + TypeScript + MUI               |
| SDK                  | `@vtecx/vtecxnext`（サーバーサイド API） |
| パッケージマネージャ | pnpm                                     |

---

## 参照ドキュメント

### プロジェクト固有

- @CONTEXT.md — 絶対に守る制約・NG/OK パターン・SDK クイックリファレンス・インデックス・エイリアス・エラーリファレンス
- @README.md — セットアップ手順・コマンドリファレンス・アカウント管理

### vte.cx フレームワーク（`@vtecx/vtecxdocument` パッケージ）

ドキュメントは `@vtecx/vtecxdocument` パッケージで管理されています。`pnpm update @vtecx/vtecxdocument` で最新版に更新できます。

- @node_modules/@vtecx/vtecxdocument/docs/framework.md — データ構造・アクセス制御・スキーマ設計・ページング・グループ管理・エイリアス・メール設定・エラーリファレンス
- @node_modules/@vtecx/vtecxdocument/docs/vtecxnext-api.md — `@vtecx/vtecxnext` SDK のよく使うメソッドのクイックリファレンス＋実装例
- node_modules/@vtecx/vtecxdocument/docs/api/ — SDK 全メソッドの網羅リファレンス（カテゴリ別。必要時に参照）

---

## ディレクトリ構成

```
src/
  app/
    api/(vtecx)/   ← Next.js API ルート（vtecxnext SDK 使用）
    (page)/        ← ページコンポーネント（クライアントサイド）
  components/      ← 共通コンポーネント
  constants/       ← アプリ定数（app_name など）
  hooks/           ← カスタムフック（useLoader など）
  utils/
    apiutil.ts     ← サーバーサイドユーティリティ
    apiconst.ts    ← API定数（メール設定URI など）
    browserutil.ts ← クライアントサイドユーティリティ（requestApi）
    checkutil.ts   ← バリデーションユーティリティ（email_regex など）
    commonutil.ts  ← 共通ユーティリティ
  typings/
    index.d.ts     ← pnpm download:typings で自動生成（手動編集禁止）
setup/_settings/   ← vte.cx 設定ファイル（template.xml, folderacls.json など）
node_modules/@vtecx/vtecxdocument/docs/  ← vte.cx フレームワーク仕様ドキュメント（pnpm update で更新）
```

---

## 最初に

- **`pnpm install` を済ませてから作業する。** 下記の hooks は `node_modules` が無いと検査できない（検査していないことを知らせるだけで、止めはしない）。
- vte.cx の仕様は `node_modules/@vtecx/vtecxdocument/docs/` を正とする。この文書や CONTEXT.md と食い違ったら document に従い、こちらを直す。

---

## 必ず守ること

コードの形で判定できるものは lint が止める（下の表）。それ以外は「B. 見直し」で守る。

### データの読み書き（framework.md §7〜§9）

1. **`?f` の取得には件数（`l=`）を付ける。** 付けないと既定のページサイズで黙って切れる。件数が限られるマスタは `l=*`、存在の確認は `l=1`。
2. **`l=1000` のように件数を固定して取り、メモリで絞らない。** 累計が件数を超えると、新しいものから黙って欠ける。条件（状態など）をクエリに積んで `l=*` にする。`l=*` は件数が限られる集合にだけ使い、**新しく書いた `l=*` の検索は `_checkindex` でインデックスが効くことを確かめる**（効かないと上限なしのメモリ照合になる）。
3. **増え続ける一覧はページングにする**（`getPageWithPagination`）。絞り込みはすべてサーバ（vte.cx のクエリ）で行い、取得済みのページをメモリで絞らない。
4. **新規か更新かをアプリで判定しない**（確認と書き込みの間に他者が書くと壊れる）。読んでから書く処理は `id`（リビジョン）を付けて送り、409 なら読み直してやり直す。
5. **関係する書き込みは 1 回の `put` にまとめる。** 数量の増減は `?_increment`（framework.md §8.2）。同じキーのエントリを 1 回の `put` に 2 つ入れない（400）。
6. **保存結果をそのまま返し、画面は再取得せずに反映する。**

### 認可とセキュリティ（framework.md「アクセス制御」）

7. **書き込み系の API ルート（POST・PUT・DELETE・PATCH）は `checkXRequestedWith` を呼ぶ**（CSRF 対策）。
8. **ACL で表せる制御は ACL（`folderacls`・`contributor`・項目値 ACL `${項目名}`）で行い、API ルートで重ねない。** 表せない範囲（担当範囲・権限の種類など）だけ API ルートで認可する。そのときは、
   - **書き込み先そのもの**（送られたエントリの self・`alternate`・`id`）を確かめる。クエリだけを確かめて、本文が別の場所を指していたら素通しになる。
   - クライアントが送った値（事業コード・ユーザーの ID など）を権限の根拠にしない。
9. **受け取った本文をそのまま `put` しない。** 書き込み先（`link`・`id`）はサーバで決め、`contributor`（公開範囲を広げられる）と `id` の `?_delete`（削除になる）を取り除く。
10. **新しく作るフォルダには必ず `contributor` を付ける。** 付け忘れると、さかのぼって一番近い ACL 付きの祖先の ACL が効く（上位が広く開いていれば、そのまま公開される）。
11. **`@vtecx/vtecxnext` はサーバ専用。** `'use client'` のファイルで読み込まない。サーバ専用の値（API キー・シークレット）に `NEXT_PUBLIC_` を付けない。

### エラー

12. **失敗を握りつぶさない。** `.catch(() => null)` / `.catch(() => [])` は「表示が欠けるだけ」の箇所にだけ書く。「0 件」と「取得失敗」を同じ戻り値にしない。止めるべき失敗は throw し、続行するならログに残す。

---

## Lint で止めている禁止事項（`lint/vtecx-plugin.mjs`）

`pnpm lint`（oxlint）がエラーで止める。どうしても外すときは `// eslint-disable-next-line vtecx/{規則} -- 理由` と**理由を必ず書く**。
規則は oxlint の JS プラグイン（**アルファ版**）。oxlint を上げたら `pnpm test:lint-rules` を回す。
規則のテスト（`lint/vtecx-plugin.test.mjs`）は本物の oxlint をサンプルにかけ、悪い例で止まり良い例で止まらないことを見る。

| 規則                           | 止めるもの                                                                          | 根拠    |
| ------------------------------ | ----------------------------------------------------------------------------------- | ------- |
| `vtecx/feed-needs-limit`       | `getFeed` に直接書いた `?f` に `l=` が無い（後ろに式が続くものは見ない）            | 上の 1  |
| `vtecx/no-fixed-feed-limit`    | URL の `l=500` 以上の固定件数                                                       | 上の 2  |
| `vtecx/require-csrf-check`     | `app/api/**/route.ts` の書き込み系ハンドラが `checkXRequestedWith` を呼ばない       | 上の 7  |
| `vtecx/no-vtecxnext-in-client` | `'use client'` のファイルでの `@vtecx/vtecxnext` の読み込み（`import type` は可）   | 上の 11 |
| `vtecx/no-public-secret-env`   | `process.env.NEXT_PUBLIC_*` で名前に SECRET・APIKEY・TOKEN・PASSWORD などを含むもの | 上の 11 |

**アプリ固有の禁止事項は、`lint/vtecx-plugin.mjs` を直さず別のプラグイン（例: `lint/app-plugin.mjs`）に書く。** `.oxlintrc.json` の `jsPlugins` に足し、悪い例・良い例のテストを書いて、この表と同じ形の表を足す。
書いた文章の規則のうち、コードの形で判定できるものは lint にする（文章だけの規則は、AI も人も読み落とせば素通りする）。

### Claude Code の hooks（`.claude/`）

- **ファイルを書き換えるたび**（Edit / Write）: そのファイルだけに oxlint をかけ、エラーがあれば Claude に返して直させる。
- **返答を終える前**（Stop）: 作業ツリーに変更があれば、全体の lint・型チェック（`tsc --noEmit`）を回し、失敗があれば止める。`lint/` か `.oxlintrc.json` を変えたら規則のテストも回す。1 度止めたら繰り返さない。型チェックが重い場合は環境変数 `VTECX_HOOK_TYPECHECK=0` で外せる。
- 取りこぼしは CI（`.github/workflows/check.yml`）が拾う。

---

## 実装・修正のあとに必ず行う確認

変更が小さくても省かない。

### A. 機械的な確認

| 確認         | コマンド                                         | 判定                                                         |
| ------------ | ------------------------------------------------ | ------------------------------------------------------------ |
| 型           | `pnpm typecheck`                                 | **0 件**                                                     |
| Lint         | `pnpm lint`                                      | **error 0 件**・warning を増やさない                         |
| 規則のテスト | `pnpm test:lint-rules`（`lint/` を変えたとき）   | すべて成功                                                   |
| 整形         | `npx prettier --check <変更したファイル>`        | 触ったファイルは整形済み（触っていないファイルは整形しない） |
| ビルド       | `pnpm build`                                     | 終了コード 0                                                 |
| バッチ       | `src/batchjob` を変えたら `pnpm typecheck:batch` | 0 件                                                         |

判定は「変更前と同じ」ではなく **0 件**にする。既存の失敗を許すと、壊れたまま残り続ける。

### B. 見直し — この観点で自分の変更を疑う

1. **同じ処理をする経路が他に無いか**（画面と API・一括と 1 件・別の画面）。呼び出し元を `grep` で全部当たる。
2. **同じ制約を逆向きから破れないか**（入口で塞いでも、後から変更する経路が空いていないか）。
3. **既存の前提を壊していないか。**
4. **同じ規則を 2 か所に書いていないか**（判定は 1 か所に置いて呼ぶ）。
5. **書き込み系の API ルートが、書き込み先そのものを認可しているか**（上の 8・9）。
6. **失敗を握りつぶしていないか**（上の 12）。
7. **旧データで動くか**（追加したフィールドを持たない既存データ）。

### C. 報告と反映

- 見つけた欠陥は、自分が入れた回帰も含めて全部報告する。直せなかったものは理由を添える。
- **スキーマ（`template.xml`）を変えたら、`pnpm upload:template` をアプリのデプロイより先に行う**と明記する（逆順だと未定義のフィールドを書いて止まる）。続けて `pnpm download:typings`。反映のルールは `node_modules/@vtecx/vtecxdocument/docs/settings-deployment.md`。
- **インデックス定義（`<rights>`）を足した・変えたら、`updateIndex()` で作り直す対象（親キーと項目）を報告する。** 作り直すまで、既存のデータにはインデックスが効かない。
- `properties.xml` は認証情報を含むので自動で上げない。

---

## 実装パターン

### API ルート（サーバーサイド）

```typescript
import { NextRequest } from 'next/server'
import { VtecxNext } from '@vtecx/vtecxnext'
import * as apiutil from '@/utils/apiutil'

export const GET = async (req: NextRequest): Promise<Response> => {
  try {
    const vtecxnext = new VtecxNext(req)
    const result = vtecxnext.checkXRequestedWith()
    if (result) return result

    // 実装...
    return vtecxnext.response(200, { feed: { ... } })
  } catch (e) {
    return apiutil.responseError(e, 'api xxx')
  }
}
```

### クライアントサイド API 呼び出し

```typescript
import * as browserutil from '@/utils/browserutil'

const res = await browserutil.requestApi('GET', 'endpoint', '')
const res = await browserutil.requestApi('POST', 'endpoint', '', JSON.stringify(body))
```

`browserutil.requestApi` は 403 のとき例外をスローする。未ログイン判定は try/catch で受け取る。

---

## 注意事項

- `setup/_settings/properties.xml` は `.gitignore` に追加済み（認証情報を含むためコミット禁止）
- `src/typings/index.d.ts` は手動編集禁止（`pnpm download:typings` で上書きされる）
- ACL で表せる制御を API ルートで重ねない — フレームワーク（folderacls / contributor）が制御する。表せない範囲だけ API で認可する（上の「必ず守ること」8）

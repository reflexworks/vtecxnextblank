/**
 * vte.cx アプリ共通の lint 規則（oxlint の JS プラグイン・`.oxlintrc.json` の `jsPlugins` で読み込む）。
 *
 * CLAUDE.md の禁止事項のうち、**コードの形で判定できるもの**を機械で止める。
 * 文章だけの規則は、AI も人も読み落とせば素通りする。形で判定できない規則
 * （失敗を握りつぶさない・書き込み先を認可する など）はここでは扱わず、CLAUDE.md「B. 見直し」で守る。
 *
 * 規則を足したら、CLAUDE.md「Lint で止めている禁止事項」の表と `lint/vtecx-plugin.test.mjs` の悪い例・良い例も足す。
 * アプリ固有の規則は、このファイルを直さず別のプラグイン（例: `lint/app-plugin.mjs`）に書いて `jsPlugins` に足す。
 * oxlint の JS プラグインはアルファ版（semver の対象外）。oxlint を上げたら `pnpm test:lint-rules` を回す。
 */

const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH'])

/** サーバ専用の値に見える環境変数名（`NEXT_PUBLIC_` を付けるとブラウザに配られる） */
const SECRET_ENV_NAME = /(SECRET|APIKEY|API_KEY|PASSWORD|PASSWD|PRIVATE|TOKEN|CREDENTIAL)/

/** 呼び出し先の名前（`a.b.getFeed(...)` → `getFeed`） */
function calleeName(node) {
  const c = node.callee
  if (!c) return ''
  if (c.type === 'Identifier') return c.name
  if (c.type === 'MemberExpression' && !c.computed && c.property?.type === 'Identifier') {
    return c.property.name
  }
  return ''
}

/**
 * URL を表す式から、書かれている文字列を取り出す。式の部分は `\u0000` に置き換える
 * （`${base}?f&${conds}` → `\u0000?f&\u0000`）。文字列でない式は null。
 */
function staticText(node) {
  if (!node) return null
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value
  if (node.type === 'TemplateLiteral') {
    let s = ''
    node.quasis.forEach((q, i) => {
      s += q.value.cooked ?? q.value.raw
      if (i < node.expressions.length) s += '\u0000'
    })
    return s
  }
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    const l = staticText(node.left)
    const r = staticText(node.right)
    return (l ?? '\u0000') + (r ?? '\u0000')
  }
  return null
}

/** 子ノードを列挙する（`parent` はたどらない） */
function* children(node) {
  for (const key of Object.keys(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue
    const v = node[key]
    if (Array.isArray(v)) {
      for (const x of v) if (x && typeof x.type === 'string') yield x
    } else if (v && typeof v.type === 'string') {
      yield v
    }
  }
}

const fileOf = (context) =>
  String(context.filename ?? context.getFilename?.() ?? '').replace(/\\/g, '/')

/** API ルートのファイル（`app/api/**\/route.ts`）か */
const isRouteFile = (context) => /(^|\/)app\/api\/.*\/route\.(ts|tsx|js|mjs)$/.test(fileOf(context))

/** ファイルの先頭が `'use client'` か */
function isClientFile(program) {
  for (const st of program.body) {
    if (st.type !== 'ExpressionStatement') return false
    const v = st.expression?.type === 'Literal' ? st.expression.value : null
    if (typeof v !== 'string') return false
    if (v === 'use client') return true
  }
  return false
}

/**
 * ルートのファイルの、書き出したハンドラを集める（`export async function POST`・`export const POST = …`）。
 * 同じファイルの関数（`function 宣言`・`const` の関数式）も返す（ハンドラから辿るため）。
 */
function routeHandlers(program, methods) {
  const local = new Map()
  const handlers = []
  for (const st of program.body) {
    const decl = st.type === 'ExportNamedDeclaration' ? st.declaration : st
    if (!decl) continue
    if (decl.type === 'FunctionDeclaration' && decl.id) {
      local.set(decl.id.name, decl)
      if (st !== decl && methods.has(decl.id.name)) {
        handlers.push({ name: decl.id.name, node: st, body: decl })
      }
    }
    if (decl.type === 'VariableDeclaration') {
      for (const d of decl.declarations) {
        if (d.id?.type !== 'Identifier' || !d.init) continue
        local.set(d.id.name, d.init)
        if (st !== decl && methods.has(d.id.name)) {
          handlers.push({ name: d.id.name, node: st, body: d.init })
        }
      }
    }
  }
  return { local, handlers }
}

/** root から（同じファイルの関数も辿って）names のどれかを呼んでいるか */
function callsAny(root, local, names) {
  const seen = new Set()
  const stack = [root]
  while (stack.length) {
    const n = stack.pop()
    if (n.type === 'CallExpression') {
      const name = calleeName(n)
      if (names.has(name)) return true
      if (n.callee?.type === 'Identifier' && local.has(name) && !seen.has(name)) {
        seen.add(name)
        stack.push(local.get(name))
      }
    }
    for (const c of children(n)) stack.push(c)
  }
  return false
}

export default {
  meta: { name: 'vtecx' },
  rules: {
    /**
     * `getFeed` などに直接書いた URL が `?f` で、件数（`l=`）が無いものを止める（framework.md「ページング」）。
     * 既定のページサイズで黙って切れる。件数が限られるマスタは `l=*`、存在の確認は `l=1`、一覧はページング。
     * `?f` の後ろに式（`${conds}` など）が続くものは、件数を式で足している可能性があるので見ない。
     */
    'feed-needs-limit': {
      meta: { type: 'problem' },
      create(context) {
        return {
          CallExpression(node) {
            if (calleeName(node) !== 'getFeed') return
            for (const arg of node.arguments) {
              const text = staticText(arg)
              if (text == null) continue
              const at = text.search(/\?f(&|$)/)
              if (at < 0) continue
              if (/[?&]l=/.test(text)) return
              if (text.slice(at).includes('\u0000')) return
              context.report({
                node: arg,
                message:
                  'フィードの取得に件数（l=）がありません。既定のページサイズで黙って切れます。件数が限られるマスタは l=*、存在の確認は l=1、一覧はページングにしてください（CLAUDE.md「データの読み書き」）。',
              })
              return
            }
          },
        }
      },
    },

    /**
     * `l=1000` のように件数を固定して全件を取らない（CLAUDE.md「データの読み書き」）。
     * 累計で増えるフォルダは、件数を超えた瞬間に新しいものほど黙って落ちる。
     * 状態などの条件をクエリに積んで `l=*`、一覧は `getPageWithPagination` のページングにする。
     */
    'no-fixed-feed-limit': {
      meta: { type: 'problem' },
      create(context) {
        const check = (node, text) => {
          const m = /[?&]l=(\d+)\b/.exec(text)
          if (m && Number(m[1]) >= 500) {
            context.report({
              node,
              message: `件数を固定した全件取得（l=${m[1]}）は禁止です。累計が件数を超えると黙って欠けます。条件をクエリに積んで l=*、一覧はページングにしてください（CLAUDE.md「データの読み書き」）。`,
            })
          }
        }
        return {
          Literal(node) {
            if (typeof node.value === 'string') check(node, node.value)
          },
          TemplateElement(node) {
            check(node, node.value.cooked ?? node.value.raw)
          },
        }
      },
    },

    /**
     * 書き込み系の API ルート（POST・PUT・DELETE・PATCH）は `vtecxnext.checkXRequestedWith()` を呼ぶ（CSRF 対策）。
     * ほかのサイトから利用者のブラウザ経由で書き込まれないようにする。
     * 共有シークレットで認証する口（Webhook・サーバ間連携）は理由を書いて抑止する。
     */
    'require-csrf-check': {
      meta: { type: 'problem' },
      create(context) {
        if (!isRouteFile(context)) return {}
        const names = new Set(['checkXRequestedWith'])
        return {
          Program(program) {
            const { local, handlers } = routeHandlers(program, MUTATING_METHODS)
            for (const h of handlers) {
              if (callsAny(h.body, local, names)) continue
              context.report({
                node: h.node,
                message: `${h.name} ハンドラが checkXRequestedWith を呼んでいません（CSRF 対策）。共有シークレットで認証する口なら "// eslint-disable-next-line vtecx/require-csrf-check -- 理由" で理由を書いてください。`,
              })
            }
          },
        }
      },
    },

    /**
     * `'use client'` のファイルで `@vtecx/vtecxnext` を読み込まない。
     * vtecxnext はサーバ（API ルート・サーバコンポーネント）専用で、API キーを使う。
     * ブラウザからは `browserutil.requestApi` で自分の API ルートを呼ぶ。型だけなら `import type` は許す。
     */
    'no-vtecxnext-in-client': {
      meta: { type: 'problem' },
      create(context) {
        return {
          Program(program) {
            if (!isClientFile(program)) return
            for (const st of program.body) {
              if (st.type !== 'ImportDeclaration') continue
              if (st.source?.value !== '@vtecx/vtecxnext') continue
              if (st.importKind === 'type') continue
              const allType =
                st.specifiers.length > 0 && st.specifiers.every((s) => s.importKind === 'type')
              if (allType) continue
              context.report({
                node: st,
                message:
                  "'use client' のファイルで @vtecx/vtecxnext を読み込まないでください。vtecxnext はサーバ専用です。ブラウザからは browserutil.requestApi で API ルートを呼んでください（型だけなら import type）。",
              })
            }
          },
        }
      },
    },

    /**
     * サーバ専用の値（API キー・シークレット・パスワード・トークン）に `NEXT_PUBLIC_` を付けない。
     * `NEXT_PUBLIC_` の付いた環境変数はビルド時にブラウザ向けのコードへ焼き込まれ、誰でも読める。
     * 公開して良い値（reCAPTCHA のサイトキーなど）は、名前に SECRET・APIKEY・TOKEN などを含めない。
     */
    'no-public-secret-env': {
      meta: { type: 'problem' },
      create(context) {
        const check = (node, name) => {
          if (!name.startsWith('NEXT_PUBLIC_')) return
          if (!SECRET_ENV_NAME.test(name.slice('NEXT_PUBLIC_'.length))) return
          context.report({
            node,
            message: `${name} はサーバ専用の値に見えます。NEXT_PUBLIC_ の付いた環境変数はブラウザに配られます。サーバ（API ルート）だけで使い、NEXT_PUBLIC_ を外してください。`,
          })
        }
        return {
          MemberExpression(node) {
            const obj = node.object
            const isEnv =
              obj?.type === 'MemberExpression' &&
              !obj.computed &&
              obj.object?.type === 'Identifier' &&
              obj.object.name === 'process' &&
              obj.property?.name === 'env'
            if (!isEnv) return
            if (!node.computed && node.property?.type === 'Identifier') {
              check(node, node.property.name)
            } else if (node.computed && node.property?.type === 'Literal') {
              check(node, String(node.property.value))
            }
          },
        }
      },
    },
  },
}

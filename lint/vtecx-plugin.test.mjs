/**
 * vte.cx 共通の lint 規則（`lint/vtecx-plugin.mjs`）のテスト。`pnpm test:lint-rules` で回す。
 *
 * **本物の oxlint を `.oxlintrc.json` ごと**サンプルのファイルにかけ、出た規則を比べる
 * （規則の関数だけを呼ぶテストでは、oxlint の JS プラグイン〔アルファ版〕の変更で規則が黙って何も拾わなく
 * なったことに気付けない）。悪い例は**必ず止まる**こと、良い例は**止まらない**ことの両方を見る。
 * 規則を足したら、ここに悪い例と良い例を足す（悪い例の無い規則があるとテストが落ちる）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import plugin from './vtecx-plugin.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bin = path.join(root, 'node_modules', '.bin', 'oxlint')

/** [ファイル（app/api/… はルートの規則の対象）, 中身, 出るはずの規則] */
const CASES = [
  // ── feed-needs-limit ──
  [
    'a/feed-no-limit.ts',
    "export const f = (v: any) => v.getFeed('/item?f&item.status-eq-open')\n",
    ['feed-needs-limit'],
  ],
  ['a/feed-all.ts', "export const f = (v: any) => v.getFeed('/item?f&l=*')\n", []],
  ['a/feed-one.ts', "export const f = (v: any) => v.getFeed('/item?f&l=1')\n", []],
  [
    'a/feed-expr.ts',
    'export const f = (v: any, c: string) => v.getFeed(`/item?f&${c}`)\n',
    [],
  ],

  // ── no-fixed-feed-limit ──
  ['a/fixed-limit.ts', "export const u = '/item?f&l=1000'\n", ['no-fixed-feed-limit']],
  ['a/page-limit.ts', "export const u = '/item?f&l=100'\n", []],

  // ── require-csrf-check ──
  [
    'app/api/a/route.ts',
    'export const POST = async (req: any) => {\n  return new Response(null)\n}\n',
    ['require-csrf-check'],
  ],
  [
    'app/api/b/route.ts',
    'export const POST = async (req: any) => {\n  const v: any = req\n  const r = v.checkXRequestedWith()\n  if (r) return r\n  return new Response(null)\n}\n',
    [],
  ],
  [
    'app/api/c/route.ts',
    'export const GET = async (req: any) => {\n  return new Response(null)\n}\n',
    [],
  ],
  [
    'app/api/d/route.ts',
    'const guard = (v: any) => v.checkXRequestedWith()\nexport async function DELETE(req: any) {\n  guard(req)\n  return new Response(null)\n}\n',
    [],
  ],
  [
    'app/api/e/route.ts',
    '// eslint-disable-next-line vtecx/require-csrf-check -- 共有シークレットで認証する Webhook\nexport const POST = async (req: any) => new Response(null)\n',
    [],
  ],

  // ── no-vtecxnext-in-client ──
  [
    'a/client.tsx',
    "'use client'\nimport { VtecxNext } from '@vtecx/vtecxnext'\nexport const C = () => <div>{String(VtecxNext)}</div>\n",
    ['no-vtecxnext-in-client'],
  ],
  [
    'a/client-type.tsx',
    "'use client'\nimport type { VtecxNext } from '@vtecx/vtecxnext'\nexport const C = (p: { v?: VtecxNext }) => <div>{String(p.v)}</div>\n",
    [],
  ],
  [
    'a/server.ts',
    "import { VtecxNext } from '@vtecx/vtecxnext'\nexport const v = VtecxNext\n",
    [],
  ],

  // ── no-public-secret-env ──
  [
    'a/env-secret.ts',
    'export const k = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY\n',
    ['no-public-secret-env'],
  ],
  ['a/env-site-key.ts', 'export const k = process.env.NEXT_PUBLIC_RECAPTCHA_KEY\n', []],
  ['a/env-server.ts', 'export const k = process.env.VTECX_APIKEY\n', []],
]

/** すべてのサンプルを一時フォルダに置き、oxlint を 1 回だけ回す */
function lintAll() {
  const dir = mkdtempSync(path.join(tmpdir(), 'vtecx-lint-'))
  try {
    for (const [file, src] of CASES) {
      const abs = path.join(dir, file)
      mkdirSync(path.dirname(abs), { recursive: true })
      writeFileSync(abs, src)
    }
    const r = spawnSync(bin, ['-c', path.join(root, '.oxlintrc.json'), '--format', 'json', dir], {
      cwd: root,
      encoding: 'utf8',
    })
    const json = JSON.parse(r.stdout)
    const byFile = new Map()
    for (const d of json.diagnostics ?? []) {
      const m = /^vtecx\((.+)\)$/.exec(d.code ?? '')
      if (!m) continue
      const rel = path.relative(dir, d.filename).split(path.sep).join('/')
      byFile.set(rel, [...(byFile.get(rel) ?? []), m[1]])
    }
    return { byFile, files: json.number_of_files }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (!existsSync(bin)) {
  test('oxlint が入っている', () => {
    assert.fail('node_modules/.bin/oxlint がありません。先に pnpm install を実行してください。')
  })
} else {
  const { byFile, files } = lintAll()

  test('oxlint がサンプルをすべて読んだ', () => {
    assert.equal(files, CASES.length)
  })

  for (const [file, , expected] of CASES) {
    test(`${file} → ${expected.length ? expected.join(', ') : '違反なし'}`, () => {
      assert.deepEqual([...(byFile.get(file) ?? [])].sort(), [...expected].sort())
    })
  }

  test('どの規則にも、止まる悪い例がある', () => {
    const covered = new Set(CASES.flatMap(([, , e]) => e))
    assert.deepEqual(
      Object.keys(plugin.rules).filter((r) => !covered.has(r)),
      []
    )
  })
}

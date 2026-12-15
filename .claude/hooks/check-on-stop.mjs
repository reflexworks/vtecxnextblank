#!/usr/bin/env node
// Stop: 作業ツリーに変更があれば、返答を終える前に次を確かめ、失敗があれば止めて Claude に直させる。
//   1. `oxlint .`（= pnpm lint）。ファイルごとの PostToolUse では拾えない経路（Bash で書き換えた・消した）も拾う
//   2. `lint/` か `.oxlintrc.json` を変えたら、規則のテスト（pnpm test:lint-rules）
//   3. TypeScript を変えたら型チェック（pnpm typecheck）。重い場合は環境変数 VTECX_HOOK_TYPECHECK=0 で外せる
// 1 度止めたあと（stop_hook_active）は繰り返さない（直せない失敗で無限に止まらないため）。取り残しは CI で拾う。
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()

let input = {}
try {
  input = JSON.parse(readFileSync(0, 'utf8') || '{}')
} catch {
  process.exit(0)
}
if (input?.stop_hook_active) process.exit(0)

// 変更のあったファイル（-z: 名前の変更・空白や日本語を含むパスも正しく読む）
const st = spawnSync('git', ['status', '--porcelain', '-z', '--untracked-files=normal'], {
  cwd: root,
  encoding: 'utf8'
})
if (st.status !== 0) process.exit(0)
const changed = []
const parts = st.stdout.split('\0')
for (let i = 0; i < parts.length; i++) {
  const p = parts[i]
  if (!p) continue
  const code = p.slice(0, 2)
  changed.push(p.slice(3))
  if (code[0] === 'R' || code[0] === 'C') i++ // 名前の変更は次の要素が元の名前
}
const isCode = (f) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(f)
const relevant = changed.filter((f) => isCode(f) || f === '.oxlintrc.json' || f === 'tsconfig.json')
if (relevant.length === 0) process.exit(0) // 質問に答えただけのターンでは何もしない

const fail = (msg, out) => {
  process.stderr.write(`${msg}\n\n${out}\n`)
  process.exit(2)
}

const binDir = path.join(root, 'node_modules', '.bin')
if (!existsSync(path.join(binDir, 'oxlint'))) {
  process.stderr.write(
    'node_modules が無いため lint・型チェックを実行していません。pnpm install を実行してから確認してください。\n'
  )
  process.exit(0)
}

// 1. lint
const lint = spawnSync(path.join(binDir, 'oxlint'), ['--quiet', '.'], {
  cwd: root,
  encoding: 'utf8'
})
if (lint.status !== 0) {
  fail(
    'pnpm lint にエラーがあります。終える前に直してください（意図した例外なら `// eslint-disable-next-line {プラグイン}/{規則} -- 理由` を理由付きで書く）。',
    `${lint.stdout ?? ''}${lint.stderr ?? ''}`.trim()
  )
}

// 2. 規則のテスト
if (
  existsSync(path.join(root, 'lint')) &&
  relevant.some((f) => f.startsWith('lint/') || f === '.oxlintrc.json')
) {
  const tests = readdirSync(path.join(root, 'lint'))
    .filter((f) => f.endsWith('.test.mjs'))
    .map((f) => `lint/${f}`)
  if (tests.length) {
    const t = spawnSync(process.execPath, ['--test', ...tests], { cwd: root, encoding: 'utf8' })
    if (t.status !== 0) {
      const out = `${t.stdout ?? ''}${t.stderr ?? ''}`
        .split('\n')
        .filter((l) => /not ok|fail|Error|expected|actual|[+-] /.test(l))
        .slice(0, 60)
        .join('\n')
      fail(
        'lint の規則のテスト（pnpm test:lint-rules）が落ちました。終える前に直してください。',
        out
      )
    }
  }
}

// 3. 型チェック
if (
  process.env.VTECX_HOOK_TYPECHECK !== '0' &&
  relevant.some((f) => /\.(ts|tsx)$/.test(f) || f === 'tsconfig.json') &&
  existsSync(path.join(binDir, 'tsc'))
) {
  const tc = spawnSync(path.join(binDir, 'tsc'), ['--noEmit'], { cwd: root, encoding: 'utf8' })
  if (tc.status !== 0) {
    const out = `${tc.stdout ?? ''}${tc.stderr ?? ''}`.split('\n').slice(0, 60).join('\n')
    fail('pnpm typecheck に型エラーがあります。終える前に直してください。', out)
  }
}
process.exit(0)

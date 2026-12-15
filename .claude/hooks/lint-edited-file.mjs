#!/usr/bin/env node
// PostToolUse（Edit / Write / MultiEdit）: 書き換えたファイルだけに oxlint をかけ、エラーがあれば Claude に返す。
// 規則は `.oxlintrc.json`（vte.cx 共通の規則は `lint/vtecx-plugin.mjs`）。警告は返さない（error だけ）。
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd()

let input = {}
try {
  input = JSON.parse(readFileSync(0, 'utf8') || '{}')
} catch {
  process.exit(0)
}
const file = input?.tool_input?.file_path || input?.tool_response?.filePath
if (!file || !/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file)) process.exit(0)

const abs = path.resolve(root, file)
const rel = path.relative(root, abs)
// リポジトリの外・node_modules・消えたファイルは見ない
if (rel.startsWith('..') || rel.split(path.sep).includes('node_modules') || !existsSync(abs))
  process.exit(0)

const bin = path.join(root, 'node_modules', '.bin', 'oxlint')
if (!existsSync(bin)) {
  // 黙って通すと「lint が通った」ように見えるので、検査していないことを伝える（止めはしない）
  process.stderr.write(
    'node_modules が無いため lint を実行していません。pnpm install を実行してから作業してください。\n'
  )
  process.exit(0)
}

const r = spawnSync(bin, ['--quiet', rel], { cwd: root, encoding: 'utf8' })
if (r.status === 0) process.exit(0)

const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()
process.stderr.write(
  `oxlint が ${rel} でエラーを出しました。直してから先へ進んでください` +
    `（意図した例外なら \`// eslint-disable-next-line {プラグイン}/{規則} -- 理由\` を理由付きで書く）。\n\n${out}\n`
)
process.exit(2)

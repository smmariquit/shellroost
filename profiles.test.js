const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { profile, accounts, launch } = require('./profiles')
test('names must be portable and stay under the selected root', () => {
  for (const name of [
    '',
    '..',
    '../main',
    'a/b',
    'a\\b',
    'c:',
    'CON',
    'default ',
    'Default',
    'x'.repeat(33),
  ])
    assert.throws(() => profile('home', 'codex', name))
  assert.throws(() => profile('home', 'fake', 'main'))
})
test('profiles select distinct CLI homes and never change the parent environment', (t) => {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'profiles-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  for (const name of ['work', 'personal'])
    fs.mkdirSync(profile(home, 'codex', name), { recursive: true })
  assert.deepEqual(accounts(home, 'codex'), ['default', 'personal', 'work'])
  const base = {
    OPENAI_API_KEY: 'fake',
    CLAUDE_CONFIG_DIR: 'other',
    CODEX_HOME: 'other',
    PATH: 'bin',
  }
  const work = launch(home, 'codex', 'work', true, base)
  const other = launch(home, 'codex', 'personal', false, base)
  assert.notEqual(work.env.CODEX_HOME, other.env.CODEX_HOME)
  assert.equal(work.env.CODEX_HOME, path.join(home, '.codex-accounts', 'work'))
  assert.equal(base.CODEX_HOME, 'other')
  assert.equal(work.env.OPENAI_API_KEY, undefined)
  assert.equal(work.env.CLAUDE_CONFIG_DIR, undefined)
  assert.equal(work.args.at(-1), 'login')
  assert.ok(!other.args.includes('login'))
  assert.throws(() => launch(home, 'claude', 'work', false, base))
  const claude = launch(home, 'claude', 'default', true, base)
  assert.deepEqual(claude.args, ['auth', 'login'])
  assert.equal(claude.env.CLAUDE_CONFIG_DIR, path.join(home, '.claude'))
})

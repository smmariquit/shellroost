const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { profile, accounts, discover, launch } = require('./profiles')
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

test('launch rejects malformed requests and clears inherited provider settings', (t) => {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'profiles-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  assert.throws(() => accounts(home, '../other'))
  assert.throws(() => launch(home, 'codex', 'default', 'false', {}))
  const env = {
    PATH: 'bin',
    CLAUDECODE: '1',
    Claude_Code_Oauth_Token: 'dummy',
    OPENAI_BASE_URL: 'dummy',
    ANTHROPIC_API_KEY: 'dummy',
    NODE_OPTIONS: 'dummy',
    NODE_PATH: 'dummy',
    LD_PRELOAD: 'dummy',
    ELECTRON_RUN_AS_NODE: '1',
  }
  const result = launch(home, 'codex', 'default', false, env)
  assert.deepEqual(result, {
    args: [],
    env: { PATH: 'bin', CODEX_HOME: path.join(home, '.codex') },
  })
})

test('named accounts ignore files and links to other directories', (t) => {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'profiles-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  fs.mkdirSync(profile(home, 'claude', 'work'), { recursive: true })
  fs.writeFileSync(profile(home, 'claude', 'file'), '')
  fs.symlinkSync(profile(home, 'claude', 'work'), profile(home, 'claude', 'alias'), 'junction')
  assert.deepEqual(accounts(home, 'claude'), ['default', 'work'])
  assert.throws(() => launch(home, 'claude', 'alias', false, {}), /existing/)
  assert.deepEqual(launch(home, 'claude', 'work', true, {}).args, ['auth', 'login'])
})

test('an unreadable accounts root leaves default and the other provider usable', (t) => {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'profiles-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  fs.writeFileSync(path.join(home, '.claude-accounts'), 'preserve')
  const claude = discover(home, 'claude')
  assert.deepEqual(claude.names, ['default'])
  assert.match(claude.warning, /Cannot list claude profiles/)
  assert.deepEqual(discover(home, 'codex'), { names: ['default'] })
  assert.equal(
    launch(home, 'claude', 'default', false, {}).env.CLAUDE_CONFIG_DIR,
    path.join(home, '.claude'),
  )
  assert.throws(() => launch(home, 'claude', 'work', false, {}))
  assert.equal(fs.readFileSync(path.join(home, '.claude-accounts'), 'utf8'), 'preserve')
})

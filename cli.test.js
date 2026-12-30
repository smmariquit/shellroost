const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { cliPath, command } = require('./cli')

test('CLI discovery skips relative directories and supports spaces', (t) => {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'cli test-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const bin = path.join(home, process.platform === 'win32' ? 'codex.cmd' : 'codex')
  fs.writeFileSync(bin, '', { mode: 0o700 })
  const env = { PATH: ['.', '', 'relative', home, home].join(path.delimiter) }
  assert.equal(cliPath(home, 'codex', env), bin)
  assert.equal(env.PATH.split(path.delimiter)[0], home)
  assert.throws(() => cliPath(home, '../other', env), /Unknown/)
})

test('native CLIs use an argument array without a shell', () => {
  const args = ['auth', 'login']
  assert.deepEqual(command('/usr/bin/claude', args, {}), { file: '/usr/bin/claude', args })
})

test('Windows shims use the system shell with AutoRun and delayed expansion disabled', () => {
  const env = { SystemRoot: 'C:\\Windows' }
  const bin = 'C:\\Program Files\\codex.cmd'
  assert.deepEqual(command(bin, ['login'], env), {
    file: 'C:\\Windows\\System32\\cmd.exe',
    args: '/d /v:off /s /c ""C:\\Program Files\\codex.cmd" login"',
  })
  assert.throws(() => command(bin, [], {}), /safely/)
  assert.throws(() => command('C:\\%TEMP%\\codex.cmd', [], env), /safely/)
})

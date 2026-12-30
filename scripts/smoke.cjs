const { app, BrowserWindow, dialog } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'shellroost test-'))
const project = path.join(tmp, 'project with spaces')
app.setPath('home', tmp)
app.setPath('userData', tmp)
fs.mkdirSync(project)
const other = path.join(tmp, 'other')
fs.mkdirSync(other)
fs.mkdirSync(path.join(tmp, '.config/cs'), { recursive: true })
fs.writeFileSync(
  path.join(tmp, '.config/cs/projects.tsv'),
  'other\t' + other + '\t-\nsample\t' + project + '\t-\n',
)
const windows = process.platform === 'win32'
for (const [agent, variable] of [
  ['codex', 'CODEX_HOME'],
  ['claude', 'CLAUDE_CONFIG_DIR'],
]) {
  const fixture = windows
    ? '@echo off\r\n>>log echo %' + variable + '%\r\necho READY\r\nset /p answer=\r\necho DONE\r\n'
    : '#!/bin/sh\necho "$' + variable + '" >>log\necho READY\nread answer\necho DONE\n'
  fs.writeFileSync(path.join(tmp, agent + (windows ? '.cmd' : '')), fixture, { mode: 0o700 })
}
process.env.PATH = tmp + path.delimiter + process.env.PATH
const target = 'Shellroost-' + process.platform + '-' + process.arch
const resources = process.platform === 'darwin' ? 'Shellroost.app/Contents/Resources' : 'resources'
const packaged = path.resolve('dist', target, resources, 'app.asar')
if (process.argv.includes('--packaged')) {
  for (const name of ['.env', 'CLAUDE.local.md', '.git', 'scripts', 'profiles.test.js'])
    assert.ok(!fs.existsSync(path.join(packaged, name)), name)
  require(path.join(packaged, 'main.js'))
} else require('../main')

async function until(fn) {
  for (let i = 0; i < 200; i++) {
    if (await fn()) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw Error('Timed out waiting for ' + fn)
}

function lines(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split(/\r?\n/) : []
}

async function smoke() {
  const w = BrowserWindow.getAllWindows()[0].webContents
  const js = (s) => w.executeJavaScript(s)
  await until(() => js("!!document.querySelector('article')"))
  assert.equal(await js('typeof cs.input'), 'undefined')
  assert.equal(await js('typeof require'), 'undefined')
  assert.equal(await js("document.querySelector('#forget').hidden"), true)
  assert.match((await js("cs.desk('forget', dir)")).error, /locally/)
  assert.match(
    (await js("cs.desk('run', {dir, agent:'codex', name:'default', login:'yes'})")).error,
    /Invalid/,
  )
  assert.match((await js("cs.desk('unknown')")).error, /Unknown/)
  await js("localStorage.setItem(dir, '{'); select(dir)")
  assert.equal(await js("document.querySelector('#run').disabled"), true)
  await js("document.dispatchEvent(new KeyboardEvent('keydown', {key:'/'}))")
  assert.equal(await js('document.activeElement === search'), true)
  await js("search.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}))")
  assert.equal(await js("search.getAttribute('aria-activedescendant')"), 'project-1')
  await js("search.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}))")
  assert.equal(await js("search.getAttribute('aria-activedescendant')"), 'project-0')
  await js("search.value='no-match'; search.dispatchEvent(new Event('input'))")
  assert.equal(await js("search.hasAttribute('aria-activedescendant')"), false)
  await js(`
    search.value='WITH SPACES'
    search.dispatchEvent(new Event('input'))
    search.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter'}))`)
  assert.equal(await js('dir'), project)
  assert.equal(await js('finder.open'), false)
  assert.equal(await js("document.activeElement.getAttribute('aria-current')"), 'true')
  await js(`document.querySelector('#add').click()
    document.querySelector('#name').value='../bad'
    document.querySelector('form').requestSubmit()`)
  await until(() => js("document.querySelector('#name').getAttribute('aria-invalid') === 'true'"))
  assert.equal(await js('document.activeElement.value'), '../bad')
  await js("document.querySelector('#cancel').click()")
  const log = path.join(project, 'log')
  for (const name of ['work', 'personal']) {
    await js(`document.querySelector('#add').click()
      document.querySelector('#name').value='${name}'
      document.querySelector('form').requestSubmit()`)
    await until(() =>
      js(`document.querySelector('[aria-pressed=true]')?.innerText.includes('${name}')`),
    )
    if (name === 'personal') {
      await js("document.querySelector('#lock').click()")
      await until(() => js("lock?.name === 'personal'"))
    }
    await js("document.querySelector('#run').click()")
    await until(() => lines(log).some((line) => line.endsWith(name)))
  }
  assert.match((await js("cs.desk('add',{agent:'codex',name:'WORK'})")).error, /exists/)
  await js("document.querySelector('article:last-child button:last-child').click()")
  await until(() => lines(path.join(tmp, 'log')).length === 1)
  assert.deepEqual(lines(path.join(tmp, 'log')), [path.join(tmp, '.claude')])
  assert.deepEqual(
    lines(log),
    ['work', 'personal'].map((name) => path.join(tmp, '.codex-accounts', name)),
  )
  await until(() => js("document.querySelectorAll('#sessions button').length === 3"))
  const terminals = BrowserWindow.getAllWindows().filter((win) => win.webContents !== w)
  assert.equal(terminals.length, 3)
  for (const win of terminals) {
    const terminal = (s) => win.webContents.executeJavaScript(s)
    await until(() =>
      terminal(
        "typeof term !== 'undefined' && Array.from({length: term.rows}, (_, i) => term.buffer.active.getLine(i)?.translateToString(true)).some(line => line?.includes('READY'))",
      ),
    )
    assert.equal(await terminal('typeof cs.desk'), 'undefined')
    await terminal("cs.input('ok\\r')")
    await until(() =>
      terminal(
        "Array.from({length: term.rows}, (_, i) => term.buffer.active.getLine(i)?.translateToString(true)).some(line => line?.includes('Process exited with code 0'))",
      ),
    )
  }
  await until(() => js("document.querySelector('#running').hidden"))
  assert.equal(await js("localStorage.getItem('lastProject')"), project)
  assert.equal(await js("document.querySelector('article button').disabled"), true)
  assert.match(
    (await js("cs.desk('run', {dir,agent:'codex',name:'work',login:false})")).error,
    /locked/,
  )
  assert.equal(lines(log).length, 2)
  await js("localStorage.setItem(dir, JSON.stringify({agent:'codex', name:'work'}))")
  const loaded = new Promise((resolve) => w.once('did-finish-load', resolve))
  w.reload()
  await loaded
  await until(() => js("choice?.name === 'personal'"))
  assert.equal(await js('dir'), project)
  assert.equal(await js('lock.name'), 'personal')
  const profilePath = path.join(tmp, '.codex-accounts', 'personal')
  fs.renameSync(profilePath, profilePath + '.moved')
  await js("document.querySelector('#refresh').click()")
  await until(() => js("!choice && document.querySelector('#run').disabled"))
  assert.match(await js("document.querySelector('#notice').textContent"), /Restore/)
  await js("document.querySelector('#lock').click()")
  await until(() => js("!lock && choice?.name === 'work'"))
  dialog.showOpenDialog = async () => ({ filePaths: [tmp] })
  await js("document.querySelector('#folder').click()")
  await until(() => js("!document.querySelector('#forget').hidden"))
  await js("window.confirm = () => true; document.querySelector('#forget').click()")
  await until(() => js("document.querySelector('#forget').hidden"))
  const lockFile = path.join(tmp, 'profile-locks.json')
  fs.writeFileSync(lockFile, '{')
  await js("document.querySelector('#refresh').click()")
  await until(() => js("state.lockError && document.querySelector('#run').disabled"))
  assert.match(
    (await js("cs.desk('run', {dir,agent:'codex',name:'default',login:false})")).error,
    /Repair/,
  )
  assert.equal(fs.readFileSync(lockFile, 'utf8'), '{')
  assert.ok(fs.existsSync(project))
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp, 'folders.json'))), [])
  console.log(
    'Verified profile isolation, terminal input and output, sign-in location, IPC and folder management.',
  )
}
app
  .whenReady()
  .then(smoke)
  .then(() => app.exit(0))
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
